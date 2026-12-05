import json,hashlib
from pathlib import Path
import cv2,numpy as np
from PIL import Image,ImageDraw
R=Path(__file__).resolve().parent;C=R.parents[3]/'content/data/image-review-vocabulary-samples';O=R/'outputs/prepared';O.mkdir(exist_ok=True,parents=True);rows={r['word']:r for r in json.loads((R/'baseline.json').read_text())['catalog']['rows']}
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def save(key,images,method,details):
 files={}
 for v,im in images.items():
  p=O/(key+'-'+v+'.webp');im.save(p,'WEBP',lossless=True,exact=True,method=6);assert np.array_equal(np.array(im),np.array(Image.open(p).convert(im.mode)));files[p.name]=sha(p)
 qa={'key':key,'status':'complete','method':method,'files':files,'source_sha256':sha(C/rows[key]['variants']['original']),'flags':[],'details':details};(O/(key+'.prepared.json')).write_text(json.dumps(qa,indent=2)+'\n')
def variants(key):
 r=rows[key];return {v:Image.open(C/p).copy() for v,p in {'main':r['image'],'cutout':r['variants']['cutout'],'original':r['variants']['original']}.items()}
for i in [152,186,315,614]:
 key=f'vocab-{i:04d}';ims=variants(key);proof={}
 for v,im in ims.items():
  a=np.array(im);before=a.copy();rgb=a[:,:,:3];hsv=cv2.cvtColor(rgb,cv2.COLOR_RGB2HSV);h,s,val=cv2.split(hsv);y,x=np.indices(h.shape);selected=np.zeros(h.shape,bool);new=hsv.copy()
  if i==152:
   selected=(s>35)&(y>75)&(y<430);new[:,:,0][selected]=20;new[:,:,1][selected]=np.minimum(s[selected],48);new[:,:,2][selected]=np.minimum(val[selected]*1.12,255).astype('uint8')
  elif i==186:
   selected=(h>=12)&(h<48)&(s>20)&(y>115)&(y<390)&(x>95)&(x<345);new[:,:,0][selected]=7;new[:,:,1][selected]=np.maximum(s[selected],115);new[:,:,2][selected]=(val[selected]*.69).astype('uint8')
  elif i==315:
   helmet=np.zeros(h.shape,'uint8');cv2.fillPoly(helmet,[np.array([(110,20),(405,20),(405,211),(373,211),(347,192),(307,178),(269,160),(230,152),(190,151),(169,165),(145,177),(110,177)],'int32')],1)
   selected=(helmet>0)&(s>30)&(h<30);new[:,:,0][selected]=0;new[:,:,1][selected]=np.maximum(s[selected],195);new[:,:,2][selected]=np.minimum(val[selected]*1.20,255).astype('uint8')
   suit=((x>=185)&(x<346)&(y>=278)&(y<425))|((x>=158)&(x<185)&(y>=278)&(y<300))
   stripes=(h>=11)&(h<=43)&(s>60)&suit;selected|=stripes;new[:,:,0][stripes]=0;new[:,:,1][stripes]=220
  else:
   selected=(x<315)&(h>85)&(h<135)&(s>65);new[:,:,0][selected]=1;new[:,:,1][selected]=np.maximum(s[selected],155)
  converted=cv2.cvtColor(new,cv2.COLOR_HSV2RGB)
  if i==186:
   weight=cv2.GaussianBlur(cv2.dilate(selected.astype('float32'),np.ones((3,3),'uint8')),(0,0),1.0);selected=weight>.001;converted=np.clip(rgb.astype('float32')*(1-weight[:,:,None])+rgb.astype('float32')*np.array([.70,.47,.42])*(weight[:,:,None]),0,255).astype('uint8')
  if i==315:
   weight=np.clip((h.astype('float32')-9)/5,0,1)*np.clip((s.astype('float32')-40)/55,0,1)*suit*(h<44)
   full=cv2.cvtColor(rgb,cv2.COLOR_RGB2HLS);full[:,:,0]=0;full[:,:,2]=np.maximum(full[:,:,2],190);red=cv2.cvtColor(full,cv2.COLOR_HLS2RGB);stripe_pixels=weight>.001;converted[stripe_pixels]=np.clip(rgb[stripe_pixels]*(1-weight[stripe_pixels,None])+red[stripe_pixels]*weight[stripe_pixels,None],0,255).astype('uint8');selected|=stripe_pixels
  rgb[selected]=converted[selected];assert np.array_equal(a[~selected],before[~selected]);assert im.mode!='RGBA' or np.array_equal(a[:,:,3],before[:,:,3]);proof[v]={'selected_pixels':int(selected.sum()),'unselected_pixels_identical':True,'alpha_identical':True};ims[v]=Image.fromarray(a)
 save(key,ims,'localized-natural-color-correction',proof)
key='vocab-0580';old=variants(key);r0={'main':'media/vocab-0580-soft-shadow.webp','cutout':'media/vocab-0580-transparent.webp','original':'media/vocab-0580-original.webp'};ims={v:Image.open(C/p).copy() for v,p in r0.items()};scale=4;layer=Image.new('RGBA',(512*scale,512*scale));d=ImageDraw.Draw(layer)
def box(v):return tuple(round(z*scale) for z in v)
for b in [(180,162,237,210),(259,167,316,215)]:
 d.rounded_rectangle(box(b),radius=15*scale,fill=(9,12,17,255));inner=(b[0]+4,b[1]+4,b[2]-4,b[3]-4);d.rounded_rectangle(box(inner),radius=12*scale,fill=(28,31,37,255));d.line(box((b[0]+11,b[1]+10,b[0]+27,b[1]+8)),fill=(85,89,97,200),width=2*scale)
d.line(box((234,184,262,189)),fill=(10,12,16,255),width=6*scale);d.line(box((181,178,174,174)),fill=(10,12,16,255),width=5*scale);d.line(box((315,183,331,178)),fill=(10,12,16,255),width=5*scale);layer=layer.resize((512,512),Image.Resampling.LANCZOS);proof={}
for v,im in ims.items():
 before=im.convert('RGBA');out=Image.alpha_composite(before,layer);assert np.array_equal(np.array(out)[:,:,3],np.array(old[v].convert('RGBA'))[:,:,3]);roi=np.zeros((512,512),bool);roi[140:225,160:340]=True;assert np.array_equal(np.array(old[v].convert('RGBA'))[~roi],np.array(out)[~roi]);ims[v]=out.convert('RGB') if im.mode=='RGB' else out;proof[v]={'outside_face_identical':True,'alpha_identical':True}
save(key,ims,'localized-sunglasses-alignment',{'eye_centers':[[208,186],[287,191]],'restored_source':r0,'invariants':proof})
print('Prepared five localized corrections')
