"""Local photographic corrections requested by the shared image review."""
import argparse
from datetime import datetime,timezone
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import time

ROOT=Path(__file__).resolve().parent
VOCAB=ROOT.parent
LOCAL=VOCAB.parent
CONTENT=VOCAB.parents[2]/'content'
OUT=ROOT/'outputs'
sys.path.insert(0,str(VOCAB))
from generate_photographic_samples import COMMON,AVOID
def sha(path):return hashlib.sha256(path.read_bytes()).hexdigest()
def now():return datetime.now(timezone.utc).isoformat()
def write(path,data):
    temporary=path.with_suffix(path.suffix+'.tmp');temporary.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n');temporary.replace(path)

def prepare():
    OUT.mkdir(parents=True,exist_ok=True);(OUT/'candidates').mkdir(exist_ok=True)
    catalog=json.loads((CONTENT/'data/image-review-vocabulary-photos/catalogo-revision.json').read_text())
    reviews=json.loads((ROOT/'decisions-initial.json').read_text());decisions={d['word']:d for d in reviews['decisions']}
    assert catalog['catalog_sha256']==reviews['catalog_sha256']
    subjects=json.loads((ROOT/'subjects.json').read_text());source=json.loads((VOCAB/'catalog.json').read_text());entries={e['key']:e for e in source['entries']}
    planned=[]
    for row in catalog['rows']:
        key=row['word'];d=decisions.get(key,{})
        # Backache is the sole approved-image override explicitly requested in chat.
        selected=d.get('status') in {'repetir','texto'} or key=='vocab-0579'
        if not selected:continue
        e=entries[key];assert str(e['id']) in subjects,key
        treatment=row['photo_treatment']
        if key=='vocab-0011':treatment='scene'
        subject=subjects[str(e['id'])]
        framing=(' Seamless pure white studio background, soft natural contact shadow, entire object visible with a clear margin.' if treatment=='cutout' else ' Neutral simple real surroundings, tight purposeful photographic framing, natural soft light.')
        prompt=COMMON+subject+framing+AVOID
        planned.append({**e,'treatment':treatment,'photo_subject':subject,'photo_prompt':prompt,'review_request':d,'approved_override':key=='vocab-0579'})
    planned.sort(key=lambda e:(e['topic_id']!=3,e['id']))
    assert len(planned)==61
    plan=dict(schema_version=1,round=2,base_catalog_sha256=catalog['catalog_sha256'],count=61,body_count=sum(e['topic_id']==3 for e in planned),settings=dict(model='flux2-klein-4b',width=768,height=768,steps=4,quantize=4,compute_precision='float16'),entries=planned)
    path=ROOT/'plan.json'
    if path.exists():assert json.loads(path.read_text())==plan,'Use refinements.json for revised attempts'
    else:write(path,plan)
    baseline=ROOT/'baseline.json'
    if not baseline.exists():
        paths={name for row in catalog['rows'] for name in [row['image'],*row['variants'].values()]};paths.add('referencia-estilo.webp')
        write(baseline,dict(catalog=catalog,files={name:sha(CONTENT/'data/image-review-vocabulary-photos'/name) for name in sorted(paths)},protected_keys=[row['word'] for row in catalog['rows'] if row['word'] not in {e['key'] for e in planned}],approved_keys=[row['word'] for row in catalog['rows'] if decisions.get(row['word'],{}).get('status')=='aprobar' and row['word']!='vocab-0579']))
    return plan

def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--ids',nargs='+',type=int);p.add_argument('--attempt',type=int,default=1);args=p.parse_args();plan=prepare();lock=json.loads((LOCAL/'style-lock.json').read_text())
    env=os.environ.copy();env.update(HF_HOME=str(LOCAL/'.cache/huggingface'),MPLCONFIGDIR=str(LOCAL/'.cache/matplotlib'),XDG_CACHE_HOME=str(LOCAL/'.cache'),TOKENIZERS_PARALLELISM='false',HF_HUB_DISABLE_XET='1',HF_HUB_OFFLINE='1')
    awake=subprocess.Popen(['/usr/bin/caffeinate','-i','-w',str(os.getpid())])
    try:
        for e in plan['entries']:
            if args.ids and e['id'] not in args.ids:continue
            key=e['key'];candidate=OUT/'candidates'/(key+f'-a{args.attempt}.png');record=candidate.with_suffix('.run.json');seed=19000+e['id']+101*(args.attempt-1)
            refine_path=ROOT/'refinements.json';refinements=json.loads(refine_path.read_text()) if refine_path.exists() else {}
            prompt=refinements.get(key,{}).get('prompt',e['photo_prompt'])
            if candidate.exists():
                previous=json.loads(record.read_text());assert previous['status']=='complete' and previous['image_sha256']==sha(candidate) and previous['prompt']==prompt
                if args.attempt==1 and (OUT/(key+'.run.json')).exists():continue
            else:
                command=[str(LOCAL/'.venv/bin/mflux-generate-flux2'),'--model',str(LOCAL/lock['model_snapshot']),'--base-model','flux2-klein-4b','--quantize','4','--low-ram','--compute-precision','float16','--width','768','--height','768','--steps','4','--seed',str(seed),'--prompt',prompt,'--output',str(candidate),'--make-conf']
                info=dict(key=key,prompt=prompt,seed=seed,attempt=args.attempt,command=command,status='running',started_at=now());write(record,info);print('Generating',key,e['name'],flush=True);start=time.monotonic()
                with candidate.with_suffix('.log').open('w') as log:result=subprocess.run(command,env=env,stdout=log,stderr=subprocess.STDOUT)
                assert result.returncode==0 and candidate.exists(),key
                from PIL import Image
                with Image.open(candidate) as im:im.load();assert im.size==(768,768)
                info.update(status='complete',elapsed_seconds=round(time.monotonic()-start,2),image_sha256=sha(candidate),completed_at=now());write(record,info)
            shutil.copy2(candidate,OUT/(key+'.png'));info=json.loads(record.read_text());info['candidate']=str(candidate.relative_to(ROOT));write(OUT/(key+'.run.json'),info)
            count=sum(p.exists() and json.loads(p.read_text()).get('status')=='complete' for p in [OUT/(x['key']+'.run.json') for x in plan['entries']]);write(ROOT/'progress.json',dict(total=61,complete=count,current=None,updated_at=now()));print('CORRECTED ORIGINAL',count,'/61',key,e['name'],flush=True)
    finally:awake.terminate()

if __name__=='__main__':main()
