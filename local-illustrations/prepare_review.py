#!/usr/bin/env python3
"""Inspect completed assets and package an offline vocabulary review."""
import argparse
from collections import Counter
import hashlib
import html
import json
from pathlib import Path
import shutil
import statistics
import zipfile

from PIL import Image, ImageDraw, ImageFont
from generate import ROOT


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def write_json(path, value):
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2) + '\n')


def collect(run, partial=False):
    catalog = json.loads((ROOT / 'catalog.json').read_text())
    lock = json.loads((ROOT / 'style-lock.json').read_text())
    flags_path = ROOT / 'visual-review.json'
    flags = json.loads(flags_path.read_text()) if flags_path.exists() else {}
    rows = []
    missing = []
    for entry in catalog['entries']:
        word = entry['word']
        approved = entry['generation_status'] == 'approved'
        image = ROOT / entry['approved_image'] if approved else run / f'{word}.png'
        record_path = image.with_suffix('.run.json')
        record = json.loads(record_path.read_text()) if record_path.exists() else {}
        if not image.exists() or record.get('status') != 'complete':
            missing.append(word)
            continue
        with Image.open(image) as im:
            im.load()
            if im.size != (512, 512):
                raise ValueError(f'Unexpected image size: {word}: {im.size}')
        image_sha = sha(image)
        if approved and image_sha != lock['approved_image_sha256'][word]:
            raise ValueError(f'Approved image changed: {word}')
        if record['prompt'] != entry['prompt'] or record['reference_sha256'] != lock['reference_sha256']:
            raise ValueError(f'Prompt or reference drift: {word}')
        if not approved:
            command = record['command']
            for flag, setting in (('--quantize', 'quantize'), ('--steps', 'steps'),
                                  ('--seed', 'seed'), ('--width', 'width'), ('--height', 'height'),
                                  ('--compute-precision', 'compute_precision')):
                if command[command.index(flag)+1] != str(lock[setting]):
                    raise ValueError(f'Generation setting differs: {word}: {setting}')
            if record.get('model_revision') != lock['model_revision'] or record.get('style_id') != lock['style_id']:
                raise ValueError(f'Model or style revision differs: {word}')
        reasons = []
        if entry['requires_text_support']:
            reasons.append('El significado necesita apoyo textual; la imagen sola puede ser ambigua.')
        reasons.extend(flags.get(word, []))
        if entry['visual_clarity'] == 'medium' and not approved:
            reasons.append('Comprobar que la escena transmite el sentido elegido y se distingue de palabras próximas.')
        priority = 'alta' if entry['requires_text_support'] or flags.get(word) else ('media' if entry['visual_clarity'] == 'medium' and not approved else 'normal')
        rows.append({
            'word': word, 'meaning': entry['meaning'], 'approved_previous': approved,
            'image_sha256': image_sha, 'image_source': str(image.relative_to(ROOT)),
            'image': f'media/{word}.webp', 'priority': priority,
            'doubtful': bool(reasons), 'reasons': reasons,
            'editorial_note': entry['review_note'],
            'confusable_with': sorted(set(entry['confusable_with']) | set({
                'that': ['there'], 'there': ['that'], 'manager': ['teacher'], 'teacher': ['manager'],
                'afternoon': ['morning', 'sunny'], 'morning': ['afternoon'], 'sunny': ['afternoon'],
            }.get(word, []))),
            'source_meanings': entry['source_meanings'], 'translation_change': entry['translation_change'],
            'contexts': entry['contexts'], 'qa_checks': entry['qa_checks'],
            'elapsed_seconds': record.get('elapsed_seconds'),
            'started_at': record.get('started_at', ''),
            'peak_mlx_memory_gb': record.get('peak_mlx_memory_gb'),
        })
    if missing and not partial:
        raise ValueError(f'{len(missing)} images still pending: {", ".join(missing[:12])}')
    return catalog, rows, missing


def sheets(run, rows):
    target = run / 'inspection'
    target.mkdir(exist_ok=True)
    paths = []
    font_path = '/System/Library/Fonts/Supplemental/Arial.ttf'
    title_font = ImageFont.truetype(font_path, 19)
    caption_font = ImageFont.truetype(font_path, 13)
    rows = sorted(rows, key=lambda r: (r['approved_previous'], r['started_at'] if not r['approved_previous'] else r['word']))
    for start in range(0, len(rows), 16):
        group = rows[start:start+16]
        path = target / f'page-{start//16+1:02}.jpg'
        # Finished pages are immutable during generation; avoid unnecessary rewrites.
        signature = hashlib.sha256(''.join(r['image_sha256'] for r in group).encode()).hexdigest()
        signature_path = path.with_suffix('.sha256')
        if signature_path.exists() and signature_path.read_text() == signature and path.exists():
            paths.append(str(path))
            continue
        sheet = Image.new('RGB', (1040, 1160), '#f3f6fc')
        draw = ImageDraw.Draw(sheet)
        for i, row in enumerate(group):
            x, y = i % 4 * 260 + 10, i // 4 * 290 + 10
            with Image.open(ROOT / row['image_source']) as im:
                thumbnail = im.convert('RGB').resize((240, 240), Image.Resampling.LANCZOS)
                sheet.paste(thumbnail, (x, y))
            draw.text((x+5, y+242), row['word'], fill='#182646', font=title_font)
            caption = 'APROBADA PREVIA' if row['approved_previous'] else row['meaning']
            draw.text((x+5, y+266), caption, fill='#54627a', font=caption_font)
        sheet.save(path, quality=94)
        signature_path.write_text(signature)
        paths.append(str(path))
    return paths


def package(run, rows):
    target = run / 'revision-companera'
    media = target / 'media'
    media.mkdir(parents=True, exist_ok=True)
    with Image.open(ROOT / 'reference-512.png') as im:
        im.save(target / 'referencia-estilo.webp', 'WEBP', quality=92, method=6)
    for row in rows:
        destination = target / row['image']
        with Image.open(ROOT / row['image_source']) as im:
            im.save(destination, 'WEBP', quality=90, method=6)
    source_rows = [{k: v for k, v in row.items() if k != 'image_source'} for row in rows]
    data = {'schema_version': 1, 'catalog_sha256': sha(ROOT / 'catalog.json'),
            'rows': source_rows, 'summary': dict(Counter(r['priority'] for r in rows))}
    write_json(target / 'catalogo-revision.json', data)
    write_json(target / 'decisiones-iniciales.json', {
        'schema_version': 1, 'catalog_sha256': data['catalog_sha256'],
        'decisions': {r['word']: {'status': 'aprobada_previa' if r['approved_previous'] else 'pendiente',
                                'comment': '', 'image_sha256': r['image_sha256']} for r in rows},
    })
    (target / 'index.html').write_text(review_html(data))
    (target / 'LEEME.txt').write_text(
        'REVISION DE ILUSTRACIONES\n\n'
        '1. Descomprime la carpeta completa y abre index.html en un navegador. No requiere red.\n'
        '2. El filtro inicial muestra las imágenes dudosas. Puedes ver toda la colección.\n'
        '3. Revisa el significado, el dibujo y las notas. Marca aprobar, repetir o usar texto y añade comentarios.\n'
        '4. Las 12 aprobadas previamente están bloqueadas para conservar su selección; admiten comentarios.\n'
        '5. Pulsa Exportar decisiones y devuelve ese JSON. El archivo puede importarse al volver a abrir la revisión.\n'
        '6. Las decisiones se guardan también en este navegador cuando permite almacenamiento local. Exporta siempre antes de cerrar.\n\n'
        'El paquete no aplica cambios a la app ni publica nada. Las etiquetas de prioridad son una preselección para revisión humana.\n'
    )
    archive = run / 'revision-companera.zip'
    with zipfile.ZipFile(archive, 'w', zipfile.ZIP_DEFLATED) as z:
        for file in sorted(target.rglob('*')):
            if file.is_file():
                z.write(file, Path(target.name) / file.relative_to(target))
    return target, archive


def review_html(data):
    embedded = json.dumps(data, ensure_ascii=False).replace('<', '\\u003c')
    return HTML_TEMPLATE.replace('__REVIEW_DATA__', embedded)


HTML_TEMPLATE = '''<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Revisión de ilustraciones</title><style>
*{box-sizing:border-box}body{font:16px system-ui;color:#182646;background:#f3f6fc;margin:0;padding:24px;line-height:1.5}header,main{max-width:1300px;margin:auto}
h1{font-size:30px;margin:0}header>p{max-width:900px}.tools{display:flex;flex-wrap:wrap;gap:10px;margin:18px 0}button,input,select,textarea{font:inherit;border:1px solid #acbcd6;border-radius:8px;padding:9px;background:white;color:#182646}button{cursor:pointer}button.primary{background:#2f64e9;color:white;border-color:#2f64e9}
input[type=search]{min-width:250px}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));gap:18px}article{background:white;border:1px solid #dce4f2;border-radius:18px;padding:18px}article[hidden]{display:none}
article img{width:100%;height:240px;object-fit:contain;cursor:zoom-in}h2{margin:12px 0 4px;font-size:22px}h2 span{display:block;font-size:16px;font-weight:500}.badge{font-size:12px;background:#eaf0ff;padding:4px 7px;border-radius:6px}.alta{background:#fff0d4;color:#754600}.approved{background:#e5f5eb;color:#1e633b}details{font-size:14px;margin:12px 0}summary{cursor:pointer;font-weight:600}li{margin:8px 0}article p{font-size:14px}article label{display:block;margin-top:12px;font-size:14px}textarea,article select{display:block;width:100%;margin-top:5px}textarea{min-height:82px;resize:vertical}.note{color:#53647e}#message{min-height:24px}dialog{border:0;border-radius:16px;max-width:95vw;padding:16px}dialog img{width:min(512px,80vw)}dialog::backdrop{background:#14213da8}.close{display:block;margin-left:auto}
.card-size article img{width:112px;height:112px;display:block;margin:0 auto}
@media print{.tools,button{display:none}body{padding:0;background:white}main{display:block}article{break-inside:avoid;page-break-inside:avoid;margin:12px 0}article img{height:190px}}
</style><header><h1>Revisión de ilustraciones</h1><p>159 palabras: 147 imágenes nuevas y 12 aprobadas previamente. Las dudas marcadas combinan ambigüedad del significado y observaciones visuales. Revisa también las palabras próximas y el contexto.</p>
<details><summary>Ver referencia de estilo</summary><img src="referencia-estilo.webp" width="180" height="180" alt="Ilustración de sesión usada como referencia de estilo"></details>
<div class="tools"><input id="search" type="search" placeholder="Palabra, significado o sesión" aria-label="Buscar">
<select id="scope" aria-label="Grupo"><option value="doubtful">Dudosas</option><option value="high">Prioridad alta</option><option value="new">147 nuevas</option><option value="approved">12 aprobadas previamente</option><option value="all">Toda la colección</option></select>
<select id="state" aria-label="Decisión"><option value="">Todas las decisiones</option><option value="pendiente">Pendientes</option><option value="aprobar">Aprobar</option><option value="repetir">Repetir</option><option value="texto">Usar texto</option></select>
<button id="size" aria-pressed="false">Ver a tamaño de tarjeta</button><button class="primary" id="export">Exportar decisiones</button><button id="import">Importar decisiones</button><input hidden id="file" type="file" accept="application/json,.json"></div>
<p id="count" role="status"></p><p id="message" role="status" class="note">Exporta las decisiones antes de cerrar para conservar una copia.</p></header><main id="cards"></main>
<dialog id="zoom"><button class="close">Cerrar</button><img alt="Ilustración ampliada"></dialog>
<script id="review-data" type="application/json">__REVIEW_DATA__</script><script>
const data=JSON.parse(document.querySelector('#review-data').textContent),rows=data.rows;
const key='sokinternet-illustration-review:'+data.catalog_sha256;
const initial=()=>Object.fromEntries(rows.map(r=>[r.word,{status:r.approved_previous?'aprobada_previa':'pendiente',comment:'',image_sha256:r.image_sha256}]));
let decisions=initial();try{const stored=JSON.parse(localStorage.getItem(key)||'null');if(stored)apply(stored,false)}catch(e){}
const container=document.querySelector('#cards'),search=document.querySelector('#search'),scope=document.querySelector('#scope'),state=document.querySelector('#state'),message=document.querySelector('#message');let compareWords=null;
function el(tag,text,cls){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n}
function apply(file,notify){let applied=0;const incoming=file.decisions||file;for(const row of rows){const d=incoming[row.word];if(!d||d.image_sha256!==row.image_sha256)continue;const valid=['pendiente','aprobar','repetir','texto','aprobada_previa'].includes(d.status);if(!valid)continue;decisions[row.word]={status:row.approved_previous?'aprobada_previa':(d.status==='aprobada_previa'?'pendiente':d.status),comment:typeof d.comment==='string'?d.comment.slice(0,20000):'',image_sha256:row.image_sha256};applied++}if(notify)message.textContent=applied+' decisiones importadas para las imágenes coincidentes.'}
function save(){try{localStorage.setItem(key,JSON.stringify({decisions}))}catch(e){message.textContent='Este navegador no permite guardado local. Exporta las decisiones para conservarlas.'}}
function render(){container.replaceChildren();for(const r of rows){const card=el('article');card.dataset.word=r.word;const img=el('img');img.src=r.image;img.alt=r.word+' · '+r.meaning;img.loading='lazy';img.addEventListener('click',()=>{document.querySelector('#zoom img').src=r.image;document.querySelector('#zoom').showModal()});card.append(img);
const title=el('h2',r.word),meaning=el('span',r.meaning);title.append(meaning);card.append(title,el('span',r.approved_previous?'Aprobada previamente':'Prioridad '+r.priority,'badge '+(r.approved_previous?'approved':r.priority==='alta'?'alta':'')));
if(r.reasons.length){const list=el('ul');for(const reason of r.reasons)list.append(el('li',reason));card.append(list)}card.append(el('p',r.editorial_note));
if(r.translation_change)card.append(el('p','Traducción original: '+r.source_meanings.join(' / '),'note'));
if(r.confusable_with.length){card.append(el('p','Comparar con: '+r.confusable_with.join(', '),'note'));const compare=el('button','Ver palabras próximas juntas');compare.addEventListener('click',()=>{compareWords=[r.word,...r.confusable_with];scope.value='all';state.value='';search.value=compareWords.join(', ');filter();window.scrollTo({top:0,behavior:'smooth'})});card.append(compare)}
const context=el('details');context.append(el('summary','Contexto de sesiones'));for(const c of r.contexts)context.append(el('p',c.session_id+' · '+c.sentence_en+' / '+c.sentence_es));card.append(context);
const label=el('label','Decisión'),select=el('select');for(const [value,text] of [['pendiente','Pendiente'],['aprobar','Aprobar'],['repetir','Repetir imagen'],['texto','Usar apoyo textual'],['aprobada_previa','Aprobada previamente']]){if(value==='aprobada_previa'&&!r.approved_previous)continue;const option=el('option',text);option.value=value;select.append(option)}select.value=decisions[r.word].status;select.disabled=r.approved_previous;select.setAttribute('aria-label','Decisión para '+r.word);select.addEventListener('change',()=>{decisions[r.word].status=select.value;save();filter()});label.append(select);card.append(label);
const comment=el('label','Comentario'),area=el('textarea');area.value=decisions[r.word].comment;area.placeholder='Qué cambiar o qué duda resolver';area.setAttribute('aria-label','Comentario para '+r.word);area.addEventListener('input',()=>{decisions[r.word].comment=area.value;save()});comment.append(area);card.append(comment);container.append(card)}filter()}
function filter(){let n=0;const q=search.value.trim().toLocaleLowerCase('es');for(const card of container.children){const r=rows.find(r=>r.word===card.dataset.word);const text=[r.word,r.meaning,...r.contexts.map(c=>c.session_id)].join(' ').toLocaleLowerCase('es');const group=scope.value==='all'||scope.value==='doubtful'&&r.doubtful||scope.value==='high'&&r.priority==='alta'||scope.value==='new'&&!r.approved_previous||scope.value==='approved'&&r.approved_previous;const visible=group&&(compareWords?compareWords.includes(r.word):(!q||text.includes(q)))&&(!state.value||decisions[r.word].status===state.value);card.hidden=!visible;if(visible)n++}const completed=rows.filter(r=>!r.approved_previous&&decisions[r.word].status!=='pendiente').length;document.querySelector('#count').textContent=n+' visibles · '+completed+'/147 nuevas con decisión · '+rows.filter(r=>r.priority==='alta').length+' de prioridad alta'}
search.addEventListener('input',()=>{compareWords=null;filter()});for(const control of [scope,state])control.addEventListener('input',filter);
document.querySelector('#size').addEventListener('click',event=>{const small=document.body.classList.toggle('card-size');event.target.setAttribute('aria-pressed',String(small));event.target.textContent=small?'Ver imágenes grandes':'Ver a tamaño de tarjeta'});
document.querySelector('#export').addEventListener('click',()=>{const file={schema_version:1,catalog_sha256:data.catalog_sha256,exported_at:new Date().toISOString(),decisions};const a=el('a');const url=URL.createObjectURL(new Blob([JSON.stringify(file,null,2)],{type:'application/json'}));a.href=url;a.download='decisiones-ilustraciones.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);message.textContent='Decisiones exportadas. Devuelve el archivo JSON junto con tus comentarios.'});
document.querySelector('#import').addEventListener('click',()=>document.querySelector('#file').click());document.querySelector('#file').addEventListener('change',async event=>{try{const file=JSON.parse(await event.target.files[0].text());if(!file.decisions)throw Error('No contiene decisiones');if(file.catalog_sha256!==data.catalog_sha256)throw Error('El archivo corresponde a otra versión del catálogo');apply(file,true);save();render()}catch(e){message.textContent='No se pudo importar: '+e.message}event.target.value=''});
document.querySelector('#zoom .close').addEventListener('click',()=>document.querySelector('#zoom').close());render();
</script></html>'''


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--run', default='full-01')
    parser.add_argument('--partial', action='store_true', help='Contact sheets only, for currently finished images')
    args = parser.parse_args()
    if Path(args.run).name != args.run or args.run in ('.', '..'):
        parser.error('Invalid run folder name')
    run = ROOT / 'outputs' / args.run
    catalog, rows, missing = collect(run, args.partial)
    pages = sheets(run, rows)
    print(json.dumps({'complete': len(rows), 'remaining': len(missing), 'contact_sheets': pages}, ensure_ascii=False))
    if args.partial:
        return
    target, archive = package(run, rows)
    generated = [r for r in rows if not r['approved_previous']]
    summary = {
        'catalog_sha256': sha(ROOT / 'catalog.json'),
        'generated': len(generated), 'approved_preserved': sum(r['approved_previous'] for r in rows),
        'total': len(rows), 'doubtful': sum(r['doubtful'] for r in rows),
        'priority': dict(Counter(r['priority'] for r in rows)),
        'generation_seconds_median': statistics.median(r['elapsed_seconds'] for r in generated),
        'generation_seconds_total': round(sum(r['elapsed_seconds'] for r in generated), 2),
        'max_peak_mlx_memory_gb': max(r['peak_mlx_memory_gb'] or 0 for r in generated),
        'review_folder': str(target.relative_to(ROOT)), 'review_zip': str(archive.relative_to(ROOT)),
        'images': {r['word']: r['image_sha256'] for r in rows},
    }
    write_json(run / 'completion-summary.json', summary)
    print(json.dumps({k: v for k, v in summary.items() if k != 'images'}, ensure_ascii=False, indent=2))


if __name__ == '__main__':
    main()
