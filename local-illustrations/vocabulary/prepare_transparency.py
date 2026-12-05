#!/usr/bin/env python3
"""Local white-background matting trial using saved Apple Vision masks."""
import argparse
import hashlib
import html
import json
import shutil
from pathlib import Path
import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent
OUT = ROOT/'outputs/transparency-02'
UNCHANGED = set()
PREVIOUS = ROOT/'outputs/transparency-02'
SAMPLES = [('vocab-0145','Queso',(55,285,195,425)),
           ('vocab-0009','Roble',(65,325,205,465)),
           ('vocab-0134','Bicicleta',(302,275,442,415))]
SELECTION_FILE=ROOT/'selection-current.json' if (ROOT/'selection-current.json').exists() else ROOT/'completion-summary.json'
SELECTION = {e['key']: e for e in json.loads(SELECTION_FILE.read_text())['selected']}
CATALOG = json.loads((ROOT/'catalog.json').read_text())
for entry in CATALOG['entries']:
    if entry['sample'] and entry['key'] not in {s[0] for s in SAMPLES}:
        SAMPLES.append((entry['key'],entry['meaning'],(186,186,326,326)))

def source_for(key): return ROOT/SELECTION[key]['path']

def sha(path): return hashlib.sha256(path.read_bytes()).hexdigest()

def rgba(rgb, alpha):
    # Remove white matte contamination in partially transparent pixels.
    foreground=(rgb-(1-alpha[:,:,None])*255)/np.maximum(alpha[:,:,None],1/255)
    foreground=np.clip(foreground,0,255)
    foreground[alpha<1/255]=0
    return Image.fromarray(np.dstack((foreground,np.clip(alpha*255,0,255))).round().astype('uint8'),'RGBA')

def matte(rgb, mask, key):
    alpha=mask.astype('float32')/255
    if key=='vocab-0040':
        # The sclera and iris highlights belong to the eye. Fill internal mask
        # holes while retaining the antialiased exterior silhouette.
        contours,_=cv2.findContours((alpha>.5).astype('uint8'),cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_SIMPLE)
        opaque=np.zeros(mask.shape,'uint8');cv2.drawContours(opaque,contours,-1,1,-1)
        alpha=np.maximum(alpha,opaque)
    if key=='vocab-0491':
        # The white pillow is part of the bed, not a transparent opening.
        contours,_=cv2.findContours((alpha>.5).astype('uint8'),cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_SIMPLE)
        filled=np.zeros(mask.shape,'uint8');cv2.drawContours(filled,contours,-1,1,-1)
        alpha=np.maximum(alpha,filled)
        pillow=np.zeros(mask.shape,'uint8')
        cv2.fillPoly(pillow,[np.array([(270,208),(299,180),(326,179),(365,186),(390,197),(410,204),(410,214),(386,234),(342,225),(306,216)],dtype='int32')],1)
        alpha=np.maximum(alpha,pillow)
    if key=='vocab-0134':
        # Vision treats the wheel interiors as opaque. This sample-specific
        # correction removes only near-white pixels in each wheel region, not the
        # pale metal handlebar or the other illustrations' white objects.
        wheel=np.zeros(mask.shape,'uint8')
        cv2.ellipse(wheel,(120,324),(88,105),0,0,360,255,-1)
        cv2.ellipse(wheel,(383,334),(93,110),0,0,360,255,-1)
        darkness=255-rgb.min(axis=2)
        t=np.clip((darkness-8)/28,0,1)
        t=t*t*(3-2*t)
        alpha=np.where(wheel>0,np.minimum(alpha,t),alpha)
    core=cv2.erode((alpha>.98).astype('uint8'),np.ones((3,3),'uint8'))>0
    _,labels=cv2.distanceTransformWithLabels((~core).astype('uint8'),cv2.DIST_L2,5,labelType=cv2.DIST_LABEL_PIXEL)
    nearest=rgb[core][np.clip(labels-1,0,core.sum()-1)]
    delta=nearest-255
    denom=(delta*delta).sum(axis=2)
    estimated=np.clip(((rgb-255)*delta).sum(axis=2)/np.maximum(denom,1),0,1)
    band=(cv2.dilate((alpha>.5).astype('uint8'),np.ones((3,3),'uint8'))>0)&(~core)
    alpha=np.where(band & (denom>500),estimated,alpha)
    if key=='vocab-0134':
        # Thin neutral spokes have no opaque 3x3 core. Do not assign their
        # foreground color from a nearby blue fork or orange rim: retain a
        # dedicated antialiased silver-gray matte instead.
        neutral=(rgb.max(axis=2)-rgb.min(axis=2))<24
        contrast=255-rgb.mean(axis=2)
        spoke_alpha=np.clip((contrast-5)/110,0,1)*np.clip((contrast-5)/7,0,1)
        alpha=np.where((wheel>0)&neutral,spoke_alpha,alpha)
    alpha=np.where(alpha<.012,0,alpha)
    if key=='vocab-0307':
        # Preserve the white coat while clearing the small background opening
        # between the two trouser legs in the corrected full-body portrait.
        gap=np.zeros(mask.shape,'bool');gap[360:460,245:268]=True
        opening=np.clip((250-rgb.min(axis=2))/30,0,1)
        alpha=np.where(gap,np.minimum(alpha,opening),alpha)
    return alpha

def with_shadow(rgb,alpha):
    # A black semitransparent layer reproduces the neutral gray original shadow
    # on white without retaining the white floor. This is a conservative estimate,
    # not an exact recovery of the original lighting.
    ys,xs=np.where(alpha>.5)
    region=np.zeros(alpha.shape,'float32')
    y0=int(ys.min()+.65*(ys.max()-ys.min()))
    region[y0:min(512,ys.max()+35),max(0,xs.min()-35):min(512,xs.max()+35)]=1
    neutral=np.clip((40-(rgb.max(axis=2)-rgb.min(axis=2)))/20,0,1)
    darkness=1-rgb.mean(axis=2)/255
    shadow=np.clip((darkness-.018)/.982,0,.65)*region*neutral
    # Suppress tiny background compression specks without hard shadow edges.
    shadow*=np.clip((darkness-.018)/.018,0,1)
    shadow=cv2.GaussianBlur(shadow,(0,0),1.2)
    # Do not mistake thin gray spokes inside the wheel for a floor shadow.
    contours,_=cv2.findContours((alpha>.03).astype('uint8'),cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_SIMPLE)
    silhouette=np.zeros(alpha.shape,'uint8');cv2.drawContours(silhouette,contours,-1,1,-1)
    shadow*=1-silhouette
    obj=rgba(rgb,alpha)
    layer=Image.new('RGBA',obj.size,(0,0,0,0))
    layer.putalpha(Image.fromarray((shadow*255).round().astype('uint8')))
    return Image.alpha_composite(layer,obj),shadow

def background(size,color):
    if color!='checker':return Image.new('RGBA',size,color)
    y,x=np.indices((size[1],size[0]));v=np.where(((x//16+y//16)%2)==0,237,208).astype('uint8')
    return Image.fromarray(np.dstack((v,v,v,np.full_like(v,255))),'RGBA')

def composite(im,color):return Image.alpha_composite(background(im.size,color),im).convert('RGB')

def build():
    OUT.mkdir(exist_ok=True,parents=True)
    manifest=[]
    for key,name,crop in SAMPLES:
        if key in UNCHANGED:
            previous=PREVIOUS
            for path in previous.glob(key+'-*'):
                if path.is_file():shutil.copy2(path,OUT/path.name)
            old=json.loads((previous/'manifest.json').read_text())
            manifest.append(next(e for e in old['samples'] if e['key']==key))
            continue
        source=source_for(key);mask_path=OUT/(key+'-mask.png')
        rgb=np.array(Image.open(source).convert('RGB')).astype('float32')
        mask=np.array(Image.open(mask_path).convert('L'))
        alpha=matte(rgb,mask,key)
        cutout=rgba(rgb,alpha);soft,shadow=with_shadow(rgb,alpha)
        Image.open(source).save(OUT/(key+'-original.png'))
        for suffix,im in [('-transparent',cutout),('-soft-shadow',soft)]:
            path=OUT/(key+suffix+'.png');im.save(path)
            im.save(path.with_suffix('.webp'),'WEBP',lossless=True,method=6)
        Image.fromarray((shadow*255).round().astype('uint8')).save(OUT/(key+'-shadow-mask.png'))
        manifest.append(dict(key=key,name=name,source=str(source.relative_to(ROOT)),source_sha256=sha(source),
                             mask_sha256=sha(mask_path),transparent_sha256=sha(OUT/(key+'-transparent.png')),
                             shadow_sha256=sha(OUT/(key+'-soft-shadow.png')),crop=crop,
                             transparent_pixels=int((np.array(soft)[:,:,3]==0).sum()),
                             semitransparent_pixels=int(((np.array(soft)[:,:,3]>0)&(np.array(soft)[:,:,3]<255)).sum())))
    font='/System/Library/Fonts/Supplemental/Arial.ttf'
    title=ImageFont.truetype(font,20);small=ImageFont.truetype(font,16)
    overview=Image.new('RGB',(960,len(SAMPLES)*350+55),'#f3f6fc');draw=ImageDraw.Draw(overview)
    for i,label in enumerate(['Transparencia / cuadrícula','Sobre fondo claro','Sobre fondo oscuro']):draw.text((i*320+12,16),label,font=small,fill='#182646')
    details=Image.new('RGB',(960,len(SAMPLES)*340+55),'#f3f6fc');dd=ImageDraw.Draw(details)
    for i,label in enumerate(['Original · detalle','Recorte sin sombra · oscuro','Sombra suave · oscuro']):dd.text((i*320+12,16),label,font=small,fill='#182646')
    for row,(key,name,crop) in enumerate(SAMPLES):
        im=Image.open(OUT/(key+'-soft-shadow.png')).convert('RGBA')
        for col,bg in enumerate(['checker','#f3f6fc','#17243a']):
            tile=composite(im,bg).resize((300,300),Image.Resampling.LANCZOS)
            overview.paste(tile,(col*320+10,row*350+50))
            draw.text((col*320+12,row*350+355),name,font=title,fill='#182646')
        original=Image.open(source_for(key)).convert('RGB')
        no_shadow=Image.open(OUT/(key+'-transparent.png')).convert('RGBA')
        views=[original,composite(no_shadow,'#17243a'),composite(im,'#17243a')]
        for col,view in enumerate(views):
            tile=view.crop(crop).resize((300,300),Image.Resampling.NEAREST)
            details.paste(tile,(col*320+10,row*340+50));dd.text((col*320+12,row*340+355),name,font=small,fill='#182646')
    overview.save(OUT/'comparison.jpg',quality=96)
    details.save(OUT/'edge-details.jpg',quality=96)
    cards=[]
    for key,name,crop in SAMPLES:
        cards.append(f'''<article><h2>{name}</h2><div class="stage"><img data-key="{key}" src="{key}-soft-shadow.png" alt="{name}"></div><p><a href="{key}-transparent.png" download>PNG sin sombra</a> · <a href="{key}-soft-shadow.png" download>PNG con sombra</a> · <a href="{key}-soft-shadow.webp" download>WebP con alfa</a></p></article>''')
    (OUT/'index.html').write_text('''<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Prueba de transparencia</title><style>*{box-sizing:border-box}body{font:16px system-ui;color:#182646;background:#f3f6fc;max-width:1300px;margin:32px auto;padding:0 20px;line-height:1.5}button,input,select{font:inherit;padding:8px;margin:4px}button{cursor:pointer}header{position:sticky;top:0;background:#f3f6fcee;z-index:2;padding:8px}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:18px}article{background:white;border-radius:20px;padding:18px;min-width:0}.stage{height:360px;overflow:auto;background-color:#eee;background-image:conic-gradient(#ddd 25%,#eee 0 50%,#ddd 0 75%,#eee 0);background-size:32px 32px}.stage img{display:block;width:100%;max-width:none;transform-origin:top left}p{font-size:14px}h2{font-size:20px}a{color:#2156b9}.sheet{width:100%;max-width:960px}</style><h1>Transparencia · prueba local</h1><p>Diez imágenes originales de MFLUX, recortadas localmente con Apple Vision y refinamiento de máscara. PNG y WebP con alfa real. Originales intactos. Propuesta de revisión, sin cambios en la app.</p><header><label>Versión <select id="version"><option value="soft-shadow">Sombra suave</option><option value="transparent">Sin sombra</option><option value="original">Original blanco</option><option value="mask">Máscara Vision inicial</option><option value="shadow-mask">Máscara de sombra</option></select></label><div>Fondo <button data-bg="checker">Cuadrícula</button><button data-bg="#f3f6fc">Claro</button><button data-bg="#17243a">Oscuro</button><button data-bg="#315ae8">Azul</button><label>Personalizado <input type="color" id="color" value="#17243a"></label></div><label>Ampliación <select id="zoom"><option value="100">Ajustar</option><option value="200">200 %</option><option value="400">400 %</option></select></label></header><main>'''+''.join(cards)+'''</main><h2>Bordes ampliados</h2><p>Recortes de 140 × 140 píxeles ampliados sin suavizado. De izquierda a derecha: original, recorte sin sombra sobre oscuro, recorte con sombra sobre oscuro. La sombra negra se vuelve menos visible sobre fondos oscuros.</p><img class="sheet" src="edge-details.jpg" alt="Detalles de bordes"><h2>Qué comprobar</h2><p>Queso: borde y parte inferior del plato blanco. Roble: hoja, bellotas y sombras de contacto. Bicicleta: huecos entre radios y contorno de las ruedas; la máscara automática rellenaba las ruedas y se ha refinado específicamente para esta prueba. No es todavía un proceso general validado para toda la colección.</p><script>const imgs=[...document.querySelectorAll('.stage img')];document.querySelector('#version').onchange=e=>imgs.forEach(im=>im.src=im.dataset.key+'-'+e.target.value+'.png');function setBg(color){document.querySelectorAll('.stage').forEach(e=>{e.style.backgroundImage=color==='checker'?'':'none';e.style.backgroundColor=color==='checker'?'#eee':color})}document.querySelectorAll('[data-bg]').forEach(b=>b.onclick=()=>setBg(b.dataset.bg));document.querySelector('#color').oninput=e=>setBg(e.target.value);document.querySelector('#zoom').onchange=e=>imgs.forEach(im=>im.style.width=e.target.value==='100'?'100%':(512*Number(e.target.value)/100)+'px');</script></html>''')
    (OUT/'manifest.json').write_text(json.dumps(dict(method='Local Apple Vision foreground mask, sample-specific wheel refinement, white-matte decontamination, estimated neutral shadow as separate semitransparent layer',network_used=False,inputs_unchanged=True,review_status='trial-not-approved',samples=manifest),ensure_ascii=False,indent=2)+'\n')
    print(f'Saved {len(SAMPLES)} transparent PNG/WebP pairs, soft-shadow variants and review gallery.')

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--run',default='transparency-03')
    parser.add_argument('--ids',nargs='+',type=int)
    parser.add_argument('--previous-run',default='transparency-02')
    args=parser.parse_args()
    if Path(args.run).name!=args.run or args.run in ('.','..'):parser.error('Use a single output folder name')
    OUT=ROOT/'outputs'/args.run
    if Path(args.previous_run).name!=args.previous_run or args.previous_run in ('.','..'):parser.error('Use a single previous run folder name')
    PREVIOUS=ROOT/'outputs'/args.previous_run
    if args.ids:
        selected={f'vocab-{i:04d}' for i in args.ids}
        if selected-set(SELECTION):parser.error('IDs must be selected samples')
        if args.run==args.previous_run:parser.error('Choose a new run to preserve previous cutouts')
        UNCHANGED=set(SELECTION)-selected
    build()
