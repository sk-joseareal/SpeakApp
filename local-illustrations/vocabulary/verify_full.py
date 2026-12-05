#!/usr/bin/env python3
"""Verify the complete local batch and byte preservation of the ten samples."""
import argparse
import hashlib
import json
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent
RUN = ROOT / 'outputs/full-02'


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def verify(partial=False):
    plan = json.loads((RUN / 'generation-plan.json').read_text())
    baseline = json.loads((RUN / 'preserved-samples.json').read_text())
    samples = ROOT.parents[2] / 'content/data/image-review-vocabulary-samples'
    for name, digest in baseline['files'].items():
        assert sha(samples / name) == digest, ('Preserved sample changed', name)
    assert len(plan['entries']) == 660
    keys = [entry['key'] for entry in plan['entries']]
    assert len(set(keys)) == 660
    assert not set(keys).intersection(row['word'] for row in baseline['catalog']['rows'])
    complete = 0
    missing = []
    for entry in plan['entries']:
        key = entry['key']
        record_path = RUN / 'transparent' / (key + '.cutout.json')
        if not record_path.exists():
            missing.append(key)
            continue
        record = json.loads(record_path.read_text())
        assert record['status'] == 'complete', (key, record)
        generated = json.loads((RUN / (key + '.run.json')).read_text())
        assert generated['status'] == 'complete', key
        digest = sha(RUN / (key + '.png'))
        assert digest == generated['image_sha256'] == record['source_sha256'], key
        assert generated.get('original_prompt', generated['prompt']) == entry['prompt'], key
        for name, expected in record['files'].items():
            assert sha(RUN / 'transparent' / name) == expected, name
        assert sha(RUN / 'transparent' / (key + '-mask.png')) == record['mask_sha256'], key
        for suffix in ['transparent', 'soft-shadow']:
            path = RUN / 'transparent' / (key + '-' + suffix)
            with Image.open(path.with_suffix('.png')) as png, Image.open(path.with_suffix('.webp')) as webp:
                assert png.mode == webp.mode == 'RGBA', key
                assert png.size == webp.size == (512, 512), key
                a, b = np.array(png), np.array(webp)
                assert np.array_equal(a[:, :, 3], b[:, :, 3]), key
                visible = a[:, :, 3] > 0
                assert np.array_equal(a[visible], b[visible]), key
                assert visible.any() and (~visible).any(), key
                assert (a[:, :, 3] == 255).any(), key
                assert a[0, 0, 3] == a[-1, -1, 3] == 0, key
        with Image.open(RUN / (key + '.png')) as source, Image.open(RUN / 'transparent' / (key + '-original.webp')) as original:
            assert np.array_equal(np.array(source.convert('RGB')), np.array(original.convert('RGB'))), key
        complete += 1
    assert partial or not missing, ('Incomplete batch', len(missing))
    report = dict(complete=complete, remaining=len(missing), preserved_samples=10, verified_pixels=True)
    print(json.dumps(report))
    return report


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--partial', action='store_true')
    verify(parser.parse_args().partial)
