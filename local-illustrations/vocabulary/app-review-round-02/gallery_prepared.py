import json
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
R=Path(__file__).resolve().parent;P=json.loads((R/'plan.json').read_text())['entries'];f=ImageFont.truetype('/System/Library/Fonts/Supplemental/Arial.ttf',15)
for n in range(0,len(P),12):
 c=Image.new('RGB',(1000,810),'#e9edf4');d=ImageDraw.Draw(c)
 for i,e in enumerate(P[n:n+12]):
  p=R/'outputs/prepared'/(e['key']+'-main.webp');x=i%4*250;y=i//4*270
  if p.exists():
   im=Image.open(p).convert('RGBA');im=Image.alpha_composite(Image.new('RGBA',im.size,'#17243a'),im);im.thumbnail((236,236));c.paste(im.convert('RGB'),(x+7,y+6))
  d.text((x+7,y+243),e['key']+' '+e['name'][:17],font=f,fill='black')
 c.save(R/f'prepared-{n//12+1}.jpg',quality=95)
