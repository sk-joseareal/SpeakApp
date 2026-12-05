import json
from pathlib import Path
from PIL import Image,ImageDraw
R=Path(__file__).resolve().parent;plan=json.loads((R/'plan.json').read_text());out=Image.new('RGB',(1200,600),'white');d=ImageDraw.Draw(out)
for i,e in enumerate(plan['entries']):
 a=Image.open(R/'outputs/prepared'/(e['key']+'-main.webp')).convert('RGBA').resize((300,300))
 for j,bg in enumerate(['white','#17243a']):
  b=Image.new('RGBA',(300,300),bg);b.alpha_composite(a);out.paste(b.convert('RGB'),(i*300,j*300))
 d.text((i*300+8,8),e['name'],fill='black')
out.save(R/'after.jpg')
