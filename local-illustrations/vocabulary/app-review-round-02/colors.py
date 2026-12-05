"""Local hue correction only; preserve geometry, alpha and every unselected pixel."""
import json,hashlib
from pathlib import Path
import cv2,numpy as np
from PIL import Image,ImageDraw,ImageFont
R=Path(__file__).resolve().parent;ROOT=R.parents[3];C=ROOT/'content/data/image-review-vocabulary-samples';O=R/'outputs/prepared';O.mkdir(exist_ok=True,parents=True)
base=json.loads((R/'baseline.json').read_text());dec=next(c for c in json.loads((R/'decisions-initial.json').read_text())['collections'] if c['folder']==C.name);by={d['word']:d for d in dec['decisions']}
# HLS target hue, saturation multiplier, lightness lift. Texture and shading remain.
settings={152:(22,.65,0),158:(0,0,.08),186:(8,.75,.03),195:(12,.65,0),200:(28,.65,.02),201:(30,.65,.03),250:(22,.6,0),258:(35,.35,.15),669:(105,.8,0),676:(100,.75,0),675:(105,.75,0),692:(102,.75,0),1:(110,.75,0),2:(110,.75,0),3:(105,.8,0),4:(115,.75,0),5:(105,.75,0),6:(110,.75,0),8:(24,.8,.05),26:(285,.65,0),77:(22,.6,0),78:(0,0,.1),79:(20,.18,0),82:(20,.35,0),85:(25,.18,0),88:(18,.45,0),108:(0,0,0),109:(0,0,-.04),38:(16,.65,.23),39:(18,.65,.25),41:(20,.5,0),745:(12,.65,.23),420:(15,.65,0),421:(15,.65,0),422:(15,.65,0),424:(15,.5,0),425:(24,.35,.1),426:(18,.35,.08),427:(15,.65,0),428:(18,.5,0),429:(22,.5,0),430:(24,.25,.1),432:(15,.65,0),433:(15,.65,0),434:(15,.55,0),435:(15,.65,0),436:(24,.35,.1),437:(22,.5,0),438:(22,.5,0),439:(13,.45,0),440:(205,.06,.12),466:(0,0,0),315:(8,.7,0),131:(25,.65,0)}
legitimate={423:'Reflejos azules suaves propios del espejo; no hay superficie azul oscura incorrecta.',431:'Suelo de baldosas ya en tonos rojizos; no requiere cambio cromático.',685:'La piel morada del higo es natural; no convertirla indiscriminadamente.',717:'El cuello morado del nabo es natural; no convertirlo indiscriminadamente.'}
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def ramp(a,lo,hi):return np.clip((a-lo)/(hi-lo),0,1)
updated=[];unchanged=[]
for row in base['catalog']['rows']:
 d=by.get(row['word'],{});i=int(row['word'].split('-')[1])
 if d.get('status','pendiente')!='pendiente' or d.get('comment'):continue
 if i in legitimate:unchanged.append({'key':row['word'],'reason':legitimate[i]});continue
 assert i in settings,i
 key=row['word'];h,s,lift=settings[i];files={};counts={}
 for variant,path in {'main':row['image'],**row['variants']}.items():
  old=np.array(Image.open(C/path));rgb=old[:,:,:3].astype('float32')/255;hls=cv2.cvtColor(rgb,cv2.COLOR_RGB2HLS);hue,light,sat=hls[:,:,0],hls[:,:,1],hls[:,:,2]
  weight=ramp(hue,175,195)*ramp(310-hue,0,15)*ramp(sat,.03,.15)*ramp(rgb[:,:,2]-rgb[:,:,0],.005,.04)
  weight=(weight>.001).astype('float32')
  if old.shape[2]==4:weight*=old[:,:,3]>0
  selected=weight>.001;counts[variant]=int(selected.sum());target=hls.copy();target[:,:,0]=h;target[:,:,2]=np.clip(sat*s,0,1);target[:,:,1]=np.clip(light+lift*(1-light),0,1);result=cv2.cvtColor(target,cv2.COLOR_HLS2RGB);out=old.copy();mixed=np.clip((rgb*(1-weight[:,:,None])+result*weight[:,:,None])*255,0,255).round().astype('uint8');out[selected,:3]=mixed[selected];assert np.array_equal(old[~selected],out[~selected]);assert np.array_equal(old[:,:,3],out[:,:,3]) if old.shape[2]==4 else True
  p=O/(key+'-'+variant+'.webp');Image.fromarray(out).save(p,'WEBP',lossless=True,method=6,exact=True);assert np.array_equal(out,np.array(Image.open(p)));files[p.name]=sha(p)
 if counts['main']<30:
  for name in files:(O/name).unlink()
  unchanged.append({'key':key,'reason':'No hay una región azul oscura significativa que corregir.'});continue
 qa={'key':key,'status':'complete','method':'localized-color-correction','source_sha256':sha(C/row['variants']['original']),'files':files,'flags':[],'details':{'target_hue':h,'saturation_scale':s,'lightness_lift':lift,'changed_pixels':counts,'alpha_identical':True,'unselected_pixels_identical':True,'geometry_identical':True}};(O/(key+'.prepared.json')).write_text(json.dumps(qa,ensure_ascii=False,indent=2)+'\n');updated.append(key)
(R/'color-plan.json').write_text(json.dumps({'mode':'natural-colors-by-subject','updated':updated,'unchanged':unchanged,'pending_count':len(updated)+len(unchanged)},ensure_ascii=False,indent=2)+'\n');print(json.dumps({'color_corrected':len(updated),'preserved_pending':unchanged},ensure_ascii=False))
font=ImageFont.truetype('/System/Library/Fonts/Supplemental/Arial.ttf',15);rows={r['word']:r for r in base['catalog']['rows']}
for n in range(0,len(updated),12):
 c=Image.new('RGB',(1000,810),'#e9edf4');draw=ImageDraw.Draw(c)
 for j,k in enumerate(updated[n:n+12]):
  im=Image.open(O/(k+'-main.webp')).convert('RGBA');im=Image.alpha_composite(Image.new('RGBA',im.size,'#f3f6fc'),im);im.thumbnail((236,236));x=j%4*250;y=j//4*270;c.paste(im.convert('RGB'),(x+7,y+6));draw.text((x+7,y+243),k+' '+rows[k]['label'][:17],font=font,fill='black')
 c.save(R/f'colors-{n//12+1}.jpg',quality=95)
