import json,hashlib
from pathlib import Path
from PIL import Image
R=Path(__file__).resolve().parent;P=json.loads((R/'generation-plan.json').read_text());count=0
for e in P['entries']:
 if e['id']==580:continue
 p=R/'outputs'/(e['key']+'.png');im=Image.open(p).convert('RGB');corners=[im.getpixel((x,y)) for x,y in [(0,0),(511,0),(0,511),(511,511)]]
 if all(min(c)>242 for c in corners):continue
 before=hashlib.sha256(p.read_bytes()).hexdigest();canvas=Image.new('RGB',(512,512),'white');canvas.paste(im.resize((448,448),Image.Resampling.LANCZOS),(32,32));canvas.save(p);rec=p.with_suffix('.run.json');info=json.loads(rec.read_text());info['derivation']={**info.get('derivation',{}),'padding':32,'padding_source_sha256':before,'purpose':'Transparent exterior margin around anatomical detail'};info['image_sha256']=hashlib.sha256(p.read_bytes()).hexdigest();rec.write_text(json.dumps(info,ensure_ascii=False,indent=2)+'\n');count+=1
print('Padded',count,'detail images')
