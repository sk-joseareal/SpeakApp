"""Resumable, offline production of the 660 remaining photographic originals."""
import argparse
from datetime import datetime,timezone
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import time

from generate_photographic_samples import COMMON,AVOID
ROOT=Path(__file__).resolve().parent
LOCAL=ROOT.parent
RUN=ROOT/'outputs/photo-full-01'
SAMPLES=LOCAL.parent.parent/'content/data/image-review-vocabulary-photos'
SCENE_TOPICS={3,19,20,22,29,30,31}
HOUSE={420:'Interior of a real attic under a sloping timber roof, exposed rafters, one small window and simple storage boxes.',421:'A real projecting balcony with a metal railing attached to the exterior of an ordinary residential building.',422:'Interior of a real residential basement below ground, high small windows and a short staircase leading up.',423:'A real uncluttered bathroom with a white bathtub, washbasin and mirror, no people.',424:'A real uncluttered bedroom with one made bed, bedside table and wardrobe, no people.',425:'Interior photograph looking upward at a real plain white ceiling, upper walls visible only for orientation.',426:'Interior of a real underground cellar with stone walls, shelves and unbranded bottles.',427:'Close exterior architectural photograph of a real brick chimney rising above a sloping tiled roof.',428:'A real dining room with one wooden dining table and four chairs, no food or people.',429:'A real wooden front door, visibly open in its normal frame, building wall around the frame.',430:'Close-up of one real plain doorbell button mounted on the wall beside a front door frame. The button is the focal point, not the door.',431:'Interior detail photograph of a real terracotta tiled floor, viewed obliquely from above, floor occupying most of the picture, a small wall base for orientation.',432:'A real residential garage with a wide door open and a normal car partly visible inside.',433:'Exterior photograph of a real ordinary detached house, pitched roof, entrance door and windows, natural daylight and realistic scale.',434:'A real living room with a sofa, low coffee table and floor lamp, no people.',435:'Close exterior architectural photograph of the sloping tiled roof of a real house, clearly visible roof tiles.',436:'Interior photograph of a real empty room with a floor, walls, one window and an open doorway.',437:'Interior photograph of a real staircase with distinct horizontal steps and a normal handrail.',438:'A real open terrace with a railing, outdoor chair and potted plant, open sky, no overhead roof.',439:'Close architectural photograph of a real upright brick and plaster wall, small floor strip for orientation.',440:'A real white-framed window with glass panes and two open shutters, set in a normal exterior wall.'}
TOWN={651:'A real tree-lined avenue, a straight paved road with trees along both sides, realistic street perspective.',652:'Exterior of a real neighborhood bakery, bread loaves visible through the shop window, blank shop fascia.',653:'A real stone arch bridge crossing a small river, natural landscape and realistic architecture.',654:'Exterior of a real butcher shop, a clean chilled meat counter visible through the shop window, blank shop fascia.',655:'A real neighborhood cafe with a few outside tables and chairs, cups on tables, blank shop fascia.',656:'Exterior of a real pharmacy, shelves of plain medicine packages visible through the window, simple green pharmacy cross, no readable lettering.',657:'Exterior of a real church with a bell tower, entrance and recognizable religious architecture, no people.',658:'Exterior of a real clothes shop, garments and plain mannequins in the display window, blank shop fascia.',659:'A real dental clinic reception area with a dental chair visible through an open doorway, no people or procedures.',660:'A real fishmonger shop counter with fresh whole fish on clean crushed ice, no readable price labels.',661:'Exterior of a real hospital building, entrance canopy and a small medical cross, no readable signs.',662:'A real ice cream kiosk with a glass display counter containing tubs of ice cream, blank fascia.',664:'A real stone civic monument in a quiet public square, architecture in the background, no readable inscription.',665:'Exterior photograph of a real medium-sized office building with rows of windows, normal city setting.',666:'Exterior of a real police station entrance, a parked police vehicle with no readable words or logos, no people.',667:'Interior of a real post office with a service counter, plain parcels and a mail slot, no readable lettering or logos.'}
INTERNAL={31:'A real clean human long bone specimen, photographed for an educational anatomy collection, dry ivory bone texture, no tissue or blood.',32:'A realistic life-size anatomical teaching model of a human brain, photographed as a physical educational object, natural pink-gray convolutions, no cutaway head or blood.',49:'A realistic life-size anatomical teaching model of a human heart with its main vessels, photographed as a physical educational object, no blood and no love-heart icon.',58:'A realistic physical anatomical teaching model of the isolated human stomach, recognizable curved J shape, no torso, no blood or open body.',60:'Macro studio photograph of one clean extracted human molar tooth, ivory crown and normal roots, dry educational specimen, no blood.'}
CLINICAL={582:'A real adult patient in a neutral consultation room talking with a doctor, a simple lung anatomical teaching model on the desk. A contextual photograph for bronchitis, not a visual diagnosis.',586:'A real adult patient having a calm consultation with a medical professional in a bright ordinary clinic. Contextual image for cancer, no claim of a visible diagnostic sign, no treatment scene.',598:'A real adult seated indoors with a worried expression and one hand resting naturally on the upper chest, another adult nearby offering support. Context for heart attack, no diagnosis implied, no graphic symptoms.',605:'A real adult patient speaking with a doctor at an ordinary clinic desk, plain unlabelled laboratory paperwork visible. Contextual photograph for leukemia, not a visible diagnostic sign.',614:'A real adult discussing rehabilitation with a medical professional in a bright clinic room. Contextual photograph for stroke, no specific facial asymmetry or diagnostic claim.'}
def sha(path):return hashlib.sha256(path.read_bytes()).hexdigest()
def now():return datetime.now(timezone.utc).isoformat()
def write(path,data):
    temporary=path.with_suffix(path.suffix+'.tmp');temporary.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n');temporary.replace(path)

def prepare():
    RUN.mkdir(parents=True,exist_ok=True)
    catalog=json.loads((ROOT/'catalog.json').read_text());pilot=json.loads((ROOT/'outputs/photo-01/plan.json').read_text());lock=json.loads((LOCAL/'style-lock.json').read_text())
    assert pilot['catalog_sha256']==sha(ROOT/'catalog.json')
    assert all(pilot[k]==lock[k] for k in ['model_revision','mflux_version','mlx_version','model'])
    descriptors={int(line.split('|',1)[0]):line.split('|',1)[1] for line in (ROOT/'full-scenes.txt').read_text().splitlines() if line.strip() and not line.startswith('#')}
    selected=[e for e in catalog['entries'] if e['strategy']=='generate' and not e['sample']]
    assert len(selected)==660 and set(descriptors)=={e['id'] for e in selected}
    entries=[]
    for e in selected:
        topic=e['topic_id'];i=e['id'];subject=descriptors[i]
        subject=HOUSE.get(i,TOWN.get(i,INTERNAL.get(i,CLINICAL.get(i,subject))))
        subject=re.sub(r'clean simplified illustration','real clean objects photographed in a studio',subject)
        subject=subject.replace('gently highlighted in warm orange','clearly visible as the focal point').replace('softly highlighted','clearly visible as the focal point').replace('gently highlighted','clearly visible as the focal point')
        treatment='scene' if topic in SCENE_TOPICS and i not in INTERNAL else 'cutout'
        if topic==3 and i not in INTERNAL:
            subject+=' Real adult human anatomy, natural skin texture and correct proportions, educational clinical photograph, modest framing, no drawing, colored overlay or isolated floating body fragments.'
        if topic in {19,20,29,30}:
            subject+=' Real adults with natural skin and hair, naturally connected shoulders, elbows and wrists; use a simple believable pose and normal-scale real equipment. No exaggerated expression.'
        if topic==4:subject+=' Preserve the actual species anatomy, natural fur, feathers or scales, natural colors and markings.'
        if topic in {19,20,30}:subject+=' Use an ordinary real setting appropriate to this activity or occupation, with a quiet unobtrusive background.'
        if topic==29:subject+=' Restrained non-graphic health education photograph, plain neutral real surroundings, no diagram, cross icon, arrows or exaggerated visible symptoms.'
        backdrop=(' Isolated on seamless pure white studio background, soft subtle contact shadow, centered with generous clear margin, all parts contained in the frame. Natural catalog photography, no extra props.' if treatment=='cutout' else ' Square editorial composition, clear subject readable at thumbnail size, simple background and no distracting props. Real full-scale surroundings, never a miniature, cutaway diorama or dollhouse.')
        entries.append({**e,'treatment':treatment,'photo_subject':subject,'photo_prompt':COMMON+subject+backdrop+AVOID})
    plan=dict(schema_version=1,style_id=pilot['style_id'],count=660,catalog_sha256=pilot['catalog_sha256'],pilot_plan_sha256=sha(ROOT/'outputs/photo-01/plan.json'),scenes_sha256=sha(ROOT/'full-scenes.txt'),model_revision=pilot['model_revision'],mflux_version=pilot['mflux_version'],mlx_version=pilot['mlx_version'],model=pilot['model'],width=768,height=768,steps=4,quantize=4,seed=42,reference_images=[],network_used=False,entries=entries)
    path=RUN/'plan.json'
    if path.exists():assert json.loads(path.read_text())==plan,'Frozen plan changed; use another run'
    else:write(path,plan)
    baseline=RUN/'preserved-samples.json'
    if not baseline.exists():
        data=json.loads((SAMPLES/'catalogo-revision.json').read_text());assert len(data['rows'])==10
        files={p for r in data['rows'] for p in [r['image'],*r['variants'].values()]};files.add('referencia-estilo.webp')
        write(baseline,dict(catalog=data,files={p:sha(SAMPLES/p) for p in sorted(files)},saved_at=now()))
    return plan,lock

def valid(e):
    source=RUN/(e['key']+'.png');record=RUN/(e['key']+'.run.json')
    if not source.exists() or not record.exists():return False
    saved=json.loads(record.read_text())
    if saved.get('status')!='complete':return False
    assert saved.get('original_prompt',saved['prompt'])==e['photo_prompt'] and saved['image_sha256']==sha(source),e['key']
    return True

def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--plan-only',action='store_true');p.add_argument('--limit',type=int);args=p.parse_args();plan,lock=prepare()
    if args.plan_only:print(json.dumps(dict(total=660,cutouts=sum(e['treatment']=='cutout' for e in plan['entries']),scenes=sum(e['treatment']=='scene' for e in plan['entries']))));return
    env=os.environ.copy();env.update(HF_HOME=str(LOCAL/'.cache/huggingface'),MPLCONFIGDIR=str(LOCAL/'.cache/matplotlib'),XDG_CACHE_HOME=str(LOCAL/'.cache'),TOKENIZERS_PARALLELISM='false',HF_HUB_DISABLE_XET='1',HF_HUB_OFFLINE='1')
    completed={e['key'] for e in plan['entries'] if valid(e)};pending=[e for e in plan['entries'] if e['key'] not in completed]
    awake=subprocess.Popen(['/usr/bin/caffeinate','-i','-w',str(os.getpid())])
    try:
        for e in pending[:args.limit] if args.limit else pending:
            key=e['key'];source=RUN/(key+'.png');record=RUN/(key+'.run.json')
            if source.exists():
                archive=RUN/'incomplete'/now().replace(':','-');archive.mkdir(parents=True);source.replace(archive/source.name)
            command=[str(LOCAL/'.venv/bin/mflux-generate-flux2'),'--model',str(LOCAL/lock['model_snapshot']),'--base-model',plan['model'],'--quantize','4','--low-ram','--compute-precision','float16','--width','768','--height','768','--steps','4','--seed','42','--prompt',e['photo_prompt'],'--output',str(source),'--make-conf']
            info=dict(key=key,name=e['name'],prompt=e['photo_prompt'],command=command,status='running',started_at=now(),model_revision=plan['model_revision']);write(record,info)
            write(RUN/'progress.json',dict(total=660,complete=len(completed),remaining=660-len(completed),current=key,updated_at=now()))
            start=time.monotonic()
            with (RUN/(key+'.log')).open('w') as log:result=subprocess.run(command,env=env,stdout=log,stderr=subprocess.STDOUT)
            info.update(status='complete' if result.returncode==0 and source.exists() else 'failed',returncode=result.returncode,elapsed_seconds=round(time.monotonic()-start,2),completed_at=now())
            if info['status']=='complete':
                from PIL import Image
                with Image.open(source) as im:im.load();assert im.size==(768,768)
                info['image_sha256']=sha(source);completed.add(key)
            write(record,info);assert info['status']=='complete',key
            write(RUN/'progress.json',dict(total=660,complete=len(completed),remaining=660-len(completed),current=None,recent_seconds_per_image=info['elapsed_seconds'],updated_at=now()))
            print('PHOTO',len(completed),'/660',key,e['name'],info['elapsed_seconds'],'s',flush=True)
    finally:awake.terminate()

if __name__=='__main__':main()
