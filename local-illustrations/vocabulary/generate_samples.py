#!/usr/bin/env python3
"""Generate only the ten vocabulary samples locally, without touching app assets."""
import argparse
from datetime import datetime, timezone
import hashlib
import html
import importlib.metadata
import json
import os
from pathlib import Path
import subprocess
import time

ROOT = Path(__file__).resolve().parent
LOCAL = ROOT.parent

def sha(path): return hashlib.sha256(path.read_bytes()).hexdigest()

def gallery(catalog, out):
    from PIL import Image, ImageDraw, ImageFont
    entries = [e for e in catalog['entries'] if e['sample']]
    review_path=ROOT/'visual-review.json'
    review=json.loads(review_path.read_text()) if review_path.exists() else {'notes':{}}
    cards, thumbs = [], []
    for e in entries:
        path = out / (e['key']+'.png')
        if not path.exists() and (ROOT/'selection-current.json').exists():
            selection=json.loads((ROOT/'selection-current.json').read_text())
            selected=next((s for s in selection['selected'] if s['key']==e['key']),None)
            if selected:path=ROOT/selected['path']
        if not path.exists() and out.name != 'sample-01':
            path = ROOT/'outputs/sample-01'/(e['key']+'.png')
        if not path.exists(): continue
        with Image.open(path) as im:
            im.convert('RGB').save(path.with_suffix('.webp'), 'WEBP', quality=90, method=6)
            thumbs.append((e, im.convert('RGB').resize((240,240),Image.Resampling.LANCZOS)))
        esc=html.escape
        saved = json.loads(path.with_suffix('.run.json').read_text())
        image_url = os.path.relpath(path.with_suffix('.webp'),out)
        note=review['notes'].get(str(e['id']),'')
        cards.append(f'<article><img src="{esc(image_url)}" alt="{esc(e["meaning"])}"><h2>{esc(e["name"])} · {esc(e["meaning"])}</h2><p>{esc(e["topic"])} · ID {e["id"]}</p><p>Pendiente de aprobación</p><p>{esc(note)}</p><details><summary>Prompt y revisión</summary><p>{esc(saved["prompt"])}</p><p>{esc(", ".join(e["review_flags"]))}</p></details></article>')
    (out/'index.html').write_text('''<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Muestras de vocabulario</title><style>body{font:16px system-ui;color:#182646;background:#f3f6fc;max-width:1200px;margin:32px auto;padding:0 20px}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:20px}article{background:white;border-radius:20px;padding:18px}img{width:100%;aspect-ratio:1;object-fit:contain}h2{font-size:18px}p{line-height:1.5}details{font-size:13px}</style><h1>Vocabulario · muestras locales</h1><p>Mismo modelo, referencia y estilo que las palabras aprobadas. FLUX.2 Klein 4B · 4 bits · 512 × 512 · 4 pasos · semilla 42. Pendientes de revisión humana; sin sustituir imágenes de la app.</p><p><a href="../../catalog-review.html">Catálogo completo</a></p><main>'''+''.join(cards)+'</main></html>')
    if thumbs:
        sheet=Image.new('RGB',(5*260,((len(thumbs)+4)//5)*292),'#f3f6fc')
        draw=ImageDraw.Draw(sheet)
        font_path=Path('/System/Library/Fonts/Supplemental/Arial.ttf')
        title_font=ImageFont.truetype(str(font_path),16) if font_path.exists() else ImageFont.load_default(size=16)
        detail_font=ImageFont.truetype(str(font_path),14) if font_path.exists() else ImageFont.load_default(size=14)
        for i,(e,im) in enumerate(thumbs):
            x,y=i%5*260+10,i//5*292+10
            sheet.paste(im,(x,y));draw.text((x+4,y+242),e['name'],fill='#182646',font=title_font)
            draw.text((x+4,y+263),e['meaning'],fill='#526079',font=detail_font)
        sheet.save(out/'contact-sheet.jpg',quality=95)

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--run',default='sample-01')
    parser.add_argument('--plan',action='store_true')
    parser.add_argument('--gallery-only',action='store_true')
    parser.add_argument('--ids',nargs='+',type=int,help='Generate selected sample IDs only; other samples remain in the gallery')
    parser.add_argument('--pose-reference',type=Path,help='Optional local pose guide; style still comes from the locked reference')
    parser.add_argument('--pose-first',action='store_true',help='Place the pose guide before the style reference')
    parser.add_argument('--pose-only',action='store_true',help='Use only the supplied reference to refine an already styled candidate')
    args=parser.parse_args()
    if args.pose_reference:
        args.pose_reference=args.pose_reference.resolve()
        if not args.pose_reference.is_file():parser.error('Pose reference missing')
    if Path(args.run).name != args.run or args.run in ('.','..'): parser.error('Use a single run folder name')
    catalog=json.loads((ROOT/'catalog.json').read_text())
    if args.ids and set(args.ids)-{e['id'] for e in catalog['entries'] if e['sample']}: parser.error('IDs must belong to the ten selected samples')
    lock=json.loads((LOCAL/'style-lock.json').read_text())
    assert sha(LOCAL/'style-lock.json')==catalog['style_lock_sha256']
    assert sha(LOCAL/lock['reference_image'])==lock['reference_sha256']
    assert sha(LOCAL.parent/catalog['source'])==catalog['source_sha256']
    for pkg in ('mflux','mlx'): assert importlib.metadata.version(pkg)==lock[pkg+'_version']
    out=ROOT/'outputs'/args.run;out.mkdir(parents=True,exist_ok=True)
    if args.gallery_only: gallery(catalog,out);return
    env=os.environ.copy()
    env.update(HF_HOME=str(LOCAL/'.cache/huggingface'),MPLCONFIGDIR=str(LOCAL/'.cache/matplotlib'),
               XDG_CACHE_HOME=str(LOCAL/'.cache'),TOKENIZERS_PARALLELISM='false',HF_HUB_DISABLE_XET='1',HF_HUB_OFFLINE='1')
    plan=[]
    for e in (e for e in catalog['entries'] if e['sample']):
        if args.ids and e['id'] not in args.ids: continue
        target=out/(e['key']+'.png');record=out/(e['key']+'.run.json')
        prompt=e['prompt']
        if args.pose_reference:
            prompt+=' Image 1 is the locked art-style reference ONLY. Image 2 is a rough pose guide: reproduce its arm and head positions accurately, but render them as the polished rounded 3D cartoon of Image 1. Do not copy the flat drawing style. Follow the continuous shoulder-upper arm-elbow-forearm-hand chain in the guide. The guide is a FRONT VIEW. The raised arm starts from the shoulder on the RIGHT of the image, its elbow stays to the right, and its forearm folds leftwards across the mouth. The opposite arm hangs from the shoulder on the LEFT of the image. Keep the two shoulder attachments in exactly these positions.'
            if args.pose_first:prompt=prompt.replace('Image 1 is the locked art-style reference ONLY. Image 2 is a rough pose guide','Image 2 is the locked art-style reference ONLY. Image 1 is a rough pose guide').replace('3D cartoon of Image 1','3D cartoon of Image 2')
        references=[str(LOCAL/lock['reference_image'])]+([str(args.pose_reference)] if args.pose_reference else [])
        if args.pose_reference and args.pose_first:references.reverse()
        if args.pose_only:
            if not args.pose_reference:parser.error('--pose-only requires --pose-reference')
            references=[str(args.pose_reference)]
            prompt='Refine this exact existing 3D cartoon illustration. Preserve the person, art style, clothing, colors, hands, shoulder connections and bent-arm pose exactly. Change ONLY the mouth area: remove the orange blob or protruding tongue, hide the mouth naturally in the blue sleeve at the crook of the bent elbow, as if coughing into the elbow. No tongue, no food, no object near the mouth, no extra fingers or limbs. Plain white background, same framing and margins.'
        cmd=[str(LOCAL/'.venv/bin/mflux-generate-flux2-edit'),'--model',str(LOCAL/lock['model_snapshot']),
             '--base-model',lock['model'],'--quantize',str(lock['quantize']),'--low-ram',
             '--compute-precision',lock['compute_precision'],'--width',str(lock['width']),'--height',str(lock['height']),
             '--steps',str(lock['steps']),'--seed',str(lock['seed']),'--image-paths',*references,
             '--prompt',prompt,'--output',str(target),'--make-conf']
        plan.append(dict(id=e['id'],key=e['key'],prompt=prompt,command=cmd))
        if args.plan: continue
        if target.exists():
            saved=json.loads(record.read_text())
            assert saved['status']=='complete' and saved['prompt']==prompt and saved['image_sha256']==sha(target), 'Choose a new --run for changed images'
            print('Skip',e['name'],flush=True);continue
        info=dict(id=e['id'],key=e['key'],name=e['name'],meaning=e['meaning'],prompt=prompt,command=cmd,
                  style_id=lock['style_id'],reference_sha256=lock['reference_sha256'],model_revision=lock['model_revision'],
                  mflux_version=lock['mflux_version'],mlx_version=lock['mlx_version'],
                  source_sha256=catalog['source_sha256'],started_at=datetime.now(timezone.utc).isoformat(),status='running')
        if args.pose_reference:info.update(pose_reference=str(args.pose_reference),pose_reference_sha256=sha(args.pose_reference))
        record.write_text(json.dumps(info,ensure_ascii=False,indent=2)+'\n')
        print('Generating',e['name'],flush=True);start=time.monotonic()
        with (out/(e['key']+'.log')).open('w') as log:
            result=subprocess.run(cmd,env=env,stdout=log,stderr=subprocess.STDOUT)
        info.update(returncode=result.returncode,elapsed_seconds=round(time.monotonic()-start,2),status='failed')
        if result.returncode==0 and target.exists():
            from PIL import Image
            with Image.open(target) as im:
                im.load();assert im.size==(lock['width'],lock['height'])
            info.update(status='complete',image_sha256=sha(target))
        record.write_text(json.dumps(info,ensure_ascii=False,indent=2)+'\n')
        if info['status']!='complete':
            print((out/(e['key']+'.log')).read_text()[-4000:]);raise SystemExit(result.returncode or 1)
        gallery(catalog,out)
        print('Done',e['name'],info['elapsed_seconds'],'s',flush=True)
    if args.plan:
        plan_name='sample-plan.json' if args.run=='sample-01' else args.run+'-plan.json'
        (ROOT/plan_name).write_text(json.dumps(dict(style_id=lock['style_id'],count=len(plan),entries=plan),ensure_ascii=False,indent=2)+'\n')
        print('Planned',len(plan),'images; no generation started')
    else: gallery(catalog,out)

if __name__=='__main__': main()
