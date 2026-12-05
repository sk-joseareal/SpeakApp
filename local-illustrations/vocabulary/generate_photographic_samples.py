"""Local text-to-image photographic pilot, independent from the app art style."""
import argparse
from datetime import datetime, timezone
import hashlib
import json
import os
from pathlib import Path
import subprocess
import time

ROOT=Path(__file__).resolve().parent
LOCAL=ROOT.parent
OUT=ROOT/'outputs/photo-01'
SUBJECTS={
145:('cutout','A wedge of real pale yellow Swiss cheese with irregular round holes and a thin slice beside it. Natural edible cheese texture, slightly matte surface, no plate.'),
9:('cutout','One real mature English oak tree, Quercus robur, a broad irregular green leafy crown and thick brown bark trunk, entire tree and trunk base visible, no separate floating leaves, no landscape.'),
80:('cutout','One real adult African elephant standing naturally in three quarter side view, large ears, long trunk pointing down, four correctly connected legs, gray wrinkled skin, entire animal visible.'),
40:('scene','Extreme close-up photograph of one real human eye and the surrounding natural skin, brown iris, white opaque sclera, natural eyelashes, anatomically normal eyelids. The image is a realistic detail study, not a disembodied eyeball.'),
491:('cutout','One real double bed with a light oak frame, white cotton duvet, two white pillows and a light beige upholstered headboard. Entire bed including all visible legs and bedding edges, no room or other furniture.'),
307:('scene','A real adult female doctor in a white coat with a stethoscope, standing in a simple bright medical consultation room, waist-up portrait, relaxed arms and hands visible, looking naturally toward the camera. Realistic skin and hair. No patient, no procedure.'),
663:('scene','Interior photograph of a real public library, shelves of books along both sides of a central aisle, a small reading table at the back, quiet natural daylight, believable architectural perspective, no people. Book spines have no legible titles.'),
134:('cutout','One real city bicycle with a dark green diamond frame, two full circular wheels with fine metal spokes, black tires, black saddle, handlebars, pedals and chain. Precise side view, the entire bicycle visible. No rider, no basket, no accessories.'),
590:('scene','A real adult woman seen from the front, waist-up, coughing discreetly into a plain white tissue held in her right hand over her mouth, the elbow bends naturally from the shoulder on the same side, her other arm relaxed and visible. Plain light beige sweater, simple softly blurred neutral indoor background. Natural uncomfortable expression, no smile, no flying droplets.'),
561:('cutout','One real classical acoustic guitar, warm natural wood grain, six strings, twelve frets visible, hollow body with round sound hole, neck, tuning pegs and bridge. Upright slight three quarter view, entire instrument visible, no stand, no person.'),
}
COMMON='Photorealistic professional editorial photograph for an adult language-learning website. True-to-life proportions, natural materials and colors, restrained neutral grading, soft diffused daylight-balanced light, crisp subject detail, physically believable texture. '
AVOID=' No illustration, cartoon, CGI, 3D rendering, toy, plastic appearance, exaggerated features, stylized palette, logos, labels, captions, border or watermark.'
def sha(path):return hashlib.sha256(path.read_bytes()).hexdigest()
def write(path,data):path.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')

def main():
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--ids',nargs='+',type=int);args=parser.parse_args()
    catalog=json.loads((ROOT/'catalog.json').read_text());lock=json.loads((LOCAL/'style-lock.json').read_text())
    entries=[]
    for e in catalog['entries']:
        if e['id'] not in SUBJECTS:continue
        treatment,subject=SUBJECTS[e['id']]
        backdrop=(' Isolated on seamless pure white studio background, soft subtle contact shadow, centered with generous clear margin, all parts contained in the frame. Natural catalog photography, no extra props.' if treatment=='cutout' else ' Square editorial composition, clear subject readable at thumbnail size, simple background and no distracting props.')
        entries.append({**e,'treatment':treatment,'photo_subject':subject,'photo_prompt':COMMON+subject+backdrop+AVOID})
    assert len(entries)==10
    OUT.mkdir(parents=True,exist_ok=True)
    plan=dict(style_id='vocabulary-photographic-pilot-v1',count=10,catalog_sha256=sha(ROOT/'catalog.json'),model_revision=lock['model_revision'],mflux_version=lock['mflux_version'],mlx_version=lock['mlx_version'],model=lock['model'],width=768,height=768,steps=4,quantize=4,seed=42,reference_images=[],network_used=False,entries=entries)
    plan_path=OUT/'plan.json'
    if plan_path.exists():assert json.loads(plan_path.read_text())==plan,'Use another run for changed prompts'
    else:write(plan_path,plan)
    env=os.environ.copy();env.update(HF_HOME=str(LOCAL/'.cache/huggingface'),MPLCONFIGDIR=str(LOCAL/'.cache/matplotlib'),XDG_CACHE_HOME=str(LOCAL/'.cache'),TOKENIZERS_PARALLELISM='false',HF_HUB_DISABLE_XET='1',HF_HUB_OFFLINE='1')
    awake=subprocess.Popen(['/usr/bin/caffeinate','-i','-w',str(os.getpid())])
    try:
        for e in entries:
            if args.ids and e['id'] not in args.ids:continue
            image=OUT/(e['key']+'.png');record=OUT/(e['key']+'.run.json')
            if image.exists():
                previous=json.loads(record.read_text());assert previous['status']=='complete' and previous['prompt']==e['photo_prompt'] and previous['image_sha256']==sha(image);continue
            cmd=[str(LOCAL/'.venv/bin/mflux-generate-flux2'),'--model',str(LOCAL/lock['model_snapshot']),'--base-model',lock['model'],'--quantize','4','--low-ram','--compute-precision','float16','--width','768','--height','768','--steps','4','--seed','42','--prompt',e['photo_prompt'],'--output',str(image),'--make-conf']
            info=dict(key=e['key'],prompt=e['photo_prompt'],command=cmd,status='running',started_at=datetime.now(timezone.utc).isoformat());write(record,info)
            print('Generating photographic',e['name'],flush=True);start=time.monotonic()
            with (OUT/(e['key']+'.log')).open('w') as log:result=subprocess.run(cmd,env=env,stdout=log,stderr=subprocess.STDOUT)
            info.update(status='complete' if result.returncode==0 and image.exists() else 'failed',elapsed_seconds=round(time.monotonic()-start,2),returncode=result.returncode)
            if info['status']=='complete':
                from PIL import Image
                with Image.open(image) as im:im.load();assert im.size==(768,768)
                info['image_sha256']=sha(image)
            write(record,info);assert info['status']=='complete',e['key'];print('Completed',e['name'],info['elapsed_seconds'],'seconds',flush=True)
    finally:awake.terminate()

if __name__=='__main__':main()
