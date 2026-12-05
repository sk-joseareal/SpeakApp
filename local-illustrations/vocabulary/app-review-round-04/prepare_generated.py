import json,sys
from pathlib import Path
import cv2,numpy as np
from PIL import Image
R=Path(__file__).resolve().parent;sys.path.insert(0,str(R.parent));import prepare_full_transparency as worker
worker.ROOT=R;worker.RUN=R/'outputs';worker.OUT=worker.RUN/'segmented';worker.OUT.mkdir(exist_ok=True)
plan=json.loads((R/'generation-plan.json').read_text());O=R/'outputs/prepared';O.mkdir(exist_ok=True)
def soft_shadow(rgb,alpha,obj):
 ys,xs=np.where(alpha>.5);region=np.zeros(alpha.shape,'float32');y0=int(ys.min()+.65*(ys.max()-ys.min()));region[y0:min(512,ys.max()+35),max(0,xs.min()-35):min(512,xs.max()+35)]=1;region=cv2.GaussianBlur(region,(0,0),12);darkness=1-rgb.mean(2)/255;neutral=np.clip((40-(rgb.max(2)-rgb.min(2)))/20,0,1);a=np.clip((darkness-.018)/.982,0,.65)*region*neutral*np.clip((darkness-.018)/.018,0,1);a=cv2.GaussianBlur(a,(0,0),1.2);contours,_=cv2.findContours((alpha>.03).astype('uint8'),cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_SIMPLE);silhouette=np.zeros(alpha.shape,'uint8');cv2.drawContours(silhouette,contours,-1,1,-1);a*=1-silhouette;layer=Image.new('RGBA',obj.size);layer.putalpha(Image.fromarray((a*255).round().astype('uint8')));return Image.alpha_composite(layer,obj)
for e in plan['entries']:
 key=e['key'];source=worker.RUN/(key+'.png')
 if not source.exists():continue
 old=worker.OUT/(key+'.cutout.json')
 if not old.exists() or json.loads(old.read_text()).get('source_sha256')!=worker.sha(source):
  old.unlink(missing_ok=True);(worker.OUT/(key+'-mask.png')).unlink(missing_ok=True)
 worker.process(e);qa=json.loads(old.read_text());rgb=np.array(Image.open(source).convert('RGB')).astype('float32');obj=Image.open(worker.OUT/(key+'-transparent.webp')).convert('RGBA');alpha=np.array(obj.getchannel('A')).astype('float32')/255
 soft=soft_shadow(rgb,alpha,obj);files={}
 for v,im in {'main':soft,'cutout':obj,'original':Image.open(source).convert('RGB')}.items():
  dst=O/(key+'-'+v+'.webp');im.save(dst,'WEBP',lossless=True,method=6,exact=True);assert np.array_equal(np.array(im),np.array(Image.open(dst).convert(im.mode)));files[dst.name]=worker.sha(dst)
 worker.write(O/(key+'.prepared.json'),{'key':key,'status':'complete','method':qa['method'],'files':files,'source_sha256':qa['source_sha256'],'flags':qa['flags'],'details':{'type':'local-mlx-regeneration','mask_sha256':qa['mask_sha256']}});print('PREPARED',key,flush=True)
