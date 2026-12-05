import json,hashlib
from pathlib import Path
import cv2,numpy as np
from PIL import Image
R=Path(__file__).resolve().parent;C=R.parents[3]/'content/data/image-review-vocabulary-samples';O=R/'outputs/prepared';O.mkdir(exist_ok=True,parents=True);rows={r['word']:r for r in json.loads((R/'baseline.json').read_text())['catalog']['rows']}
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
for key in ['vocab-0685','vocab-0717']:
 row=rows[key];files={};proof={}
 for v,path in {'main':row['image'],'cutout':row['variants']['cutout'],'original':row['variants']['original']}.items():
  im=Image.open(C/path);a=np.array(im);before=a.copy();rgb=a[:,:,:3];hls=cv2.cvtColor(rgb,cv2.COLOR_RGB2HLS);h,l,s=cv2.split(hls);selected=(h>=120)&(h<=165)&(s>30);new=hls.copy();new[:,:,0][selected]=2 if key.endswith('0717') else 5
  # Keep the existing shading; only change the purple material's hue and chroma.
  new[:,:,2][selected]=np.minimum(s[selected],195 if key.endswith('0717') else 150)
  converted=cv2.cvtColor(new,cv2.COLOR_HLS2RGB);rgb[selected]=converted[selected];assert np.array_equal(a[~selected],before[~selected]);assert im.mode!='RGBA' or np.array_equal(a[:,:,3],before[:,:,3]);dst=O/(key+'-'+v+'.webp');Image.fromarray(a).save(dst,'WEBP',lossless=True,method=6,exact=True);assert np.array_equal(a,np.array(Image.open(dst).convert(im.mode)));files[dst.name]=sha(dst);proof[v]={'selected_pixels':int(selected.sum()),'unselected_pixels_identical':True,'alpha_identical':True}
 qa={'key':key,'status':'complete','method':'localized-purple-to-natural-red-color-correction','files':files,'source_sha256':sha(C/row['variants']['original']),'flags':[],'details':{'change':'Purple skin becomes reddish brown; interior, seeds, shading and alpha retained' if key.endswith('0685') else 'Purple top becomes reddish; white root, green leaves, shading and alpha retained','invariants':proof}};(O/(key+'.prepared.json')).write_text(json.dumps(qa,indent=2));print('PREPARED',key)
