"""Wait for the local batch, validate, back up and publish the authorized collection."""
from datetime import datetime,timezone
import json
import os
from pathlib import Path
import subprocess
import time
import urllib.request
import urllib.error

ROOT=Path(__file__).resolve().parent
LOCAL=ROOT.parent
RUN=ROOT/'outputs/photo-full-01'
CONTENT=ROOT.parents[2]/'content'
PYTHON=LOCAL/'.venv/bin/python'
BASE='7657dcc5dafd6150e7addfc159fda2437b800f24'
SSH=['ssh','-o','BatchMode=yes','-o','StrictHostKeyChecking=yes','-o','ConnectTimeout=10','adm.00.ext']
STATE=RUN/'publication.json'
def now():return datetime.now(timezone.utc).isoformat()
def state(status,**kwargs):
    value=dict(status=status,updated_at=now(),**kwargs);temp=STATE.with_suffix('.tmp');temp.write_text(json.dumps(value,ensure_ascii=False,indent=2)+'\n');temp.replace(STATE);print(json.dumps(value),flush=True)
def run(command,cwd=None):
    result=subprocess.run([str(x) for x in command],cwd=cwd,text=True,stdout=subprocess.PIPE,stderr=subprocess.STDOUT)
    with (RUN/'publication.log').open('a') as log:log.write('\n'+now()+' '+str(command[0])+'\n'+result.stdout+'\n')
    if result.returncode:raise RuntimeError('Command failed: '+str(command[0])+'; see publication.log')
    return result.stdout.strip()
def remote(code):return run([*SSH,"python3 - <<'PY'\n"+code+"\nPY"])

def main():
    awake=subprocess.Popen(['/usr/bin/caffeinate','-i','-w',str(os.getpid())])
    try:
        state('waiting-for-generation')
        while True:
            path=RUN/'prepared/progress.json'
            if path.exists():
                progress=json.loads(path.read_text())
                if progress['failed']:raise RuntimeError('Prepared images require repair: '+str(progress['failed']))
                if progress['complete']==660:break
            time.sleep(20)
        state('validating')
        run([PYTHON,ROOT/'validate_full_photographic.py'])
        assert run(['git','rev-parse','HEAD'],CONTENT)==BASE,'Local base changed; reconcile before publishing'
        run([PYTHON,CONTENT/'scripts/prepare-full-photographic-review.py'])
        run(['node','--test','test/image_review.test.js'],CONTENT)
        data=json.loads((CONTENT/'data/image-review-vocabulary-photos/catalogo-revision.json').read_text());assert len(data['rows'])==670
        state('backing-up-production',catalog_sha256=data['catalog_sha256'])
        output=remote("""import json,hashlib,sqlite3,subprocess,shutil
from pathlib import Path
from datetime import datetime,timezone
root=Path('/opt/content')
assert subprocess.check_output(['git','rev-parse','HEAD'],cwd=root,text=True).strip()=='"""+BASE+"""'
subprocess.run(['git','diff','--quiet'],cwd=root,check=True);subprocess.run(['git','diff','--cached','--quiet'],cwd=root,check=True)
photos=root/'data/image-review-vocabulary-photos'
assert json.loads((photos/'catalogo-revision.json').read_text())['catalog_sha256']=='4f4a796c0477e47665d63b61b4df6d2a0ca827d8b924af6ba2702bae3f3005a1'
dest=root/'backups'/('photographic-full-'+datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%SZ'));dest.mkdir(parents=True)
source=sqlite3.connect('file:/opt/content/data/content.db?mode=ro',uri=True);target=sqlite3.connect(dest/'content.db');source.backup(target);target.close();source.close()
shutil.copytree(photos,dest/'photos')
files={}
for name in ['image-review','image-review-vocabulary-samples']:
 for p in (root/'data'/name).rglob('*'):
  if p.is_file():files[str(p.relative_to(root))]=hashlib.sha256(p.read_bytes()).hexdigest()
(dest/'existing-files.json').write_text(json.dumps(files,indent=2))
print(json.dumps(dict(backup=str(dest))))""")
        backup=json.loads(output)['backup']
        allowed=['README.md','DASHBOARD_ONBOARDING.md','server.js','scripts/prepare-photographic-vocabulary-review.py','scripts/prepare-full-photographic-review.py']
        changed=run(['git','diff','--name-only'],CONTENT).splitlines()
        assert all(p in allowed or p.startswith('data/image-review-vocabulary-photos/') for p in changed),'Unexpected tracked changes; do not commit them'
        assert not run(['git','diff','--cached','--name-only'],CONTENT),'An unrelated staged change exists'
        state('publishing',backup=backup,catalog_sha256=data['catalog_sha256'])
        run(['git','add',*allowed,'data/image-review-vocabulary-photos'],CONTENT);run(['git','diff','--cached','--check'],CONTENT)
        run(['git','commit','--quiet','-m','Add 660 photographic vocabulary images while preserving samples'],CONTENT)
        commit=run(['git','rev-parse','HEAD'],CONTENT);run(['git','push','origin','main'],CONTENT)
        deploy="set -e\ncd /opt/content\ntest \"$(git rev-parse HEAD)\" = "+BASE+"\ngit diff --quiet\ngit diff --cached --quiet\ngit pull --ff-only --quiet\ntest \"$(git rev-parse HEAD)\" = "+commit+"\nexport PATH=/home/ubuntu/.nvm/versions/node/v22.14.0/bin:$PATH\nnode --test test/image_review.test.js\npm2 restart content >/dev/null\nnode scripts/carry-image-review-decisions.js data/content.db "+backup+"/photos/catalogo-revision.json data/image-review-vocabulary-photos/catalogo-revision.json"
        result=run([*SSH,deploy]);assert '"changed":[]' in result,'Existing sample variants changed unexpectedly'
        audit=remote("""import json,hashlib,sqlite3
from pathlib import Path
root=Path('/opt/content');backup=Path('"""+backup+"""');photos=root/'data/image-review-vocabulary-photos'
files=json.loads((backup/'existing-files.json').read_text())
for name,digest in files.items():assert hashlib.sha256((root/name).read_bytes()).hexdigest()==digest,name
old=json.loads((backup/'photos/catalogo-revision.json').read_text());data=json.loads((photos/'catalogo-revision.json').read_text());assert data['catalog_sha256']=='"""+data['catalog_sha256']+"""'
rows={r['word']:r for r in data['rows']};assert len(rows)==len(data['rows'])==670
for r in old['rows']:
 assert rows[r['word']]==r
 for name in [r['image'],*r['variants'].values()]:assert (photos/name).read_bytes()==(backup/'photos'/name).read_bytes()
for r in data['rows']:
 for variant,name in {'main':r['image'],**r['variants']}.items():assert hashlib.sha256((photos/name).read_bytes()).hexdigest()==r['variant_sha256'][variant],name
old_db=sqlite3.connect('file:'+str(backup/'content.db')+'?mode=ro',uri=True);db=sqlite3.connect('file:/opt/content/data/content.db?mode=ro',uri=True);old_db.row_factory=db.row_factory=sqlite3.Row
count=0
for r in old_db.execute('SELECT * FROM image_review_decisions'):
 n=db.execute('SELECT * FROM image_review_decisions WHERE catalog_sha256=? AND word=?',(r['catalog_sha256'],r['word'])).fetchone();assert n and n['revision']>=r['revision']
 if n['revision']==r['revision']:assert dict(n)==dict(r)
 count+=1
print(json.dumps(dict(total=670,new=660,preserved_samples=10,verified_media=2010,preserved_previous_files=len(files),preserved_decisions=count)))""")
        for path,expected in [('/?tab=image-review&collection=vocabulary-photos',200),('/dashboard/image-review.html?collection=vocabulary-photos',200),('/content/admin/image-review/collections/vocabulary-photos/catalog',401),('/content/admin/image-review/collections/vocabulary-photos/web-preview',401)]:
            for attempt in range(10):
                try:
                    with urllib.request.urlopen('https://admin.curso-ingles.com'+path,timeout=20) as response:status=response.status
                except urllib.error.HTTPError as error:status=error.code
                if status==expected:break
                time.sleep(1)
            assert status==expected,(path,status)
        state('complete',commit=commit,backup=backup,catalog_sha256=data['catalog_sha256'],url='https://admin.curso-ingles.com/?tab=image-review&collection=vocabulary-photos',audit=json.loads(audit))
    except Exception as error:
        state('failed',error=str(error));raise
    finally:awake.terminate()

if __name__=='__main__':main()
