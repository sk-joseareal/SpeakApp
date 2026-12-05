#!/usr/bin/env python3
"""Resumable, local-only generation of the 660 remaining vocabulary originals."""
import argparse
from datetime import datetime, timezone
import hashlib
import importlib.metadata
import json
import os
from pathlib import Path
import signal
import subprocess
import sys
import time

ROOT=Path(__file__).resolve().parent
LOCAL=ROOT.parent
RUN=ROOT/'outputs/full-02'

def sha(path):return hashlib.sha256(path.read_bytes()).hexdigest()
def write(path,data):
    temporary=path.with_suffix(path.suffix+'.tmp')
    temporary.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n');temporary.replace(path)
def now():return datetime.now(timezone.utc).isoformat()

def prepare():
    RUN.mkdir(parents=True,exist_ok=True)
    catalog=json.loads((ROOT/'catalog.json').read_text());lock=json.loads((LOCAL/'style-lock.json').read_text())
    assert sha(LOCAL/'style-lock.json')==catalog['style_lock_sha256']
    assert sha(LOCAL/lock['reference_image'])==lock['reference_sha256']
    assert sha(LOCAL.parent/catalog['source'])==catalog['source_sha256']
    for package in ('mflux','mlx'):assert importlib.metadata.version(package)==lock[package+'_version']
    selected=[e for e in catalog['entries'] if e['strategy']=='generate' and not e['sample']]
    assert len(selected)==len({e['key'] for e in selected})==660
    descriptors={int(line.split('|',1)[0]):line.split('|',1)[1] for line in (ROOT/'full-scenes.txt').read_text().splitlines() if line.strip() and not line.startswith('#')}
    assert set(descriptors)=={e['id'] for e in selected},'Every remaining item needs a concrete scene'
    entries=[]
    for entry in selected:
        subject=descriptors[entry['id']]
        if entry['topic_id'] in {19,20,29,30}:
            constraints=' Show a simple anatomically natural pose. No copied headphones, headband, pencil or paper unless explicitly requested. Natural shoulder, elbow and wrist connections.'
        elif entry['topic_id']==4:
            constraints=' Preserve natural species anatomy, colors and markings. No human hairstyle, clothes, hands or human-shaped body.'
        elif entry['topic_id']==3:
            constraints=' Simplified educational human anatomy. No extra limbs. White teeth and eye whites remain white, no transparent body parts.'
        else:
            constraints=' Only the described subject, in the specified natural colors. No human face, smile, clothes or human limbs on food, plants or objects.'
        prompt=lock['style_prefix']+'Subject: '+subject+constraints+' Preserve all white material and internal highlights. The white background will be removed separately.'
        entries.append({**entry,'subject':subject,'prompt':prompt})
    plan=dict(schema_version=1,count=660,style_id=lock['style_id'],catalog_sha256=sha(ROOT/'catalog.json'),
              style_lock_sha256=sha(LOCAL/'style-lock.json'),reference_sha256=lock['reference_sha256'],scenes_sha256=sha(ROOT/'full-scenes.txt'),
              settings=lock,entries=entries,originals_only=True,network_used=False)
    path=RUN/'generation-plan.json'
    if path.exists():assert json.loads(path.read_text())==plan,'Plan changed; use a different run folder'
    else:write(path,plan)
    snapshot=RUN/'preserved-samples.json'
    if not snapshot.exists():
        content=LOCAL.parent.parent/'content/data/image-review-vocabulary-samples'
        sample_catalog=json.loads((content/'catalogo-revision.json').read_text())
        assert len(sample_catalog['rows'])==10
        paths={p for row in sample_catalog['rows'] for p in [row['image'],*row['variants'].values()]}
        write(snapshot,dict(catalog=sample_catalog,files={p:sha(content/p) for p in sorted(paths)},source=str(content)))
    return plan

def valid(entry):
    image=RUN/(entry['key']+'.png');record=RUN/(entry['key']+'.run.json')
    if not image.exists() or not record.exists():return False
    info=json.loads(record.read_text())
    if info.get('status')!='complete':return False
    # Repairs retain the initial frozen prompt as provenance, while recording
    # the actual replacement prompt and preserving the old files separately.
    assert info.get('original_prompt',info['prompt'])==entry['prompt'] and info['image_sha256']==sha(image),entry['key']
    return True

def record_start(entry,plan,mode):
    return dict(id=entry['id'],key=entry['key'],name=entry['name'],meaning=entry['meaning'],prompt=entry['prompt'],
        status='running',started_at=now(),mode=mode,style_id=plan['style_id'],reference_sha256=plan['reference_sha256'],
        model_revision=plan['settings']['model_revision'],mflux_version=plan['settings']['mflux_version'],
        mlx_version=plan['settings']['mlx_version'],settings={k:plan['settings'][k] for k in ['model','quantize','compute_precision','width','height','steps','seed']})

def worker(plan,keys):
    import gc
    import mlx.core as mx
    from PIL import Image
    from mflux.models.common.config.model_config import ModelConfig
    from mflux.models.flux2.variants import Flux2KleinEdit
    from mflux.callbacks.instances.memory_saver import MemorySaver
    lock=plan['settings']
    model=Flux2KleinEdit(model_config=ModelConfig.flux2_klein_4b(),quantize=lock['quantize'],
                        model_path=str(LOCAL/lock['model_snapshot']),compute_precision=mx.float16)
    memory=MemorySaver(model,keep_transformer=True,keep_text_encoder=True,num_seeds=len(keys),cache_limit_bytes=1000**3)
    model.callbacks.register(memory)
    for entry in (e for e in plan['entries'] if e['key'] in keys):
        if valid(entry):continue
        target=RUN/(entry['key']+'.png');record=target.with_suffix('.run.json')
        info=record_start(entry,plan,'persistent-model-chunk');write(record,info);start=time.monotonic()
        print('Generating',entry['key'],entry['name'],flush=True)
        try:
            image=model.generate_image(seed=lock['seed'],prompt=entry['prompt'],width=lock['width'],height=lock['height'],
                num_inference_steps=lock['steps'],guidance=1.0,image_paths=[LOCAL/lock['reference_image']],scheduler='flow_match_euler_discrete')
            image.save(path=str(target),export_json_metadata=True)
            with Image.open(target) as im:im.load();assert im.size==(512,512)
            info.update(status='complete',elapsed_seconds=round(time.monotonic()-start,2),image_sha256=sha(target),peak_mlx_memory_gb=round(mx.get_peak_memory()/1e9,3),completed_at=now())
            write(record,info);print('Done',entry['key'],info['elapsed_seconds'],'s',flush=True)
            del image;gc.collect();mx.clear_cache()
        except BaseException as exc:
            info.update(status='failed',error=repr(exc),elapsed_seconds=round(time.monotonic()-start,2));write(record,info);raise

def cli(entry,plan,environment):
    from PIL import Image
    lock=plan['settings'];target=RUN/(entry['key']+'.png');record=target.with_suffix('.run.json')
    info=record_start(entry,plan,'isolated-cli-fallback');write(record,info);start=time.monotonic()
    command=[str(LOCAL/'.venv/bin/mflux-generate-flux2-edit'),'--model',str(LOCAL/lock['model_snapshot']),
      '--base-model',lock['model'],'--quantize','4','--low-ram','--compute-precision','float16',
      '--width','512','--height','512','--steps','4','--seed','42','--image-paths',str(LOCAL/lock['reference_image']),
      '--prompt',entry['prompt'],'--output',str(target),'--make-conf']
    with (RUN/(entry['key']+'.log')).open('w') as log:
        result=subprocess.run(command,env=environment,stdout=log,stderr=subprocess.STDOUT)
    assert result.returncode==0,(entry['key'],result.returncode)
    with Image.open(target) as im:im.load();assert im.size==(512,512)
    info.update(status='complete',command=command,elapsed_seconds=round(time.monotonic()-start,2),image_sha256=sha(target),completed_at=now());write(record,info)

def progress(plan):
    complete=[e['key'] for e in plan['entries'] if valid(e)]
    write(RUN/'progress.json',dict(total=660,complete=len(complete),remaining=660-len(complete),updated_at=now(),completed_keys=complete))
    print(f'PROGRESS {len(complete)}/660',flush=True)
    return complete

def supervise(plan,chunk_size,cli_only=False):
    environment=os.environ.copy();environment.update(HF_HOME=str(LOCAL/'.cache/huggingface'),MPLCONFIGDIR=str(LOCAL/'.cache/matplotlib'),
        XDG_CACHE_HOME=str(LOCAL/'.cache'),TOKENIZERS_PARALLELISM='false',HF_HUB_DISABLE_XET='1',HF_HUB_OFFLINE='1')
    keep_awake=subprocess.Popen(['/usr/bin/caffeinate','-i','-w',str(os.getpid())])
    child=None
    def stop(signum,_frame):
        if child and child.poll() is None:os.killpg(child.pid,signal.SIGTERM)
        raise SystemExit(128+signum)
    signal.signal(signal.SIGTERM,stop);signal.signal(signal.SIGINT,stop)
    try:
        complete=set(progress(plan));pending=[e for e in plan['entries'] if e['key'] not in complete]
        fallback=cli_only
        for offset in range(0,len(pending),chunk_size):
            batch=pending[offset:offset+chunk_size]
            if not fallback:
                keys=[e['key'] for e in batch];log_path=RUN/f'chunk-{offset//chunk_size+1:03d}.log'
                with log_path.open('a') as log:
                    child=subprocess.Popen([sys.executable,str(Path(__file__).resolve()),'--worker',*keys],env=environment,stdout=log,stderr=subprocess.STDOUT,start_new_session=True)
                    code=child.wait()
                if code:
                    print('Chunk failed; continuing with the proven isolated CLI:',code,flush=True);fallback=True
            for entry in batch:
                if not valid(entry):cli(entry,plan,environment)
            progress(plan)
        assert len(progress(plan))==660
        print('All 660 original images completed.',flush=True)
    finally:
        if child and child.poll() is None:os.killpg(child.pid,signal.SIGTERM)
        if keep_awake.poll() is None:keep_awake.terminate()

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--worker',nargs='+');parser.add_argument('--plan',action='store_true');parser.add_argument('--chunk-size',type=int,default=12);parser.add_argument('--cli-only',action='store_true');parser.add_argument('--pilot',nargs='+',type=int)
    args=parser.parse_args();plan=prepare()
    if args.worker:worker(plan,set(args.worker))
    elif args.plan:print('Prepared 660 prompts; ten current samples fingerprinted and excluded.')
    elif args.pilot:
        env=os.environ.copy();env.update(HF_HOME=str(LOCAL/'.cache/huggingface'),MPLCONFIGDIR=str(LOCAL/'.cache/matplotlib'),XDG_CACHE_HOME=str(LOCAL/'.cache'),TOKENIZERS_PARALLELISM='false',HF_HUB_DISABLE_XET='1',HF_HUB_OFFLINE='1')
        for entry in plan['entries']:
            if entry['id'] in args.pilot and not valid(entry):cli(entry,plan,env);print('PILOT DONE',entry['key'],entry['name'],flush=True)
        progress(plan)
    else:supervise(plan,args.chunk_size,args.cli_only)
