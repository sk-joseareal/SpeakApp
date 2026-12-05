import json
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
R=Path(__file__).resolve().parent;P=json.loads((R/'generation-plan.json').read_text())['entries'];f=ImageFont.truetype('/System/Library/Fonts/Supplemental/Arial.ttf',15)
for n in range(0,len(P),12):
 c=Image.new('RGB',(1000,810),'#e9edf4');d=ImageDraw.Draw(c)
 for i,e in enumerate(P[n:n+12]):
  p=R/'outputs'/(e['key']+'.png');x=i%4*250;y=i//4*270
  if p.exists():im=Image.open(p).convert('RGB');im.thumbnail((236,236));c.paste(im,(x+7,y+6))
  d.text((x+7,y+243),e['key']+' '+e['name'][:17],font=f,fill='black')
 c.save(R/f'generated-{n//12+1}.jpg',quality=95)
C=R.parents[3]/'content/data/image-review-vocabulary-samples';canvas=Image.new('RGB',(1000,540),'#e9edf4');d=ImageDraw.Draw(canvas)
for j,i in enumerate([584,593,595,601,602,578,579,580]):
 im=Image.open(C/'media'/f'vocab-{i:04d}-original.webp');im.thumbnail((236,236));x=j%4*250;y=j//4*270;canvas.paste(im,(x+7,y+6));d.text((x+7,y+243),str(i),font=f,fill='black')
canvas.save(R/'health-before.jpg',quality=95)
