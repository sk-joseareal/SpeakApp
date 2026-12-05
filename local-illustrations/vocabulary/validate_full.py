"""Decode and verify all production files against their recorded provenance."""
import hashlib
import json
from pathlib import Path
import numpy as np
from PIL import Image

ROOT=Path(__file__).resolve().parent
RUN=ROOT/'outputs/full-02'
OUT=RUN/'transparent'
def sha(path):return hashlib.sha256(path.read_bytes()).hexdigest()

def main():
    plan=json.loads((RUN/'generation-plan.json').read_text())
    baseline=json.loads((RUN/'preserved-samples.json').read_text())
    assert len(plan['entries'])==660
    for entry in plan['entries']:
        key=entry['key'];source=RUN/(key+'.png')
        record=json.loads((RUN/(key+'.run.json')).read_text())
        qa=json.loads((OUT/(key+'.cutout.json')).read_text())
        assert record['status']==qa['status']=='complete',key
        assert sha(source)==record['image_sha256']==qa['source_sha256'],key
        assert record.get('original_prompt',record['prompt'])==entry['prompt'],key
        original=Image.open(source).convert('RGB');assert original.size==(512,512),key
        for name,digest in qa['files'].items():assert sha(OUT/name)==digest,name
        assert np.array_equal(np.array(original),np.array(Image.open(OUT/(key+'-original.webp')).convert('RGB'))),key
        for variant in ['transparent','soft-shadow']:
            png=Image.open(OUT/(key+'-'+variant+'.png'));webp=Image.open(OUT/(key+'-'+variant+'.webp'))
            assert png.mode==webp.mode=='RGBA' and png.size==webp.size==(512,512),key
            a,b=np.array(png),np.array(webp);assert np.array_equal(a[:,:,3],b[:,:,3]),key
            visible=a[:,:,3]>0;assert np.array_equal(a[:,:,:3][visible],b[:,:,:3][visible]),key
            alpha=a[:,:,3];assert alpha.min()==0 and alpha.max()==255,key
            assert (alpha==0).mean()>.02 and (alpha==255).mean()>.001,key
    current=ROOT.parents[2]/'content/data/image-review-vocabulary-samples'
    for name,digest in baseline['files'].items():assert sha(current/name)==digest,name
    result=dict(originals=660,transparent_pairs=660,preserved_samples=10,status='passed')
    (RUN/'validation.json').write_text(json.dumps(result,indent=2)+'\n')
    print(json.dumps(result))

if __name__=='__main__':main()
