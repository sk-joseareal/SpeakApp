import json
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
R=Path(__file__).resolve().parent;ROOT=R.parents[3];C=ROOT/'content/data/image-review-vocabulary-samples';cat=json.loads((C/'catalogo-revision.json').read_text());dec=next(c for c in json.loads((R/'decisions-initial.json').read_text())['collections'] if c['folder']==C.name);by={d['word']:d for d in dec['decisions']};pending=[r for r in cat['rows'] if by.get(r['word'],{}).get('status','pendiente')=='pendiente'];font=ImageFont.truetype('/System/Library/Fonts/Supplemental/Arial.ttf',15)
for n in range(0,len(pending),16):
 c=Image.new('RGB',(1000,1080),'#e9edf4');d=ImageDraw.Draw(c)
 for i,r in enumerate(pending[n:n+16]):
  x=i%4*250;y=i//4*270;im=Image.open(C/r['variants']['original']).convert('RGB');im.thumbnail((236,236));c.paste(im,(x+7,y+6));d.text((x+7,y+243),r['word']+' '+r['label'][:17],font=font,fill='black')
 c.save(R/f'pending-{n//16+1}.jpg',quality=95)
