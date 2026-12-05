import json
from pathlib import Path
from PIL import Image,ImageDraw
R=Path(__file__).resolve().parent;plan=json.loads((R/'plan.json').read_text());out=Image.new('RGB',(1400,1120),'white');d=ImageDraw.Draw(out)
for n,e in enumerate(plan['entries']):
 p=R/'outputs/prepared'/(e['key']+'-main.webp')
 if not p.exists():continue
 a=Image.open(p).convert('RGBA').resize((280,280));x=(n%5)*280;y=(n//5)*560
 for j,bg in enumerate(['white','#17243a']):
  b=Image.new('RGBA',(280,280),bg);b.alpha_composite(a);out.paste(b.convert('RGB'),(x,y+j*280))
 d.text((x+4,y+4),e['name'],fill='black')
out.save(R/'after.jpg')
