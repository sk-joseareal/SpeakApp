import json,hashlib
from pathlib import Path
import cv2,numpy as np
from PIL import Image,ImageDraw,ImageFilter
R=Path(__file__).resolve().parent;ROOT=R.parents[3];C=ROOT/'content/data/image-review-vocabulary-samples';O=R/'outputs/prepared';O.mkdir(exist_ok=True,parents=True);rows={r['word']:r for r in json.loads((R/'baseline.json').read_text())['catalog']['rows']}
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def save(key,images,method,details):
 files={}
 for name,im in images.items():
  p=O/(key+'-'+name+'.webp');im.save(p,'WEBP',lossless=True,method=6,exact=True);files[p.name]=sha(p);decoded=Image.open(p).convert(im.mode);assert np.array_equal(np.array(im),np.array(decoded))
 qa={'key':key,'status':'complete','method':method,'files':files,'source_sha256':sha(C/rows[key]['variants']['original']),'flags':[],'details':details};(O/(key+'.prepared.json')).write_text(json.dumps(qa,ensure_ascii=False,indent=2)+'\n')
def variants(key):
 r=rows[key];return {n:Image.open(C/p).copy() for n,p in {'main':r['image'],**r['variants']}.items()}
key='vocab-0076';ims=variants(key);rgb=np.array(ims['original'].convert('RGB'));contrast=255-rgb.min(2);restore=np.zeros((512,512),dtype='uint8');restore[55:247,294:439]=(contrast[55:247,294:439]>12)*255
polygon=[(298,94),(303,82),(321,77),(339,79),(354,86),(366,101),(373,120),(379,142),(385,162),(391,185),(389,198),(377,212),(362,218),(346,212),(338,196),(331,177),(317,167),(303,146),(296,118)];cv2.fillPoly(restore,[np.array(polygon,'int32')],255);restore=cv2.GaussianBlur(restore,(0,0),.5)
for v in ['main','cutout']:
 a=np.array(ims[v].convert('RGBA'));old=a[:,:,3].copy();new=np.maximum(old,restore);changed=new>old;a[changed,:3]=rgb[changed];a[:,:,3]=new;assert np.array_equal(a[~changed],np.array(ims[v].convert('RGBA'))[~changed]);ims[v]=Image.fromarray(a)
save(key,ims,'localized-mask-repair',{'polygon':polygon,'preserved_original':True})
key='vocab-0286';ims=variants(key);mask=np.zeros((512,512),'uint8');cv2.fillPoly(mask,[np.array([(127,181),(357,181),(348,339),(328,368),(163,368),(135,338)],dtype='int32')],1)
for v,im in ims.items():
 a=np.array(im);rgb=a[:,:,:3];hsv=cv2.cvtColor(rgb,cv2.COLOR_RGB2HSV);selected=(mask>0)&(hsv[:,:,0]>=8)&(hsv[:,:,0]<=42)&(hsv[:,:,1]>25);new=rgb.copy();value=rgb.max(2);new[selected]=np.repeat(value[:,:,None],3,axis=2)[selected];a[:,:,:3]=new;ims[v]=Image.fromarray(a)
 assert np.array_equal(np.array(ims[v])[:,:,3],np.array(im)[:,:,3]) if im.mode=='RGBA' else True
save(key,ims,'localized-liquid-desaturation',{'region':mask.shape,'alpha_unchanged':True,'change':'Clear colorless gin; berries and glass outside the liquid retained'})
def cross_layer(center,size,color,shadow=False):
 scale=4;layer=Image.new('L',(512*scale,512*scale));d=ImageDraw.Draw(layer);cx,cy=center;unit=size/3;x0=cx-size/2;y0=cy-size/2
 for box in [(cx-unit/2,y0,cx+unit/2,y0+size),(x0,cy-unit/2,x0+size,cy+unit/2)]:d.rounded_rectangle(tuple(round(v*scale) for v in box),radius=round(8*scale),fill=255)
 alpha=np.array(layer.resize((512,512),Image.Resampling.LANCZOS));distance=cv2.distanceTransform((alpha>127).astype('uint8'),cv2.DIST_L2,5);smooth=np.clip(distance/8,0,1);y,x=np.indices(alpha.shape);shade=.87+.12*smooth+.04*(cx-x)/size+.04*(cy-y)/size;rgb=np.clip(np.array(color)[None,None,:]*shade[:,:,None],0,255).astype('uint8');obj=Image.fromarray(np.dstack((rgb,alpha)),'RGBA')
 if shadow:
  sh=Image.new('RGBA',(512,512));a=Image.fromarray(alpha).filter(ImageFilter.GaussianBlur(5));a=a.point(lambda p:round(p*.16));sh.putalpha(a);shift=Image.new('RGBA',sh.size);shift.alpha_composite(sh,(3,6));obj=Image.alpha_composite(shift,obj)
 return obj
for i,box,center,color in [(598,(278,135,488,440),(399,269),(244,241,231)),(614,(312,110,509,441),(411,266),(49,83,214))]:
 key=f'vocab-{i:04d}';ims=variants(key)
 for v,im in ims.items():
  rgba=im.convert('RGBA');a=np.array(rgba);x0,y0,x1,y1=box;patch=a[y0:y1,x0:x1];erase=np.ones(patch.shape[:2],dtype=bool)
  if i==598:erase[:,:312-x0]=(patch[:,:312-x0,:3].max(2)-patch[:,:312-x0,:3].min(2))<45
  patch[erase]=[255,255,255,255] if v=='original' else [0,0,0,0];rgba=Image.alpha_composite(Image.fromarray(a),cross_layer(center,138,color,v in ['main','original']));ims[v]=rgba.convert('RGB') if v=='original' else rgba
 save(key,ims,'local-symmetric-medical-cross',{'box':box,'center':center,'size':138,'arm_width':46,'change':'Equal-length Greek medical cross; surrounding subject retained'})
print('Prepared four localized corrections')
key='vocab-0580';ims=variants(key);scale=4;layer=Image.new('RGBA',(512*scale,512*scale));d=ImageDraw.Draw(layer)
def box(b):return tuple(round(v*scale) for v in b)
for b in [(183,159,244,211),(257,153,321,205)]:
 d.rounded_rectangle(box(b),radius=15*scale,fill=(9,12,17,255));inner=(b[0]+4,b[1]+4,b[2]-4,b[3]-4);d.rounded_rectangle(box(inner),radius=12*scale,fill=(26,29,35,255));d.line(box((b[0]+11,b[1]+10,b[0]+27,b[1]+8)),fill=(85,89,97,200),width=2*scale)
d.line(box((239,180,261,175)),fill=(10,12,16,255),width=6*scale);d.line(box((184,172,174,166)),fill=(10,12,16,255),width=5*scale);d.line(box((319,165,331,159)),fill=(10,12,16,255),width=5*scale);layer=layer.resize((512,512),Image.Resampling.LANCZOS);changed=np.array(layer)[:,:,3]>0
for v,im in ims.items():
 before=im.convert('RGBA');out=Image.alpha_composite(before,layer);assert np.array_equal(np.array(before)[~changed],np.array(out)[~changed]);assert np.array_equal(np.array(before)[:,:,3],np.array(out)[:,:,3]);ims[v]=out.convert('RGB') if im.mode=='RGB' else out
save(key,ims,'localized-sunglasses-addition',{'change':'Opaque black sunglasses only; original hair, pose, cane, clothes and all unselected pixels retained','alpha_identical':True})
