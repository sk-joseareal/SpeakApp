#!/usr/bin/env python3
"""Install reviewed Learn vocabulary illustrations without changing vocabulary text."""
import argparse
import hashlib
import json
from pathlib import Path
import shutil

APP = Path(__file__).resolve().parents[1]

def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

def write_json(path, value):
    temporary = path.with_suffix(path.suffix + '.tmp')
    temporary.write_text(json.dumps(value, ensure_ascii=False, indent=2) + '\n')
    temporary.replace(path)

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--source', type=Path, default=APP.parent / 'content/data/image-review-vocabulary-samples')
    parser.add_argument('--decisions', type=Path, required=True, help='Current dashboard decision export (all collections).')
    parser.add_argument('--check', action='store_true', help='Validate sources and report the plan without writing.')
    args = parser.parse_args()
    source = args.source.resolve()
    catalog = json.loads((source / 'catalogo-revision.json').read_text())
    export = json.loads(args.decisions.read_text())
    collection = next(c for c in export['collections'] if c['folder'] == 'image-review-vocabulary-samples')
    if collection['catalog_sha256'] != catalog['catalog_sha256']:
        raise ValueError('Decisions belong to a different vocabulary catalog')
    rows = {r['word']: r for r in catalog['rows']}
    decisions = {d['word']: d for d in collection['decisions']}
    if len(rows) != len(catalog['rows']) or len(decisions) != len(collection['decisions']):
        raise ValueError('Duplicate vocabulary IDs or decisions')
    vocabulary_path = APP / 'www/data/tools/vocabs.json'
    manifest_path = APP / 'www/data/vocabulary-images.json'
    data = json.loads(vocabulary_path.read_text())
    previous = json.loads(manifest_path.read_text())['images'] if manifest_path.exists() else {}
    words = {f"vocab-{w['id']:04d}": w for g in data['vocabs'] for t in g['vocabularies'] for w in t['words']}
    if not set(rows).issubset(words):
        raise ValueError('The reviewed catalog contains unknown app vocabulary IDs')
    planned, pending, images = [], [], {}
    for key, row in rows.items():
        if key != f"vocab-{int(key.removeprefix('vocab-')):04d}":
            raise ValueError(f'Unexpected asset key: {key}')
        decision = decisions.get(key)
        if not decision or decision['status'] != 'aprobar':
            pending.append(key)
            # Keep any previously installed approved asset until its replacement is approved.
            if key in previous:
                images[key] = previous[key]
            continue
        if decision['image_sha256'] != row['image_sha256']:
            raise ValueError(f'Approval is for another image: {key}')
        image = (source / row['image']).resolve()
        if not image.is_relative_to(source) or not image.is_file() or sha(image) != row['image_sha256']:
            raise ValueError(f'Missing or changed reviewed image: {key}')
        if image.read_bytes()[:4] != b'RIFF' or image.read_bytes()[8:12] != b'WEBP':
            raise ValueError(f'Expected a WebP image: {key}')
        relative = f"assets/vocabulary/{key}-{row['image_sha256'][:12]}.webp"
        destination = APP / 'www' / relative
        if destination.exists() and sha(destination) != row['image_sha256']:
            raise ValueError(f'Refusing to overwrite an existing version: {relative}')
        word = words[key]
        original = previous[key]['previous_image_url'] if key in previous else word.get('image_url')
        if str(original or '').startswith('assets/vocabulary/'):
            raise ValueError(f'Missing original image provenance: {key}')
        images[key] = {'id': word['id'], 'image': relative, 'sha256': row['image_sha256'],
                       'previous_image_url': original, 'source_catalog_sha256': catalog['catalog_sha256']}
        planned.append((image, destination))
        word['image_url'] = relative
    summary = {'approved_installed': len(planned), 'pending_kept': sorted(pending),
               'other_words_unchanged': len(words) - len(rows),
               'total_image_bytes': sum(p.stat().st_size for p, _ in planned)}
    if not args.check:
        (APP / 'www/assets/vocabulary').mkdir(parents=True, exist_ok=True)
        for image, destination in planned:
            if not destination.exists():
                shutil.copy2(image, destination)
        write_json(manifest_path, {'schema_version': 1, 'source_catalog_sha256': catalog['catalog_sha256'],
                                  'summary': summary, 'images': dict(sorted(images.items()))})
        # Publish references last: every newly referenced file already exists.
        write_json(vocabulary_path, data)
    print(json.dumps({**summary, 'check_only': args.check}, ensure_ascii=False))

if __name__ == '__main__':
    main()
