import json,sys,shutil
from pathlib import Path
import cv2,numpy as np
from PIL import Image
R=Path(__file__).resolve().parent;sys.path.insert(0,str(R.parent));import prepare_full_transparency as worker
worker.ROOT=R;worker.RUN=R/'outputs';worker.OUT=worker.RUN/'segmented';worker.OUT.mkdir(exist_ok=True)
plan=json.loads((R/'generation-plan.json').read_text());O=R/'outputs/prepared';O.mkdir(exist_ok=True);errors={}
def soft_shadow(rgb,alpha,obj):
 ys,xs=np.where(alpha>.5);region=np.zeros(alpha.shape,'float32');y0=int(ys.min()+.65*(ys.max()-ys.min()));region[y0:min(512,ys.max()+35),max(0,xs.min()-35):min(512,xs.max()+35)]=1;region=cv2.GaussianBlur(region,(0,0),12)
 darkness=1-rgb.mean(2)/255;neutral=np.clip((40-(rgb.max(2)-rgb.min(2)))/20,0,1);a=np.clip((darkness-.018)/.982,0,.65)*region*neutral*np.clip((darkness-.018)/.018,0,1);a=cv2.GaussianBlur(a,(0,0),1.2);contours,_=cv2.findContours((alpha>.03).astype('uint8'),cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_SIMPLE);silhouette=np.zeros(alpha.shape,'uint8');cv2.drawContours(silhouette,contours,-1,1,-1);a*=1-silhouette;layer=Image.new('RGBA',obj.size);layer.putalpha(Image.fromarray((a*255).round().astype('uint8')));return Image.alpha_composite(layer,obj)
for e in plan['entries']:
 key=e['key']
 if e['id']==580:continue
 running=worker.RUN/'candidates'/(key+'-a2.run.json')
 if running.exists() and json.loads(running.read_text()).get('status')!='complete':continue
 source=worker.RUN/(key+'.png')
 if not source.exists():continue
 target=O/(key+'.prepared.json')
 if target.exists():
  previous=json.loads(target.read_text())
  if previous.get('source_sha256')==worker.sha(source) and previous.get('details',{}).get('postprocess_version')==(4 if e['id']==192 else 3 if e['id']==586 else 2):continue
 try:
  old=worker.OUT/(key+'.cutout.json')
  if not old.exists() or json.loads(old.read_text()).get('source_sha256')!=worker.sha(source):
   if old.exists():old.unlink()
   mask=worker.OUT/(key+'-mask.png')
   if mask.exists():mask.unlink()
  worker.process(e);qa=json.loads(old.read_text());rgb=np.array(Image.open(source).convert('RGB')).astype('float32');obj=Image.open(worker.OUT/(key+'-transparent.webp')).convert('RGBA');alpha=np.array(obj.getchannel('A')).astype('float32')/255
  if e['id'] in [29,54]:
   contrast=255-rgb.min(2);alpha=np.clip((contrast-3)/17,0,1);contours,_=cv2.findContours((alpha>.1).astype('uint8'),cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_SIMPLE);solid=np.zeros(alpha.shape,'uint8');cv2.drawContours(solid,contours,-1,1,-1);alpha=np.maximum(alpha,solid);obj=worker.cutout(rgb,alpha);qa['method']='local-white-background-matte';qa['flags'].append('Superficie opaca restaurada; comprobar el contorno sobre fondo oscuro.')
  if e['id']==192 and json.loads(source.with_suffix('.run.json').read_text()).get('attempt',1)<3:
   plate=np.zeros(alpha.shape,'uint8');cv2.ellipse(plate,(256,363),(202,76),0,0,360,255,-1,cv2.LINE_AA);alpha=np.maximum(alpha,plate.astype('float32')/255);obj=worker.cutout(rgb,alpha);qa['flags'].append('Plato blanco restaurado; comprobar el borde y las sombras.')
  if e['id']==192 and json.loads(source.with_suffix('.run.json').read_text()).get('attempt',1)>=3:
   gray=cv2.cvtColor(rgb.astype('uint8'),cv2.COLOR_RGB2GRAY);edge=cv2.Canny(cv2.GaussianBlur(gray,(5,5),1),3,10);contours,_=cv2.findContours(edge,cv2.RETR_LIST,cv2.CHAIN_APPROX_NONE);arcs=[c for c in contours if len(c)>5 and cv2.boundingRect(c)[2]>400 and cv2.boundingRect(c)[3]>100];ellipse=cv2.fitEllipse(max(arcs,key=lambda c:cv2.boundingRect(c)[2]));plate=np.zeros(alpha.shape,'uint8');cv2.ellipse(plate,ellipse,255,-1,cv2.LINE_AA);alpha=np.maximum(alpha,plate.astype('float32')/255);obj=worker.cutout(rgb,alpha);qa['flags'].append('Plato blanco restaurado con el contorno de la imagen; comprobar el borde.')
  if e['id']==586:
   pole=np.zeros(alpha.shape,'float32');pole[31:366,284:362]=np.clip((255-rgb[31:366,284:362].min(2)-2)/16,0,1);bags=np.zeros(alpha.shape,'uint8');cv2.rectangle(bags,(296,68),(323,121),230,-1);cv2.rectangle(bags,(330,58),(355,115),230,-1);pole=np.maximum(pole,bags.astype('float32')/255);alpha=np.maximum(alpha,pole);obj=worker.cutout(rgb,alpha);qa['flags'].append('Soporte, bolsas y tubos de la escena recuperados; comprobar el detalle fino.')
  if e['id']==644:
   page=np.zeros(alpha.shape,'uint8');cv2.fillPoly(page,[np.array([(132,320),(298,215),(385,273),(210,397)],'int32')],1);alpha=np.maximum(alpha,page);obj=worker.cutout(rgb,alpha);qa['flags'].append('Página blanca restaurada; comprobar su contorno junto a los dedos.')
  soft=soft_shadow(rgb,alpha,obj);images={'main':soft,'cutout':obj,'original':Image.open(source).convert('RGB')};files={}
  for v,im in images.items():
   dst=O/(key+'-'+v+'.webp');im.save(dst,'WEBP',lossless=True,method=6,exact=True);assert np.array_equal(np.array(im),np.array(Image.open(dst).convert(im.mode)));files[dst.name]=worker.sha(dst)
  info={'key':key,'status':'complete','method':qa['method'],'files':files,'source_sha256':qa['source_sha256'],'flags':qa['flags'],'details':{'type':'local-mlx-regeneration','mask_sha256':qa['mask_sha256'],'postprocess_version':4 if e['id']==192 else 3 if e['id']==586 else 2}};worker.write(target,info);print('PREPARED',key,e['name'],flush=True)
 except Exception as error:errors[key]=repr(error);print('FAILED',key,repr(error),flush=True)
print(json.dumps({'errors':errors}),flush=True)
if errors:raise SystemExit(1)
