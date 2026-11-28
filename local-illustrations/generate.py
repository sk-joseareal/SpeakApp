#!/usr/bin/env python3
"""Local, sequential MFLUX generation; never writes app assets."""
import argparse
from datetime import datetime, timezone
import hashlib
import html
import importlib.metadata
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import time

ROOT = Path(__file__).resolve().parent
APP = ROOT.parent
STYLE = (
    "Create a new standalone vocabulary illustration for a language-learning app. "
    "Use the reference image only as an art-style guide: polished rounded 3D cartoon, "
    "soft toy-like volume, smooth gradients, vivid royal blue and warm orange accents, "
    "soft studio light, gentle contact shadow, friendly expressive faces when relevant. "
    "Replace the reference scene completely with the requested subject. "
    "One clear centered composition on plain white, with generous margins, all parts visible. "
    "Readable as a small app card. No words, letters, labels, logos, borders or watermark. "
)


def audit():
    data = json.loads((APP / 'www/js/data/training-data.json').read_text())
    words = {}
    for session in data['sessions']:
        spelling = session.get('speak', {}).get('spelling', {})
        meanings = spelling.get('words_es', [])
        for i, word in enumerate(spelling.get('words', [])):
            key = word.strip().lower()
            entry = words.setdefault(key, {'word': key, 'meanings': [], 'sessions': [],
                                         'has_svg': (APP / 'www/assets/pictograms' / f'{key}.svg').is_file()})
            meaning = meanings[i] if i < len(meanings) else ''
            if meaning not in entry['meanings']:
                entry['meanings'].append(meaning)
            entry['sessions'].append(session['id'])
    result = {'unique_words': len(words), 'with_svg': sum(w['has_svg'] for w in words.values()),
              'missing_svg': sum(not w['has_svg'] for w in words.values()),
              'words': sorted(words.values(), key=lambda w: w['word'])}
    (ROOT / 'catalog-audit.json').write_text(json.dumps(result, ensure_ascii=False, indent=2) + '\n')
    print(f"Catalog: {result['unique_words']} words; {result['with_svg']} SVG; {result['missing_svg']} missing", flush=True)
    return words


def gallery(out, samples):
    cards = []
    thumbnails = []
    for sample in samples:
        word = sample['word']
        image = out / f'{word}.png'
        if not image.exists() and sample.get('approved_image'):
            image = ROOT / sample['approved_image']
        if not image.exists():
            continue
        from PIL import Image
        with Image.open(image) as im:
            webp = out / f'{word}.webp'
            if not webp.exists() or webp.stat().st_mtime < image.stat().st_mtime:
                im.save(webp, 'WEBP', quality=90, method=6)
            thumbnails.append((word, im.convert('RGB').resize((240, 240), Image.Resampling.LANCZOS)))
        old_path = APP / 'www/assets/pictograms' / f'{word}.svg'
        old = os.path.relpath(old_path, out)
        old_markup = f'<img src="{old}" alt="Actual">' if old_path.exists() else '<p>Sin pictograma anterior</p>'
        run_file = out / f'{word}.run.json'
        if not run_file.exists() and sample.get('approved_image'):
            run_file = (ROOT / sample['approved_image']).with_suffix('.run.json')
        saved_run = json.loads(run_file.read_text()) if run_file.exists() else {}
        saved_prompt = saved_run.get('prompt', sample['subject'])
        note = ''
        if sample.get('source_meanings') and sample['meaning'] not in sample['source_meanings']:
            note = '<p><strong>Revisar traducción antes de integrar:</strong> la app indica ' + html.escape(', '.join(sample['source_meanings'])) + '.</p>'
        cards.append(f'<article><h2>{html.escape(word)} · {html.escape(sample["meaning"])}</h2>'
                     f'<div class="pair"><div>{old_markup}<p>Actual</p></div>'
                     f'<div><img src="{word}.webp" alt="Prueba local"><p>MFLUX · prueba local</p></div></div>'
                     f'{note}<details><summary>Instrucciones utilizadas</summary><p>{html.escape(saved_prompt)}</p></details></article>')
    ref = os.path.relpath(APP / 'sentence-images/1.png', out)
    (out / 'index.html').write_text('''<!doctype html><html lang="es"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>Prueba local de ilustraciones</title>
<style>body{font:16px system-ui;background:#f3f6fc;color:#182646;margin:32px auto;padding:0 20px;max-width:1100px}
h1{font-size:28px}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:20px}
article{background:white;border-radius:20px;padding:20px}h2{font-size:18px}.pair{display:flex;gap:12px}.pair>div{width:50%;text-align:center}
img{width:100%;aspect-ratio:1;object-fit:contain}p{line-height:1.5}.ref{width:160px}details{font-size:13px}</style>
<h1>Prueba local de ilustraciones</h1><p>FLUX.2 Klein 4B · 4 bits · 512 × 512 · referencia de sesión.
Muestra para revisar estilo y significado antes de integrar.</p>'''
        + f'<img class="ref" src="{ref}" alt="Referencia de estilo"><main>' + ''.join(cards) + '</main></html>')
    if thumbnails:
        from PIL import Image, ImageDraw
        columns = 4
        sheet = Image.new('RGB', (columns * 260, ((len(thumbnails) + columns - 1) // columns) * 280), '#f3f6fc')
        draw = ImageDraw.Draw(sheet)
        for i, (word, thumbnail) in enumerate(thumbnails):
            x, y = (i % columns) * 260 + 10, (i // columns) * 280 + 10
            sheet.paste(thumbnail, (x, y))
            draw.text((x + 8, y + 245), word, fill='#182646', font_size=18)
        sheet.save(out / 'contact-sheet.jpg', quality=94)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--words', nargs='+', help='Subset of samples.json, e.g. pencil happy')
    parser.add_argument('--run', default='trial-01', help='Output folder name; use a new name for variants')
    parser.add_argument('--dry-run', action='store_true')
    parser.add_argument('--gallery-only', action='store_true')
    parser.add_argument('--catalog', type=Path, help='Reviewed full catalogue, e.g. catalog.json')
    parser.add_argument('--pending-only', action='store_true', help='Omit the 12 approved images')
    parser.add_argument('--batch', help='Batch ID from generation-batches.json; requires --catalog')
    parser.add_argument('--plan', type=Path, help='Save selected commands as JSON without running MFLUX')
    args = parser.parse_args()
    if Path(args.run).name != args.run or args.run in ('.', '..'):
        parser.error('--run must be a single folder name')
    full_catalog = None
    if args.pending_only or args.batch:
        if not args.catalog:
            parser.error('--pending-only and --batch require --catalog')
    if args.catalog:
        catalog_path = args.catalog if args.catalog.is_absolute() else ROOT / args.catalog
        full_catalog = json.loads(catalog_path.read_text())
        samples = full_catalog['entries']
        lock = json.loads((ROOT / full_catalog['style_lock']).read_text())
        checks = [(hashlib.sha256(STYLE.encode()).hexdigest(), lock['style_prefix_sha256'], 'Style prefix'),
                  (hashlib.sha256((ROOT / lock['reference_image']).read_bytes()).hexdigest(), lock['reference_sha256'], 'Reference'),
                  (hashlib.sha256((ROOT / full_catalog['training_source']).read_bytes()).hexdigest(), full_catalog['training_source_sha256'], 'Training source'),
                  (Path(lock['model_snapshot']).name, lock['model_revision'], 'Model revision')]
        for actual, expected, label in checks:
            if actual != expected:
                parser.error(f'{label} changed: review the catalogue before generating')
        if not (ROOT / lock['model_snapshot']).is_dir():
            parser.error('The reviewed model snapshot is missing from the local cache')
        for word, expected_hash in lock['approved_image_sha256'].items():
            approved = next(s for s in samples if s['word'] == word)
            if hashlib.sha256((ROOT / approved['approved_image']).read_bytes()).hexdigest() != expected_hash:
                parser.error(f'Approved image changed: {word}')
        if not (args.dry_run or args.plan or args.gallery_only):
            for package in ('mflux', 'mlx'):
                if importlib.metadata.version(package) != lock[f'{package}_version']:
                    parser.error(f'{package} version differs from approved style lock')
    else:
        samples = json.loads((ROOT / 'samples.json').read_text())
    if args.words:
        unknown = set(args.words) - {s['word'] for s in samples}
        if unknown:
            parser.error(f'Unknown words: {sorted(unknown)}')
    catalog = audit()
    for sample in samples:
        if sample['word'] not in catalog:
            parser.error(f'Word missing from training data: {sample["word"]}')
        sample['source_meanings'] = catalog[sample['word']]['meanings']
        if sample['meaning'] not in sample['source_meanings']:
            print(f'REVIEW {sample["word"]}: app={sample["source_meanings"]}; trial={sample["meaning"]}', flush=True)
    out = ROOT / 'outputs' / args.run
    out.mkdir(parents=True, exist_ok=True)
    if args.gallery_only:
        gallery(out, samples)
        return
    chosen = [s for s in samples if not args.words or s['word'] in args.words]
    if args.pending_only or (full_catalog and not args.words):
        chosen = [s for s in chosen if s['generation_status'] == 'pending']
    if args.batch:
        batches = json.loads((ROOT / 'generation-batches.json').read_text())['batches']
        batch = next((b for b in batches if b['batch_id'] == args.batch), None)
        if batch is None:
            parser.error(f'Unknown batch: {args.batch}')
        chosen = [s for s in chosen if s['word'] in batch['words']]
    if full_catalog:
        batches = json.loads((ROOT / 'generation-batches.json').read_text())['batches']
        order = {word: i for i, word in enumerate(w for b in batches for w in b['words'])}
        chosen.sort(key=lambda sample: order.get(sample['word'], len(order)))
    # Keep all downloaded models and caches inside this isolated workspace folder.
    env = os.environ.copy()
    env.update({'HF_HOME': str(ROOT / '.cache/huggingface'),
                'MPLCONFIGDIR': str(ROOT / '.cache/matplotlib'),
                'XDG_CACHE_HOME': str(ROOT / '.cache'), 'TOKENIZERS_PARALLELISM': 'false',
                'HF_HUB_DISABLE_XET': '1'})
    if full_catalog:
        # The complete weights are already cached. Offline mode pins the reviewed revision.
        env['HF_HUB_OFFLINE'] = '1'
    reference = ROOT / 'reference-512.png'
    if not (args.dry_run or args.plan or full_catalog):
        from PIL import Image
        with Image.open(APP / 'sentence-images/1.png') as im:
            im.convert('RGB').resize((512, 512), Image.Resampling.LANCZOS).save(reference)
    plan = []
    for sample_index, sample in enumerate(chosen, 1):
        word = sample['word']
        target = out / f'{word}.png'
        record = out / f'{word}.run.json'
        prompt = sample.get('prompt', STYLE + 'Subject: ' + sample['subject'])
        if full_catalog and prompt != STYLE + 'Subject: ' + sample['subject']:
            parser.error(f'Prompt does not use approved style: {word}')
        if target.exists():
            saved = json.loads(record.read_text()) if record.exists() else {}
            if saved.get('status') != 'complete' or saved.get('prompt') != prompt:
                parser.error(f'Existing image is incomplete or uses another prompt: {word}; choose a new --run')
            print(f'Skip existing {target.name}; choose a new --run for variants', flush=True)
            continue
        settings = lock if full_catalog else dict(model='flux2-klein-4b', quantize=4,
                   compute_precision='float16', width=512, height=512, steps=4, seed=42)
        cmd = [str(ROOT / '.venv/bin/mflux-generate-flux2-edit'),
               '--model', str(ROOT / lock['model_snapshot']) if full_catalog else settings['model'], '--quantize', str(settings['quantize']), '--low-ram',
               '--compute-precision', settings['compute_precision'], '--width', str(settings['width']), '--height', str(settings['height']),
               '--steps', str(settings['steps']), '--seed', str(settings['seed']), '--image-paths', str(reference),
               '--prompt', prompt, '--output', str(target), '--make-conf']
        if full_catalog:
            cmd.extend(['--base-model', settings['model']])
        plan.append({'word': word, 'meaning': sample['meaning'], 'prompt': prompt,
                     'requires_text_support': sample.get('requires_text_support', False),
                     'command': cmd, 'environment': {'HF_HUB_OFFLINE': '1'} if full_catalog else {}})
        if args.dry_run or args.plan:
            continue
        print(f'Generating {word}', flush=True)
        info = {'word': word, 'meaning': sample['meaning'], 'source_meanings': sample['source_meanings'],
                'prompt': prompt, 'command': cmd,
                'mflux_version': importlib.metadata.version('mflux'),
                'mlx_version': importlib.metadata.version('mlx'), 'python_version': sys.version,
                'reference_sha256': hashlib.sha256(reference.read_bytes()).hexdigest(),
                'started_at': datetime.now(timezone.utc).isoformat(), 'status': 'running'}
        record.write_text(json.dumps(info, ensure_ascii=False, indent=2) + '\n')
        start = time.monotonic()
        try:
            with (out / f'{word}.log').open('w') as log:
                result = subprocess.run(cmd, env=env, stdout=log, stderr=subprocess.STDOUT)
        except KeyboardInterrupt:
            info.update(status='interrupted', elapsed_seconds=round(time.monotonic() - start, 2))
            record.write_text(json.dumps(info, ensure_ascii=False, indent=2) + '\n')
            raise SystemExit(130)
        info.update(elapsed_seconds=round(time.monotonic() - start, 2), returncode=result.returncode,
                    status='complete' if result.returncode == 0 and target.exists() else 'failed')
        if full_catalog:
            info['model_revision'] = lock['model_revision']
            info['style_id'] = lock['style_id']
        log_text = (out / f'{word}.log').read_text()
        peak = re.search(r'Peak MLX memory: ([\d.]+) GB', log_text)
        if peak:
            info['peak_mlx_memory_gb'] = float(peak.group(1))
        if info['status'] == 'complete':
            from PIL import Image
            with Image.open(target) as im:
                im.load()
                info['image_size'] = list(im.size)
                if im.size != (512, 512):
                    info['status'] = 'failed'
        record.write_text(json.dumps(info, ensure_ascii=False, indent=2) + '\n')
        if info['status'] == 'failed':
            print((out / f'{word}.log').read_text()[-6000:], file=sys.stderr)
            raise SystemExit(result.returncode or 1)
        if not full_catalog or sample_index % 12 == 0 or sample_index == len(chosen):
            gallery(out, samples)
        print(f'Done {word}: {info["elapsed_seconds"]} s [{sample_index}/{len(chosen)}]', flush=True)
    if args.plan:
        plan_path = args.plan if args.plan.is_absolute() else ROOT / args.plan
        plan_path.write_text(json.dumps({'count': len(plan), 'style_id': full_catalog.get('style_id') if full_catalog else None,
                             'run': args.run, 'entries': plan}, ensure_ascii=False, indent=2) + '\n')
    if args.dry_run or args.plan:
        print(f'Planned {len(plan)} images; no generation started', flush=True)


if __name__ == '__main__':
    main()
