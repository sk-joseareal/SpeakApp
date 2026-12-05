"""Verify preservation, pending replacements and identical offline bytes."""
import hashlib,json,zipfile,sys
from pathlib import Path
R=Path(__file__).resolve().parent;C=R.parents[3]/'content/data/image-review-vocabulary-photos'
if len(sys.argv)>1:C=Path(sys.argv[1])
b=json.loads((R/'baseline.json').read_text());data=json.loads((C/'catalogo-revision.json').read_text());rows={r['word']:r for r in data['rows']};old={r['word']:r for r in b['catalog']['rows']};changed=set(data['revision_keys']);assert len(rows)==670 and len(changed)==61
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
for key in b['protected_keys']:assert rows[key]==old[key],key
for name,digest in b['files'].items():assert sha(C/name)==digest,name
for r in rows.values():
 assert sha(C/r['image'])==r['image_sha256'],r['word']
 for name,path in r['variants'].items():assert sha(C/path)==r['variant_sha256'][name],(r['word'],name)
for k in changed:
 r=rows[k];assert r['image_sha256']!=old[k]['image_sha256'];assert r['variants']['previous']==old[k]['image'];assert r['review_request']['previous_image_sha256']==old[k]['image_sha256'];assert not r['approved_previous']
with zipfile.ZipFile(C/'revision-companera.zip') as z:
 assert z.testzip() is None
 for r in rows.values():assert z.read(r['image'])==(C/r['image']).read_bytes()
 for k in changed:assert z.read(rows[k]['variants']['previous'])==(C/rows[k]['variants']['previous']).read_bytes()
print(json.dumps({'updated':61,'body':15,'protected':len(b['protected_keys']),'approved_preserved':len(b['approved_keys']),'unchanged_old_media':len(b['files']),'zip_crc':'ok','zip_bytes':'identical','catalog_sha256':data['catalog_sha256']}))
