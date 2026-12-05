import json,subprocess,sys,time
from pathlib import Path
R=Path(__file__).resolve().parent;p=R/'outputs/candidates/vocab-0697-a2.run.json'
while not p.exists() or json.loads(p.read_text()).get('status')!='complete':time.sleep(5)
time.sleep(2)
subprocess.run([sys.executable,str(R/'generate.py'),'--attempt','4','--ids','50'],check=True)
