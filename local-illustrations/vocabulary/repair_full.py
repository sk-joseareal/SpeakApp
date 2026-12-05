#!/usr/bin/env python3
"""Repair one finished image locally, retaining the full previous revision."""
import argparse
from datetime import datetime, timezone
import json
import os
import shutil

import generate_full as generation
import prepare_full_transparency as transparency


def repair(key, subject, reason):
    plan = generation.prepare()
    assert len(generation.progress(plan)) == 660, 'Wait for the main generation to finish'
    entry = next(e for e in plan['entries'] if e['key'] == key)
    stamp = datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%S%fZ')
    backup = generation.RUN / 'repairs' / key / stamp
    backup.mkdir(parents=True)
    old_record = json.loads((generation.RUN / (key + '.run.json')).read_text())
    for path in generation.RUN.glob(key + '.*'):
        if path.is_file():shutil.copy2(path, backup / path.name)
    for path in transparency.OUT.glob(key + '*'):
        if path.is_file():shutil.copy2(path, backup / path.name)
    original_prompt = entry['prompt']
    prefix = plan['settings']['style_prefix'].replace('vivid royal blue and warm orange accents, ', '')
    prompt = prefix + 'Subject: ' + subject + ' Use the specified natural material colors. Only the described object, completely inside the canvas, with a wide plain white margin on every side. No scene extending beyond the image. No text or face. Preserve all opaque white surfaces. The white background will be removed separately.'
    revised = {**entry, 'subject': subject, 'prompt': prompt}
    generation.write(backup / 'repair.json', dict(key=key, reason=reason, original_prompt=original_prompt, replacement_prompt=prompt))
    environment = os.environ.copy()
    local = generation.LOCAL
    environment.update(HF_HOME=str(local / '.cache/huggingface'), MPLCONFIGDIR=str(local / '.cache/matplotlib'),
        XDG_CACHE_HOME=str(local / '.cache'), TOKENIZERS_PARALLELISM='false', HF_HUB_DISABLE_XET='1', HF_HUB_OFFLINE='1')
    # MFLUX appends _1 instead of replacing existing output paths.
    # The original is safely archived above; remove only its working copy.
    (generation.RUN / (key + '.png')).unlink()
    generation.cli(revised, plan, environment)
    record_path = generation.RUN / (key + '.run.json')
    record = json.loads(record_path.read_text())
    record.update(original_prompt=original_prompt, repair_reason=reason, replaced_image_sha256=old_record['image_sha256'],
        previous_revision=str(backup.relative_to(generation.RUN)))
    generation.write(record_path, record)
    for path in transparency.OUT.glob(key + '*'):
        if path.is_file():path.unlink()
    assert transparency.process(revised)
    transparency.summary(plan['entries'])
    transparency.sheets(plan['entries'])
    print(json.dumps(dict(key=key, previous_revision=str(backup), source_sha256=record['image_sha256'])))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('key')
    parser.add_argument('--subject', required=True)
    parser.add_argument('--reason', required=True)
    args = parser.parse_args()
    repair(args.key, args.subject, args.reason)
