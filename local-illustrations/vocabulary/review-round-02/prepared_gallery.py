import json
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
R=Path(__file__).resolve().parent;P=json.loads((R/'plan.json').read_text())['entries'];f=ImageFont.truetype('/System/Library/Fonts/Supplemental/Arial.ttf',17)
for n in range(0,len(P),12):
 c=Image.new('RGB',(1080,930),'#e9edf4');d=ImageDraw.Draw(c)
 for i,e in enumerate(P[n:n+12]):
  x=i%4*270;y=i//4*310;p=R/'outputs/prepared'/(e['key']+'-main.webp')
  if p.exists():
   im=Image.open(p).convert('RGBA');im=Image.alpha_composite(Image.new('RGBA',im.size,'#17243a'),im).convert('RGB');im.thumbnail((258,258));c.paste(im,(x+6,y+6))
  d.text((x+7,y+265),e['key']+' '+e['name'][:18],font=f,fill='black')
 c.save(R/f'prepared-gallery-{n//12+1}.jpg',quality=95)
