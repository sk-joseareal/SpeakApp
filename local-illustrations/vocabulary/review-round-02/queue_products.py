import json,subprocess,sys,time
from pathlib import Path
R=Path(__file__).resolve().parent;p=R/'outputs/candidates/vocab-0408-a4.run.json'
while not p.exists() or json.loads(p.read_text()).get('status')!='complete':time.sleep(5)
time.sleep(2)
for i in [548,568]:subprocess.run([sys.executable,str(R/'edit.py'),str(i),'--attempt','4'],check=True)
