import json,hashlib
from pathlib import Path
from PIL import Image,ImageDraw
R=Path(__file__).resolve().parent;O=R/'outputs'
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
for key in ['vocab-0057','vocab-0644']:
 p=O/(key+'.png');rec=O/(key+'.run.json');info=json.loads(rec.read_text());src=O/'candidates'/(key+f"-a{info['attempt']}.png");im=Image.open(src).convert('RGB')
 if key=='vocab-0057':
  layer=Image.new('RGBA',(2048,2048));d=ImageDraw.Draw(layer);d.ellipse((348*4,294*4,410*4,354*4),outline=(255,255,255,255),width=7*4);d.ellipse((348*4,294*4,410*4,354*4),outline=(228,99,36,255),width=3*4);im=Image.alpha_composite(im.convert('RGBA'),layer.resize((512,512),Image.Resampling.LANCZOS)).convert('RGB');change='Educational outline on the shoulder joint; anatomy unchanged.'
 else:
  canvas=Image.new('RGB',(512,512),'white');canvas.paste(im.resize((448,448),Image.Resampling.LANCZOS),(32,32));im=canvas;change='Uniform scale with 32px white margin; preserves pencil grip.'
 im.save(p);info.update(image_sha256=sha(p),derivation={'source':str(src),'source_sha256':sha(src),'change':change});rec.write_text(json.dumps(info,indent=2))
