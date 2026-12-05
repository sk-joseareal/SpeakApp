"""Concurrent local extraction and web-asset preparation for photographic vocabulary."""
import argparse
from datetime import datetime,timezone
import hashlib
import importlib.util
import json
from pathlib import Path
import time
import cv2
import numpy as np
from PIL import Image,ImageDraw,ImageFont

ROOT=Path(__file__).resolve().parent
RUN=ROOT/'outputs/photo-full-01'
OUT=RUN/'prepared'
CONTENT=ROOT.parents[2]/'content'
spec=importlib.util.spec_from_file_location('photo_preparation',CONTENT/'scripts/prepare-photographic-vocabulary-review.py')
photo=importlib.util.module_from_spec(spec);spec.loader.exec_module(photo);photo.RUN=RUN
def sha(path):return hashlib.sha256(path.read_bytes()).hexdigest()
def now():return datetime.now(timezone.utc).isoformat()
def write(path,data):
    tmp=path.with_suffix(path.suffix+'.tmp');tmp.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n');tmp.replace(path)

def fallback(source):
    rgb=np.array(Image.open(source).convert('RGB'));h,w=rgb.shape[:2]
    mask=np.full((h,w),cv2.GC_PR_BGD,'uint8');mask[16:-16,16:-16]=cv2.GC_PR_FGD
    white=(rgb.min(2)>242)&((rgb.max(2)-rgb.min(2))<15);mask[white]=cv2.GC_PR_BGD
    mask[:8]=mask[-8:]=cv2.GC_BGD;mask[:,:8]=mask[:,-8:]=cv2.GC_BGD
    core=(rgb.min(2)<180);core[:16]=core[-16:]=False;core[:,:16]=core[:,-16:]=False;mask[core]=cv2.GC_FGD
    bg=np.zeros((1,65),'float64');fg=bg.copy();cv2.grabCut(rgb,mask,None,bg,fg,5,cv2.GC_INIT_WITH_MASK)
    return Image.fromarray((np.isin(mask,[cv2.GC_FGD,cv2.GC_PR_FGD])*255).astype('uint8'))

def process(e,force=False):
    key=e['key'];source=RUN/(key+'.png');generation=RUN/(key+'.run.json');target=OUT/(key+'.prepared.json')
    if not generation.exists() or not source.exists():return False
    saved=json.loads(generation.read_text())
    if saved.get('status')!='complete':return False
    assert sha(source)==saved['image_sha256'],key
    if target.exists() and not force:
        previous=json.loads(target.read_text())
        if previous.get('status')=='complete':
            assert previous['source_sha256']==sha(source)
            for name,digest in previous['files'].items():assert sha(OUT/name)==digest,name
            return True
    original=Image.open(source).convert('RGB');assert original.size==(768,768)
    method='scene-background-retained';flags=[];fallback_error=None
    if e['treatment']=='cutout':
        name=e['name'].lower()
        fine=e['topic_id'] in {1,2} or any(w in name for w in ['scissor','paper clip','colander','bicycle','motorcycle','harp','racket','french horn','trumpet','trombone','tuba'])
        solid=e['topic_id'] in {8,9,10,11,12,14,15,16,32} or name in {'mirror','wall clock','alarm clock','cushion','pillow'}
        entry={**e,'fine_structure':fine,'fill_holes':solid}
        correction_path=RUN/'mask-corrections.json'
        if correction_path.exists():
            correction=json.loads(correction_path.read_text()).get(key,{})
            if correction:
                assert correction['source_sha256']==sha(source),'Mask correction belongs to another original'
                entry['convex_mask']=correction.get('convex_mask',False)
                entry['fine_structure']=correction.get('fine_structure',entry['fine_structure'])
                entry['opaque_source_regions']=correction.get('opaque_source_regions',[])
                entry['thin_source_polygons']=correction.get('thin_source_polygons',[])
                entry['soft_shadow_region']=correction.get('soft_shadow_region',False)
                flags.append('Superficie blanca restaurada con una corrección ligada al original; comprobar su borde.' if entry['convex_mask'] else 'Huecos corregidos con una máscara ligada al original; comprobar el detalle fino.')
        try:obj,soft=photo.extract(source,entry);method='apple-vision'
        except Exception as error:
            fallback_error=str(error)[-1000:];mask_path=RUN/(key+'-mask.png')
            if mask_path.exists():mask_path.replace(RUN/(key+'-vision-rejected-mask.png'))
            fallback(source).save(mask_path);obj,soft=photo.extract(source,entry);method='grabcut-fallback'
            flags.append('Recorte de respaldo: revisar objeto completo, bordes y huecos con prioridad.')
        if fine:flags.append('Comprobar huecos, estructuras finas y reflejos sobre fondos claro y oscuro.')
        if solid:flags.append('Partes opacas protegidas: revisar que no se hayan rellenado huecos reales.')
        alpha=np.array(obj.getchannel('A'));assert alpha.min()==0 and alpha.max()==255,key
        coverage=float((alpha>25).mean());assert .002<coverage<.98,(key,coverage)
        if np.any(np.concatenate([alpha[0],alpha[-1],alpha[:,0],alpha[:,-1]])>25):flags.append('Comprobar encuadre: contenido próximo al borde del lienzo.')
        if any(w in name for w in ['glass','mirror','plastic']):flags.append('Revisar la transparencia y los reflejos propios del material.')
    else:obj=soft=original;coverage=1
    files={};metrics={}
    for variant,im in [('main',soft),('cutout',obj),('original',original)]:
        path=OUT/(key+'-'+variant+'.webp')
        if variant=='original':im.save(path,'WEBP',lossless=True,method=6)
        else:im.save(path,'WEBP',quality=94,alpha_quality=100,method=6)
        decoded=Image.open(path).convert(im.mode);a,b=np.array(im),np.array(decoded)
        if im.mode=='RGBA':
            assert np.array_equal(a[:,:,3],b[:,:,3]),(key,variant,'alpha')
            visible=a[:,:,3]>32
            if variant=='cutout':im.getchannel('A').save(OUT/(key+'-alpha.png'))
        else:visible=np.ones(a.shape[:2],dtype=bool)
        error=np.abs(a[:,:,:3].astype('float32')-b[:,:,:3].astype('float32'))[visible]
        mean=float(error.mean());assert mean<6,(key,variant,mean)
        if variant=='original':assert np.array_equal(a,b),key
        metrics[variant]=dict(mean_rgb_error=round(mean,4),bytes=path.stat().st_size)
        files[path.name]=sha(path)
    write(target,dict(status='complete',key=key,treatment=e['treatment'],method=method,source_sha256=sha(source),files=files,flags=flags,coverage=round(coverage,4),fallback_error=fallback_error,encoding='WebP quality 94; lossless original; exact alpha',metrics=metrics,review_status='pending-human-review',completed_at=now()))
    print('PREPARED',key,e['name'],method,flush=True);return True

def summary(entries):
    complete=[];failed=[]
    for e in entries:
        p=OUT/(e['key']+'.prepared.json')
        if p.exists():(complete if json.loads(p.read_text()).get('status')=='complete' else failed).append(e['key'])
    write(OUT/'progress.json',dict(total=660,complete=len(complete),failed=failed,remaining=660-len(complete),updated_at=now()))
    return complete,failed

def sheets(entries):
    destination=OUT/'contact-sheets';destination.mkdir(parents=True,exist_ok=True)
    font=ImageFont.truetype('/System/Library/Fonts/Supplemental/Arial.ttf',15)
    for topic in sorted({e['topic_id'] for e in entries}):
        selected=[e for e in entries if e['topic_id']==topic and (OUT/(e['key']+'.prepared.json')).exists() and json.loads((OUT/(e['key']+'.prepared.json')).read_text()).get('status')=='complete']
        if not selected:continue
        sheet=Image.new('RGB',(6*200,((len(selected)+5)//6)*240),'#f3f6fc');draw=ImageDraw.Draw(sheet)
        for i,e in enumerate(selected):
            im=Image.open(OUT/(e['key']+'-main.webp')).convert('RGBA');bg=Image.new('RGBA',im.size,'#17243a');tile=Image.alpha_composite(bg,im).convert('RGB').resize((184,184),Image.Resampling.LANCZOS)
            x,y=i%6*200+8,i//6*240+8;sheet.paste(tile,(x,y));draw.text((x,y+188),e['name'][:24],font=font,fill='#182646');draw.text((x,y+208),e['key'],font=font,fill='#526079')
        sheet.save(destination/f'topic-{topic:02d}.jpg',quality=95)

def main():
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--watch',action='store_true');parser.add_argument('--retry-failed',action='store_true');parser.add_argument('--sheets',action='store_true');args=parser.parse_args()
    OUT.mkdir(parents=True,exist_ok=True);entries=json.loads((RUN/'plan.json').read_text())['entries']
    if args.sheets:sheets(entries);return
    if args.retry_failed:
        for p in OUT.glob('*.prepared.json'):
            if json.loads(p.read_text()).get('status')!='complete':p.unlink()
    last=0
    while True:
        changed=0
        for e in entries:
            if (OUT/(e['key']+'.prepared.json')).exists():continue
            try:changed+=bool(process(e))
            except Exception as error:
                write(OUT/(e['key']+'.prepared.json'),dict(status='failed',key=e['key'],error=repr(error),review_status='requires-repair'));print('PREPARATION FAILED',e['key'],repr(error),flush=True)
        complete,failed=summary(entries)
        if changed and (len(complete)-last>=12 or len(complete)+len(failed)==660):sheets(entries);last=len(complete)
        if len(complete)+len(failed)==660 or not args.watch:break
        time.sleep(2)
    print('PREPARATION SUMMARY',len(complete),'complete;',len(failed),'require repair',flush=True)

if __name__=='__main__':main()
