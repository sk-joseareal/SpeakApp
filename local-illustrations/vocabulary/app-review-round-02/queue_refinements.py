import json,time,subprocess,sys
from pathlib import Path
R=Path(__file__).resolve().parent;p=R/'generation-progress.json'
while not p.exists() or json.loads(p.read_text()).get('complete')!=36:time.sleep(5)
time.sleep(2)
ids=json.loads((R/'retry-ids.json').read_text());subprocess.run([sys.executable,str(R/'generate.py'),'--attempt','2','--ids',*[str(i) for i in ids]],check=True)
