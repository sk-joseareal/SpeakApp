import json,subprocess,sys,time
from pathlib import Path
R=Path(__file__).resolve().parent;p=R/'outputs/candidates/vocab-0408-a2.run.json'
while not p.exists() or json.loads(p.read_text()).get('status')!='complete':time.sleep(5)
time.sleep(2)
ids=json.loads((R/'extra-retry-ids.json').read_text());subprocess.run([sys.executable,str(R/'generate.py'),'--attempt','2','--ids',*[str(i) for i in ids]],check=True)
print('EXTRA REFINEMENTS COMPLETE',flush=True)
