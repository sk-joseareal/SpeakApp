"""Prepare selected round-two assets without modifying any published photograph."""
import argparse,json,sys
from pathlib import Path
R=Path(__file__).resolve().parent
sys.path.insert(0,str(R.parent))
import prepare_full_photographic as worker
worker.RUN=R/'outputs';worker.OUT=worker.RUN/'prepared';worker.photo.RUN=worker.RUN
worker.OUT.mkdir(exist_ok=True)
p=argparse.ArgumentParser();p.add_argument('--ids',nargs='+',type=int);p.add_argument('--force',action='store_true');p.add_argument('--sheets',action='store_true');a=p.parse_args()
es=json.loads((R/'plan.json').read_text())['entries'];errors={}
overrides_path=R/'processing-overrides.json'
overrides=json.loads(overrides_path.read_text()) if overrides_path.exists() else {}
es=[{**e,**overrides.get(e['key'],{})} for e in es]
for e in es:
 if a.ids and e['id'] not in a.ids:continue
 try:
  key=e['key'];source=worker.RUN/(key+'.png');qa_path=worker.OUT/(key+'.prepared.json')
  if a.force and qa_path.exists():
   previous=json.loads(qa_path.read_text())
   if previous.get('source_sha256')!=worker.sha(source):
    history=worker.OUT/'history';history.mkdir(exist_ok=True)
    suffix=previous.get('source_sha256','unknown')[:16]
    (history/(key+'-'+suffix+'.prepared.json')).write_text(json.dumps(previous,indent=2)+'\n')
    mask=worker.RUN/(key+'-mask.png')
    if mask.exists():mask.replace(history/(key+'-'+suffix+'-mask.png'))
  repairs_path=worker.RUN/'mask-repairs.json'
  if repairs_path.exists() and key in json.loads(repairs_path.read_text()):
   assert json.loads(repairs_path.read_text())[key]['source_sha256']==worker.sha(source),'Stale manual mask'
  worker.process(e,force=a.force)
  if key=='vocab-0186' and qa_path.exists():
   # The foreground is the kidney; the white support tray belongs to the background.
   # Replace its residual rectangular shadow with a small soft contact shadow.
   import numpy as np
   from PIL import Image,ImageDraw,ImageFilter
   obj=Image.open(worker.OUT/(key+'-cutout.webp')).convert('RGBA')
   alpha=np.array(obj.getchannel('A'));ys,xs=np.where(alpha>128)
   cx=float((xs.min()+xs.max())/2);bottom=float(ys.max());width=float(xs.max()-xs.min())*.82
   shadow=Image.new('RGBA',obj.size);draw=ImageDraw.Draw(shadow)
   draw.ellipse((cx-width/2,bottom-12,cx+width/2,bottom+15),fill=(0,0,0,45));shadow=shadow.filter(ImageFilter.GaussianBlur(12))
   result=Image.alpha_composite(shadow,obj);main=worker.OUT/(key+'-main.webp');result.save(main,'WEBP',quality=94,alpha_quality=100,method=6)
   qa=json.loads(qa_path.read_text());qa['files'][main.name]=worker.sha(main);qa['method']='apple-vision; local-contact-shadow'
   decoded=Image.open(main).convert('RGBA');assert np.array_equal(np.array(result)[:,:,3],np.array(decoded)[:,:,3])
   visible=np.array(result)[:,:,3]>32;error=np.abs(np.array(result)[:,:,:3].astype('float32')-np.array(decoded)[:,:,:3].astype('float32'))[visible];mean=float(error.mean());assert mean<6
   qa['metrics']['main']={'mean_rgb_error':round(mean,4),'bytes':main.stat().st_size}
   note='Sombra de contacto rehecha para eliminar los restos de la bandeja blanca.'
   if note not in qa['flags']:qa['flags'].append(note)
   worker.write(qa_path,qa)
  if qa_path.exists() and key in {'vocab-0058','vocab-0122','vocab-0548'}:
   qa=json.loads(qa_path.read_text());qa['flags']=[f for f in qa['flags'] if not f.startswith('Huecos corregidos')]
   note='Sombra suavizada para evitar límites rectangulares sobre fondos oscuros.' if key in {'vocab-0058','vocab-0548'} else 'Superficies metálicas protegidas para conservar su opacidad; revisar los huecos de las asas.'
   if note not in qa['flags']:qa['flags'].append(note)
   worker.write(qa_path,qa)
 except Exception as error:errors[e['key']]=repr(error);print('FAILED',e['key'],repr(error),flush=True)
if a.sheets:worker.sheets(es)
print(json.dumps({'errors':errors}),flush=True)
if errors:raise SystemExit(1)
