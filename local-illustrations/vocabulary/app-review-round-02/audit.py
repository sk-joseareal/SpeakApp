import json,hashlib,zipfile
from pathlib import Path
R=Path(__file__).resolve().parent;ROOT=R.parents[3];C=ROOT/'content/data/image-review-vocabulary-samples';b=json.loads((R/'baseline.json').read_text());p=json.loads((R/'plan.json').read_text());d=json.loads((C/'catalogo-revision.json').read_text());old={r['word']:r for r in b['catalog']['rows']};rows={r['word']:r for r in d['rows']};sha=lambda f:hashlib.sha256(f.read_bytes()).hexdigest()
assert len(rows)==670 and len(d['revision_keys'])==p['count']
for name,h in b['files'].items():assert sha(C/name)==h,name
for k in p['protected_keys']:assert rows[k]==old[k],k
for r in rows.values():
 assert sha(C/r['image'])==r['image_sha256'],r['word']
 for name,file in r['variants'].items():assert sha(C/file)==r['variant_sha256'][name],(r['word'],name)
for k in d['revision_keys']:
 assert rows[k]['image_sha256']!=old[k]['image_sha256'];assert rows[k]['variants']['previous']==old[k]['image'];assert k not in p['approved_keys']
with zipfile.ZipFile(C/'revision-companera.zip') as z:
 assert z.testzip() is None
 for r in rows.values():assert z.read(r['image'])==(C/r['image']).read_bytes()
 for k in d['revision_keys']:assert z.read(rows[k]['variants']['previous'])==(C/rows[k]['variants']['previous']).read_bytes()
print(json.dumps({'updated':p['count'],'color_only':d['summary']['color_only'],'protected':len(p['protected_keys']),'approved_preserved':len(p['approved_keys']),'old_media_unchanged':len(b['files']),'zip_crc':'ok','zip_bytes':'identical','catalog_sha256':d['catalog_sha256']}))
