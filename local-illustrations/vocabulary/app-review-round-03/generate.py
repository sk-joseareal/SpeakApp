import argparse,json,os,subprocess,shutil,time,hashlib
from pathlib import Path
from datetime import datetime,timezone
R=Path(__file__).resolve().parent;L=R.parents[1];O=R/'outputs';O.mkdir(exist_ok=True);(O/'candidates').mkdir(exist_ok=True)
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def write(p,d):tmp=p.with_suffix(p.suffix+'.tmp');tmp.write_text(json.dumps(d,ensure_ascii=False,indent=2)+'\n');tmp.replace(p)
p=argparse.ArgumentParser();p.add_argument('--ids',nargs='+',type=int);p.add_argument('--attempt',type=int,default=1);a=p.parse_args();plan=json.loads((R/'generation-plan.json').read_text());lock=json.loads((L/'style-lock.json').read_text());env=os.environ.copy();env.update(HF_HOME=str(L/'.cache/huggingface'),MPLCONFIGDIR=str(L/'.cache/matplotlib'),XDG_CACHE_HOME=str(L/'.cache'),HF_HUB_OFFLINE='1',HF_HUB_DISABLE_XET='1',TOKENIZERS_PARALLELISM='false');awake=subprocess.Popen(['/usr/bin/caffeinate','-i','-w',str(os.getpid())])
try:
 for e in sorted(plan['entries'],key=lambda x:(x['topic_id']!=3,x['id'])):
  if a.ids and e['id'] not in a.ids:continue
  key=e['key'];candidate=O/'candidates'/(key+f'-a{a.attempt}.png');rec=candidate.with_suffix('.run.json');refinements=json.loads((R/'refinements.json').read_text()) if (R/'refinements.json').exists() else {};prompt=refinements.get(key,{}).get('prompt',e['prompt']);guide=refinements.get(key,{}).get('guide',e['guide']);refs=refinements.get(key,{}).get('references',[plan['style_reference'],guide]);seed=31000+e['id']+101*a.attempt
  if candidate.exists():
   info=json.loads(rec.read_text());assert info['image_sha256']==sha(candidate)
   if a.attempt==1 and (O/(key+'.run.json')).exists():continue
   assert info['prompt']==prompt
  else:
   command=[str(L/'.venv/bin'/('mflux-generate-flux2-edit' if refs else 'mflux-generate-flux2')),'--model',str(L/lock['model_snapshot']),'--base-model','flux2-klein-4b','--quantize','4','--low-ram','--compute-precision','float16','--width','512','--height','512','--steps','4','--seed',str(seed),*(['--image-paths',*refs] if refs else []),'--prompt',prompt,'--output',str(candidate),'--make-conf'];info={'key':key,'status':'running','attempt':a.attempt,'prompt':prompt,'seed':seed,'references':[{ 'path':s,'sha256':sha(Path(s))} for s in refs],'command':command,'started_at':datetime.now(timezone.utc).isoformat()};write(rec,info);print('GENERATING',key,e['name'],flush=True);start=time.monotonic()
   with candidate.with_suffix('.log').open('w') as log:result=subprocess.run(command,env=env,stdout=log,stderr=subprocess.STDOUT)
   assert result.returncode==0 and candidate.exists(),key
   info.update(status='complete',image_sha256=sha(candidate),elapsed_seconds=round(time.monotonic()-start,2));write(rec,info)
  shutil.copy2(candidate,O/(key+'.png'));write(O/(key+'.run.json'),info);done=len(list(O.glob('*.run.json')));write(R/'generation-progress.json',{'complete':done,'total':len(plan['entries']),'last':key});print('DONE',done,'/'+str(len(plan['entries'])),key,flush=True)
finally:awake.terminate()
