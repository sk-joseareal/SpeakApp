"""Decode the full photo run and verify source, variants, alpha and preserved samples."""
import argparse
from datetime import datetime,timezone
import hashlib
import json
from pathlib import Path
import time
import numpy as np
from PIL import Image

ROOT=Path(__file__).resolve().parent
RUN=ROOT/'outputs/photo-full-01'
OUT=RUN/'prepared'
def sha(path):return hashlib.sha256(path.read_bytes()).hexdigest()

def main():
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--allow-partial',action='store_true');args=parser.parse_args()
    plan=json.loads((RUN/'plan.json').read_text());baseline=json.loads((RUN/'preserved-samples.json').read_text());count=0
    assert len(plan['entries'])==len({e['key'] for e in plan['entries']})==660
    if not args.allow_partial:
        expected={f"topic-{e['topic_id']:02d}.jpg" for e in plan['entries']}
        announced=False
        while True:
            try:review=json.loads((RUN/'visual-review.json').read_text())
            except (FileNotFoundError,json.JSONDecodeError):review={}
            inspected=review.get('inspected_contact_sheets',{})
            ready=expected<=set(inspected) and not review.get('technical_repairs_required')
            if ready:ready=all(sha(OUT/'contact-sheets'/name)==inspected[name] for name in expected)
            if ready:break
            if not announced:print('Waiting for final contact-sheet observations before publication',flush=True);announced=True
            time.sleep(5)
    for e in plan['entries']:
        key=e['key'];prepared=OUT/(key+'.prepared.json')
        if not prepared.exists() and args.allow_partial:continue
        qa=json.loads(prepared.read_text());record=json.loads((RUN/(key+'.run.json')).read_text());source=RUN/(key+'.png')
        assert qa['status']==record['status']=='complete',key
        assert sha(source)==qa['source_sha256']==record['image_sha256'],key
        assert record.get('original_prompt',record['prompt'])==e['photo_prompt'],key
        original=Image.open(source).convert('RGB');assert original.size==(768,768),key
        assert np.array_equal(np.array(original),np.array(Image.open(OUT/(key+'-original.webp')).convert('RGB'))),key
        for name,digest in qa['files'].items():
            path=OUT/name;assert sha(path)==digest,name
            with Image.open(path) as im:im.load();assert im.size==(768,768),name
        for variant in ['main','cutout']:
            image=Image.open(OUT/(key+'-'+variant+'.webp'))
            if e['treatment']=='cutout':
                assert image.mode=='RGBA',key
                alpha=np.array(image.getchannel('A'));assert alpha.min()==0 and alpha.max()==255,key
                assert (alpha==0).mean()>.02 and (alpha==255).mean()>.001,key
                if variant=='cutout':assert np.array_equal(alpha,np.array(Image.open(OUT/(key+'-alpha.png')))),key
            else:assert image.mode=='RGB',key
            assert qa['metrics'][variant]['mean_rgb_error']<6,key
        count+=1
    if not args.allow_partial:assert count==660
    current=ROOT.parents[2]/'content/data/image-review-vocabulary-photos'
    for name,digest in baseline['files'].items():assert sha(current/name)==digest,name
    result=dict(status='passed' if count==660 else 'partial-passed',originals=count,prepared=count,preserved_samples=10,updated_at=datetime.now(timezone.utc).isoformat())
    (RUN/('partial-validation.json' if args.allow_partial else 'validation.json')).write_text(json.dumps(result,indent=2)+'\n');print(json.dumps(result))

if __name__=='__main__':main()
