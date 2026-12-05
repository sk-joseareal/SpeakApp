"""Wait for the first local GPU batch before running selected refinements."""
import json,subprocess,sys,time
from pathlib import Path
R=Path(__file__).resolve().parent
while json.loads((R/'progress.json').read_text()).get('complete',0)!=61:time.sleep(5)
time.sleep(2)
for i in [47,58]:subprocess.run([sys.executable,str(R/'edit.py'),str(i),'--attempt','3'],check=True)
subprocess.run([sys.executable,str(R/'generate.py'),'--attempt','2','--ids','50','744','186','347','356','408'],check=True)
print('REFINEMENTS COMPLETE',flush=True)
