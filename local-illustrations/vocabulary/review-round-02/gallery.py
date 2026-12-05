import json
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
R=Path(__file__).resolve().parent
P=json.loads((R/'plan.json').read_text())['entries']
font=ImageFont.truetype('/System/Library/Fonts/Supplemental/Arial.ttf',17)
for n in range(0,len(P),12):
 es=P[n:n+12];canvas=Image.new('RGB',(4*270,3*310),'#f1f3f5');d=ImageDraw.Draw(canvas)
 for i,e in enumerate(es):
  p=R/'outputs'/(e['key']+'.png');x=i%4*270;y=i//4*310
  if p.exists():
   im=Image.open(p).convert('RGB');im.thumbnail((258,258));canvas.paste(im,(x+6,y+6))
  d.text((x+7,y+265),e['key']+' '+e['name'][:18],font=font,fill='black')
 canvas.save(R/f'gallery-{n//12+1}.jpg',quality=95)
