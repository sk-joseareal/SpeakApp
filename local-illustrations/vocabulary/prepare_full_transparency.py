#!/usr/bin/env python3
"""Local cutout worker for the 660 new vocabulary images; preserves originals."""
import argparse
from datetime import datetime, timezone
import hashlib
import json
from pathlib import Path
import subprocess
import time
import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT=Path(__file__).resolve().parent
RUN=ROOT/'outputs/full-02'
OUT=RUN/'transparent'
EXTRACTOR=Path('/private/tmp/speakapp-extract-foreground')

def sha(path):return hashlib.sha256(path.read_bytes()).hexdigest()
def write(path,data):
    temporary=path.with_suffix(path.suffix+'.tmp');temporary.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n');temporary.replace(path)

OPEN_WORDS=('scissor','paper clip','colander','chair','bicycle','motorcycle','bridge','ladder','harp','spectacle','sieve','crochet','knitting','racket','french horn','trumpet','trombone','tuba')
WHITE_WORDS=('egg','milk','cream','rice','salt','sugar','garlic','cauliflower','tooth','teeth','bone','cushion','pillow','bedding','sheets','duvet','toilet','bath','sink','cup','bowl','plate','paper','notebook','eraser','piano','keyboard','drum','mirror','clock')
THIN_STRUCTURES=('paper clip','scissors','colander','harp','motorcycle','bicycle','racket','french horn','trumpet','trombone','tuba')

def preserve_white(rgb,alpha,entry):
    name=entry['name'].lower();open_structure=any(w in name for w in OPEN_WORDS)
    opaque_topic=entry['topic_id'] in {8,9,10,11,12,13,14,15,16,17,18,32,3}
    white_object=any(w in name for w in WHITE_WORDS)
    before=alpha.copy();holes=np.zeros(alpha.shape,'uint8')
    contours,_=cv2.findContours((alpha>.5).astype('uint8'),cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_SIMPLE)
    cv2.drawContours(holes,contours,-1,1,-1)
    if 'clock' in name:
        # Restore the dial, but keep the opening beneath an alarm-clock handle.
        count,labels,stats,_=cv2.connectedComponentsWithStats(((holes>0)&(alpha<.5)).astype('uint8'),8)
        if count>1:holes=(labels==(1+np.argmax(stats[1:,cv2.CC_STAT_AREA]))).astype('uint8')
    if not open_structure and (opaque_topic or white_object):
        alpha=np.maximum(alpha,holes)
        # Preserve isolated white surfaces (e.g. milk, teeth or a white cushion)
        # when Vision mistakes them for background connected through its mask.
        bright=((rgb.min(2)>230)&((rgb.max(2)-rgb.min(2))<24)).astype('uint8')
        count,labels,stats,_=cv2.connectedComponentsWithStats(bright,8)
        ys,xs=np.where(alpha>.5)
        for i in range(1,count):
            x,y,w,h,area=stats[i]
            if area<8 or x==0 or y==0 or x+w>=512 or y+h>=512:continue
            if 'clock' not in name and xs.size and x>=xs.min()-4 and y>=ys.min()-4 and x+w<=xs.max()+5 and y+h<=ys.max()+5:
                component=cv2.dilate((labels==i).astype('uint8'),np.ones((3,3),'uint8'))
                alpha=np.maximum(alpha,component)
    elif entry['topic_id'] in {19,20,29,30,4}:
        # A person's/animal's white eyes and teeth must not become holes. Avoid
        # filling negative spaces between arms, equipment or legs below the head.
        ys,xs=np.where(alpha>.5)
        if ys.size:
            head_bottom=int(ys.min()+.40*(ys.max()-ys.min()))
            count,labels,stats,_=cv2.connectedComponentsWithStats(((holes>0)&(alpha<.5)).astype('uint8'),8)
            for i in range(1,count):
                x,y,w,h,area=stats[i]
                if 2<=area<=2500 and y+h<head_bottom:alpha[labels==i]=1
    corrections=ROOT/'mask-corrections.json'
    if corrections.exists():
        correction=json.loads(corrections.read_text()).get(entry['key'],{})
        if correction:assert correction['source_sha256']==sha(RUN/(entry['key']+'.png')),'Mask correction belongs to another source image'
        for polygon in correction.get('opaque_polygons',[]):
            cv2.fillPoly(alpha,[np.array(polygon,'int32')],1)
        for line in correction.get('opaque_lines',[]):
            cv2.line(alpha,tuple(line['start']),tuple(line['end']),1,line['width'],cv2.LINE_AA)
        for ellipse in correction.get('opaque_ellipses',[]):
            cv2.ellipse(alpha,tuple(ellipse['center']),tuple(ellipse['axes']),0,0,360,1,-1,cv2.LINE_AA)
    return alpha,int(((alpha-before)>.1).sum()),open_structure

def fallback(rgb):
    mask=np.full(rgb.shape[:2],cv2.GC_PR_BGD,'uint8');mask[12:-12,12:-12]=cv2.GC_PR_FGD
    white=(rgb.min(2)>242)&((rgb.max(2)-rgb.min(2))<15)
    mask[white]=cv2.GC_PR_BGD;mask[:8]=mask[-8:]=cv2.GC_BGD;mask[:,:8]=mask[:,-8:]=cv2.GC_BGD
    mask[(rgb.min(2)<180)&(np.indices(mask.shape)[0]>12)&(np.indices(mask.shape)[0]<500)]=cv2.GC_FGD
    bg=np.zeros((1,65),'float64');fg=bg.copy()
    cv2.grabCut(rgb.astype('uint8'),mask,None,bg,fg,5,cv2.GC_INIT_WITH_MASK)
    return np.isin(mask,[cv2.GC_FGD,cv2.GC_PR_FGD]).astype('float32')

def matte(rgb,mask,entry):
    alpha=mask.astype('float32')/255
    alpha,restored,open_structure=preserve_white(rgb,alpha,entry)
    core=cv2.erode((alpha>.98).astype('uint8'),np.ones((3,3),'uint8'))>0
    if not core.any():raise ValueError('No opaque foreground core')
    _,labels=cv2.distanceTransformWithLabels((~core).astype('uint8'),cv2.DIST_L2,5,labelType=cv2.DIST_LABEL_PIXEL)
    nearest=rgb[core][np.clip(labels-1,0,core.sum()-1)];delta=nearest-255;denom=(delta*delta).sum(2)
    estimated=np.clip(((rgb-255)*delta).sum(2)/np.maximum(denom,1),0,1)
    band=(cv2.dilate((alpha>.5).astype('uint8'),np.ones((3,3),'uint8'))>0)&(~core)
    alpha=np.where(band&(denom>500),estimated,alpha);alpha=np.where(alpha<.012,0,alpha)
    if any(w in entry['name'].lower() for w in THIN_STRUCTURES):
        # Preserve thin gray metal/string details without retaining the white
        # background that instance segmentation often fills between them.
        neutral=(rgb.max(2)-rgb.min(2))<24
        contrast=255-rgb.mean(2)
        fine_alpha=np.clip((contrast-5)/110,0,1)*np.clip((contrast-5)/7,0,1)
        alpha=np.where(neutral,np.minimum(alpha,fine_alpha),alpha)
        alpha=np.where(alpha<.012,0,alpha)
    return alpha,restored,open_structure

def cutout(rgb,alpha):
    colors=np.clip((rgb-(1-alpha[:,:,None])*255)/np.maximum(alpha[:,:,None],1/255),0,255)
    colors[alpha<1/255]=0
    return Image.fromarray(np.dstack((colors,alpha*255)).round().astype('uint8'),'RGBA')

def shadow(rgb,alpha,obj):
    ys,xs=np.where(alpha>.5)
    region=np.zeros(alpha.shape,'float32');y0=int(ys.min()+.65*(ys.max()-ys.min()))
    region[y0:min(512,ys.max()+35),max(0,xs.min()-35):min(512,xs.max()+35)]=1
    darkness=1-rgb.mean(2)/255;neutral=np.clip((40-(rgb.max(2)-rgb.min(2)))/20,0,1)
    a=np.clip((darkness-.018)/.982,0,.65)*region*neutral*np.clip((darkness-.018)/.018,0,1)
    a=cv2.GaussianBlur(a,(0,0),1.2)
    contours,_=cv2.findContours((alpha>.03).astype('uint8'),cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_SIMPLE)
    silhouette=np.zeros(alpha.shape,'uint8');cv2.drawContours(silhouette,contours,-1,1,-1);a*=1-silhouette
    layer=Image.new('RGBA',(512,512));layer.putalpha(Image.fromarray((a*255).round().astype('uint8')))
    return Image.alpha_composite(layer,obj)

def process(entry):
    key=entry['key'];source=RUN/(key+'.png');generation=RUN/(key+'.run.json');record=OUT/(key+'.cutout.json')
    if not source.exists() or not generation.exists():return False
    saved=json.loads(generation.read_text())
    if saved.get('status')!='complete':return False
    source_sha=sha(source);assert saved['image_sha256']==source_sha,key
    if record.exists():
        existing=json.loads(record.read_text())
        if existing.get('status')=='complete':
            assert existing['source_sha256']==source_sha,key
            for name,digest in existing['files'].items():assert sha(OUT/name)==digest,name
            return True
    mask_path=OUT/(key+'-mask.png');error=None;method='apple-vision'
    if not mask_path.exists():
        result=subprocess.run([str(EXTRACTOR),str(source),str(mask_path)],capture_output=True,text=True)
        if result.returncode:error=(result.stderr+result.stdout)[-2000:];method='grabcut-fallback'
    rgb=np.array(Image.open(source).convert('RGB')).astype('float32')
    if mask_path.exists():mask=np.array(Image.open(mask_path).convert('L'))
    else:
        mask=(fallback(rgb)*255).astype('uint8');Image.fromarray(mask).save(mask_path)
    alpha,restored,open_structure=matte(rgb,mask,entry)
    coverage=float((alpha>.1).mean());assert .002<coverage<.98,(key,coverage)
    assert np.all(alpha[:2,:2]==0) and np.all(alpha[-2:,-2:]==0),(key,'opaque corner')
    obj=cutout(rgb,alpha);soft=shadow(rgb,alpha,obj)
    files={}
    for suffix,image in [('transparent',obj),('soft-shadow',soft)]:
        path=OUT/(key+'-'+suffix+'.webp');image.save(path,'WEBP',lossless=True,method=6);files[path.name]=sha(path)
        png=path.with_suffix('.png');image.save(png);files[png.name]=sha(png)
    original=OUT/(key+'-original.webp');Image.open(source).convert('RGB').save(original,'WEBP',lossless=True,method=6);files[original.name]=sha(original)
    flags=[]
    if error:flags.append('Recorte de respaldo: revisar con prioridad; Apple Vision no detectó un objeto.')
    if open_structure:flags.append('Revisar huecos y detalles finos del recorte.')
    if restored:flags.append(f'Partes blancas protegidas en la máscara ({restored} píxeles). Revisar límites.')
    if entry['topic_id'] in {3,19,20,29,30}:flags.append('Revisión humana de anatomía y sentido; la generación no garantiza articulaciones correctas.')
    if entry['production_gate']=='resolve-meaning-first':flags.append('Propuesta semántica pendiente: '+entry['editorial_note'])
    if entry['topic_id'] in {6,18,29}:flags.append('La imagen necesita el término escrito para identificar el concepto.')
    if any(w in entry['name'].lower() for w in ('glass','mirror','plastic')):flags.append('Revisar transparencia y reflejos del material sobre fondos claro y oscuro.')
    edge=np.concatenate((alpha[0],alpha[-1],alpha[:,0],alpha[:,-1]))
    if np.any(edge>.1):flags.append('Comprobar encuadre: hay contenido cerca del borde del lienzo.')
    write(record,dict(status='complete',key=key,id=entry['id'],source_sha256=source_sha,mask_sha256=sha(mask_path),
        method=method,segmentation_error=error,restored_white_pixels=restored,coverage=round(coverage,4),
        flags=flags,files=files,review_status='pending-human-review',completed_at=datetime.now(timezone.utc).isoformat()))
    print('CUTOUT',key,entry['name'],method,flush=True)
    return True

def summary(entries):
    complete=[];failed=[]
    for entry in entries:
        p=OUT/(entry['key']+'.cutout.json')
        if p.exists():
            info=json.loads(p.read_text())
            (complete if info.get('status')=='complete' else failed).append(entry['key'])
    write(OUT/'progress.json',dict(total=660,complete=len(complete),failed=failed,remaining=660-len(complete),updated_at=datetime.now(timezone.utc).isoformat()))
    return complete,failed

def sheets(entries):
    font=ImageFont.truetype('/System/Library/Fonts/Supplemental/Arial.ttf',15)
    sheet_dir=OUT/'contact-sheets';sheet_dir.mkdir(exist_ok=True)
    for topic_id in sorted({e['topic_id'] for e in entries}):
        selected=[e for e in entries if e['topic_id']==topic_id and (OUT/(e['key']+'.cutout.json')).exists()
                  and json.loads((OUT/(e['key']+'.cutout.json')).read_text()).get('status')=='complete']
        if not selected:continue
        sheet=Image.new('RGB',(6*200,((len(selected)+5)//6)*240),'#f3f6fc');d=ImageDraw.Draw(sheet)
        for i,e in enumerate(selected):
            im=Image.open(OUT/(e['key']+'-soft-shadow.webp')).convert('RGBA');bg=Image.new('RGBA',im.size,'#17243a');tile=Image.alpha_composite(bg,im).convert('RGB').resize((184,184),Image.Resampling.LANCZOS)
            x,y=i%6*200+8,i//6*240+8;sheet.paste(tile,(x,y));d.text((x,y+188),e['name'][:24],font=font,fill='#182646');d.text((x,y+208),e['key'],font=font,fill='#526079')
        sheet.save(sheet_dir/f'topic-{topic_id:02d}.jpg',quality=95)

def main():
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--watch',action='store_true');parser.add_argument('--sheets',action='store_true');args=parser.parse_args()
    OUT.mkdir(exist_ok=True,parents=True);entries=json.loads((RUN/'generation-plan.json').read_text())['entries']
    if args.sheets:sheets(entries);return
    last_sheet_count=0
    while True:
        count=0
        for entry in entries:
            record=OUT/(entry['key']+'.cutout.json')
            if record.exists():continue
            try:count+=bool(process(entry))
            except Exception as error:
                write(record,dict(status='failed',key=entry['key'],error=repr(error),review_status='requires-repair'))
                print('CUTOUT FAILED',entry['key'],repr(error),flush=True)
        complete,failed=summary(entries)
        if count and (len(complete)-last_sheet_count>=12 or len(complete)+len(failed)==660):
            sheets(entries);last_sheet_count=len(complete)
        if len(complete)+len(failed)==660 or not args.watch:break
        time.sleep(2)
    print('CUTOUT SUMMARY',len(complete),'complete;',len(failed),'require repair',flush=True)

if __name__=='__main__':main()
