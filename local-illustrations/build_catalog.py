#!/usr/bin/env python3
"""Compile the reviewed vocabulary into a reproducible local generation catalogue."""
from collections import Counter
import hashlib
import html
import json
from pathlib import Path

from generate import STYLE, ROOT, APP

CHARACTER = (
    "For the recurring girl, preserve the reference's long vivid orange hair fading to cyan tips, "
    "large dark navy eyes, friendly rounded face and round royal blue body. "
    "No headphones, pencil or paper unless the requested action specifically needs them."
)
CHANGES = {
    'about': 'sense_clarification', 'can': 'translation_error', 'eat': 'translation_error',
    'explain': 'translation_error', 'going': 'sense_choice', 'over': 'sense_choice',
    'play': 'translation_error_in_context', 'thank': 'grammatical_normalization',
    'the': 'translation_expansion', 'these': 'translation_expansion',
    'they': 'translation_expansion', 'want': 'grammatical_normalization',
}
CONFUSABLE = [
    ['about', 'above', 'over'], ['above', 'under', 'down', 'out'],
    ['afternoon', 'late'], ['come', 'go', 'going', 'walk', 'bring', 'send'],
    ['book', 'paper'], ['eat', 'food', 'dinner'], ['call', 'phone'],
    ['good', 'great', 'best', 'happy'], ['home', 'house'], ['little', 'small'],
    ['hear', 'listen'], ['music', 'song', 'voice', 'noise'],
    ['man', 'men'], ['girl', 'child'], ['brother', 'sister', 'friend'],
    ['manager', 'executive', 'expert'], ['different', 'special', 'unusual', 'crazy'],
    ['here', 'there', 'where'], ['that', 'these', 'they', 'the'],
    ['time', 'watch', 'now', 'today', 'yesterday', 'month', 'year', 'june', 'weekend'],
    ['game', 'play', 'fun', 'toy'], ['have', 'want', 'my'],
    ['black', 'brown', 'red', 'green', 'yellow'], ['two', 'three', 'five', 'six'],
]


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def write_json(path, data):
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + '\n')


def main():
    source = APP / 'www/js/data/training-data.json'
    training = json.loads(source.read_text())
    selection_path = ROOT / 'outputs/review/selection.json'
    selected = json.loads(selection_path.read_text())['sources']
    specs = {}
    for line_number, line in enumerate((ROOT / 'editorial-specs.txt').read_text().splitlines(), 1):
        if not line.strip() or line.startswith('#'):
            continue
        fields = [field.strip() for field in line.split('|')]
        if len(fields) != 6:
            raise ValueError(f'Expected six fields in editorial-specs.txt:{line_number}')
        word, meaning, category, clarity, subject, note = fields
        if word in specs or clarity not in ('high', 'medium', 'low'):
            raise ValueError(f'Duplicate word or invalid clarity: {word}')
        specs[word] = dict(word=word, meaning=meaning, category=category,
                           visual_clarity=clarity, subject=subject, review_note=note)
    contexts = {}
    for session in training['sessions']:
        spelling = session['speak']['spelling']
        for index, word in enumerate(spelling['words']):
            key = word.strip().lower()
            contexts.setdefault(key, []).append({
                'session_id': session['id'], 'spelling_index': index,
                'source_meaning': spelling['words_es'][index],
                'sentence_en': session['speak']['sentence']['sentence'],
                'sentence_es': session['speak']['sentence'].get('sentence_es', ''),
            })
    if set(contexts) != set(specs):
        raise ValueError(f'Spec coverage differs: missing={set(contexts)-set(specs)}, extra={set(specs)-set(contexts)}')
    if not set(selected) <= set(contexts):
        raise ValueError('Approved selection contains unknown words')
    reference = ROOT / 'reference-512.png'
    snapshots = ROOT / '.cache/huggingface/hub/models--black-forest-labs--FLUX.2-klein-4B/snapshots'
    model_copies = [p for p in snapshots.iterdir() if p.is_dir()]
    if len(model_copies) != 1:
        raise ValueError('Expected the one model snapshot used by the approved trials')
    model_snapshot = model_copies[0]
    for required in ('transformer/config.json', 'vae/config.json', 'text_encoder/config.json', 'tokenizer/tokenizer_config.json'):
        if not (model_snapshot / required).is_file():
            raise ValueError(f'Incomplete cached model: {required}')
    entries, approved_hashes = [], {}
    for word, spec in sorted(specs.items()):
        entry = dict(spec)
        entry['contexts'] = contexts[word]
        entry['source_meanings'] = sorted({c['source_meaning'] for c in contexts[word]})
        entry['translation_change'] = CHANGES.get(word)
        if (entry['meaning'] not in entry['source_meanings']) != bool(entry['translation_change']):
            raise ValueError(f'Undocumented meaning change: {word}')
        entry['confusable_with'] = sorted({other for group in CONFUSABLE if word in group for other in group if other != word})
        entry['requires_text_support'] = entry['visual_clarity'] == 'low'
        entry['visual_review_required'] = True
        entry['generation_status'] = 'approved' if word in selected else 'pending'
        entry['approved_image'] = None
        entry['existing_svg'] = f'../www/assets/pictograms/{word}.svg' if (APP / f'www/assets/pictograms/{word}.svg').is_file() else None
        if word in selected:
            image = ROOT / f'outputs/review/{word}.png'
            run = json.loads((ROOT / f'outputs/review/{word}.run.json').read_text())
            if not image.is_file() or run['status'] != 'complete':
                raise ValueError(f'Approved asset incomplete: {word}')
            if run['reference_sha256'] != digest(reference) or not run['prompt'].startswith(STYLE + 'Subject: '):
                raise ValueError(f'Approved reference or style differs: {word}')
            entry['prompt'] = run['prompt']
            entry['subject'] = run['prompt'][len(STYLE + 'Subject: '):]
            entry['approved_image'] = f'outputs/review/{word}.png'
            entry['approved_source_run'] = selected[word]
            approved_hashes[word] = digest(image)
        else:
            if spec['subject'] == '-' or len(spec['subject']) < 40:
                raise ValueError(f'Missing visual description: {word}')
            if 'reference girl' in entry['subject'].lower():
                entry['subject'] += ' ' + CHARACTER
            entry['prompt'] = STYLE + 'Subject: ' + entry['subject']
        entry['qa_checks'] = ['significado visible', 'estilo y paleta', 'encuadre con márgenes', 'lectura a tamaño de tarjeta', 'sin texto accidental']
        if word in ('two', 'three', 'five', 'six', 'year', 'weekend'):
            entry['qa_checks'].append('contar todos los elementos solicitados')
        if entry['confusable_with']:
            entry['qa_checks'].append('comparar con: ' + ', '.join(entry['confusable_with']))
        if entry['requires_text_support']:
            entry['qa_checks'].append('integrar solo con apoyo textual: imagen no inequívoca')
        entries.append(entry)
    pending = [e for e in entries if e['generation_status'] == 'pending']
    if (len(entries), len(selected), len(pending)) != (159, 12, 147):
        raise ValueError('This reviewed catalogue expects 159 words, 12 approved and 147 pending')
    style = {
        'schema_version': 1, 'style_id': 'sessions-rounded-3d-v1',
        'style_prefix': STYLE, 'style_prefix_sha256': hashlib.sha256(STYLE.encode()).hexdigest(),
        'character_guidance': CHARACTER,
        'reference_image': 'reference-512.png', 'reference_sha256': digest(reference),
        'reference_source': '../sentence-images/1.png',
        'reference_source_sha256': digest(APP / 'sentence-images/1.png'),
        'model': 'flux2-klein-4b', 'model_repo': 'black-forest-labs/FLUX.2-klein-4B',
        'model_revision': model_snapshot.name,
        'model_snapshot': str(model_snapshot.relative_to(ROOT)),
        'mflux_version': '0.24.0', 'mlx_version': '0.32.5',
        'quantize': 4, 'compute_precision': 'float16', 'width': 512, 'height': 512,
        'steps': 4, 'seed': 42, 'low_ram': True, 'approved_image_sha256': approved_hashes,
    }
    summary = {
        'total': len(entries), 'approved': len(selected), 'pending': len(pending),
        'meaning_changes': len(CHANGES),
        'requires_text_support': sum(e['requires_text_support'] for e in entries),
        'pending_requires_text_support': sum(e['requires_text_support'] for e in pending),
        'pending_by_clarity': dict(Counter(e['visual_clarity'] for e in pending)),
        'estimated_generation_minutes': round(len(pending) * 25.485 / 60, 1),
    }
    catalog = {'schema_version': 1, 'style_id': style['style_id'],
               'training_source': '../www/js/data/training-data.json',
               'training_source_sha256': digest(source), 'style_lock': 'style-lock.json',
               'summary': summary, 'entries': entries}
    changes = [{k: e[k] for k in ('word', 'source_meanings', 'meaning', 'translation_change', 'review_note', 'contexts')}
               for e in entries if e['translation_change']]
    write_json(ROOT / 'style-lock.json', style)
    write_json(ROOT / 'catalog.json', catalog)
    write_json(ROOT / 'meaning-review.json', {'changes': changes,
               'note': 'Cambios preparados para el catálogo local; no aplicados a training-data.json.',
               'text_support_words': [e['word'] for e in entries if e['requires_text_support']],
               'confusable_groups': CONFUSABLE})
    batches = []
    for clarity in ('high', 'medium', 'low'):
        group = [e['word'] for e in pending if e['visual_clarity'] == clarity]
        for offset in range(0, len(group), 24):
            words = group[offset:offset+24]
            batches.append({'batch_id': f'batch-{len(batches)+1:02}', 'visual_clarity': clarity,
                            'word_count': len(words), 'words': words})
    write_json(ROOT / 'generation-batches.json', {'total_pending': len(pending), 'batches': batches})
    write_review_html(catalog)
    print(json.dumps(summary, ensure_ascii=False, indent=2))


def write_review_html(catalog):
    cards = []
    for e in catalog['entries']:
        word = html.escape(e['word'])
        if e['approved_image']:
            visual = f'<img src="{html.escape(e["approved_image"])}" alt="Muestra aprobada: {word}">'
        elif e['existing_svg']:
            visual = f'<img src="{html.escape(e["existing_svg"])}" alt="SVG anterior: {word}"><small>SVG anterior · ilustración pendiente</small>'
        else:
            visual = '<div class="placeholder">Ilustración pendiente</div>'
        warnings = ''
        if e['translation_change']:
            warnings += '<p class="change">Traducción original: ' + html.escape(' / '.join(e['source_meanings'])) + '</p>'
        if e['requires_text_support']:
            warnings += '<p class="warning">Necesita apoyo textual</p>'
        contexts = ''.join('<li><b>' + html.escape(c['session_id']) + ':</b> ' + html.escape(c['sentence_en']) + '<br>' + html.escape(c['sentence_es']) + '</li>' for c in e['contexts'])
        search = html.escape(' '.join([e['word'], e['meaning'], *e['source_meanings'], *[c['session_id'] for c in e['contexts']]]), quote=True)
        cards.append(f'<article data-search="{search}" data-status="{e["generation_status"]}" data-clarity="{e["visual_clarity"]}" data-change="{int(bool(e["translation_change"]))}">'
                     f'<div class="visual">{visual}</div><h2>{word} <span>{html.escape(e["meaning"])}</span></h2>'
                     f'<p class="meta">{"Aprobada" if e["generation_status"] == "approved" else "Pendiente"} · claridad {e["visual_clarity"]}</p>'
                     f'{warnings}<p>{html.escape(e["review_note"])}</p>'
                     f'<details><summary>Descripción visual</summary><p lang="en">{html.escape(e["subject"])}</p></details>'
                     f'<details><summary>Contexto de sesiones</summary><ul>{contexts}</ul></details></article>')
    summary = catalog['summary']
    document = '''<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Catálogo completo de ilustraciones</title><style>
*{box-sizing:border-box}body{font:16px system-ui;color:#182646;background:#f3f6fc;margin:0;padding:28px;line-height:1.5}
header,main{max-width:1280px;margin:auto}h1{font-size:30px;margin:0}header>p{max-width:900px}.tools{display:flex;flex-wrap:wrap;gap:12px;margin:22px 0}
input,select{font:inherit;padding:10px;border:1px solid #b8c6df;border-radius:9px;max-width:100%}input{min-width:260px}
main{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,290px),1fr));gap:18px}article{background:#fff;border-radius:18px;padding:18px;border:1px solid #e3e9f4}
article[hidden]{display:none}.visual{height:170px;text-align:center}.visual img{height:145px;width:100%;object-fit:contain}small{display:block;font-size:12px;color:#576680}
.placeholder{background:#f3f6fc;border-radius:12px;padding:55px 8px;color:#576680}h2{font-size:21px;margin:14px 0 5px}h2 span{display:block;font-size:16px;font-weight:500}
.meta{font-size:13px;color:#576680}.change{color:#2156b9}.warning{background:#fff0d4;padding:6px;border-radius:7px;color:#744500}
details{font-size:14px;margin-top:12px}summary{cursor:pointer;font-weight:600}li{margin:10px 0}article p{overflow-wrap:anywhere}
</style><header><h1>Catálogo completo de ilustraciones</h1>'''
    document += f'<p><b>{summary["total"]} palabras · {summary["approved"]} imágenes aprobadas · {summary["pending"]} pendientes.</b><br>'
    document += f'{summary["meaning_changes"]} ajustes de traducción preparados; {summary["requires_text_support"]} conceptos con apoyo textual recomendado. '
    document += 'Las escenas abstractas son propuestas visuales: su generación no garantiza que sean respuestas inequívocas sin texto.</p>'
    document += '''<div class="tools"><input id="search" type="search" aria-label="Buscar palabra, significado o sesión" placeholder="Buscar palabra, significado o sesión">
<select id="status" aria-label="Estado"><option value="">Todos los estados</option><option value="pending">147 pendientes</option><option value="approved">12 aprobadas</option></select>
<select id="focus" aria-label="Revisión"><option value="">Toda la revisión</option><option value="changes">Ajustes de traducción</option><option value="low">Necesitan texto</option><option value="high">Claridad alta</option><option value="medium">Claridad media</option></select></div>
<p id="count" role="status"></p></header><main>''' + ''.join(cards) + '''</main><script>
const cards=[...document.querySelectorAll('article')];const search=document.querySelector('#search'),status=document.querySelector('#status'),focus=document.querySelector('#focus');
function filter(){const q=search.value.trim().toLocaleLowerCase('es');let visible=0;for(const card of cards){const d=card.dataset;const match=(!q||d.search.toLocaleLowerCase('es').includes(q))&&(!status.value||status.value===d.status)&&(!focus.value||(focus.value==='changes'?d.change==='1':d.clarity===focus.value));card.hidden=!match;if(match)visible++}document.querySelector('#count').textContent=visible+' palabras visibles'}
for(const control of [search,status,focus])control.addEventListener('input',filter);filter();
</script></html>'''
    (ROOT / 'catalog-review.html').write_text(document)


if __name__ == '__main__':
    main()
