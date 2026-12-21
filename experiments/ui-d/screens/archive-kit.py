"""Only the approved visual dataset, index and explanatory material."""
from pathlib import Path
import hashlib
import json
import os
from zipfile import ZipFile, ZIP_DEFLATED, ZIP_STORED
base = Path(__file__).resolve().parent
source = base / 'learning-kit'
summary = json.loads((source/'summary.json').read_text(encoding='utf8'))
screens = (source/'screens.jsonl').read_text(encoding='utf8').splitlines()
assert summary['frames'] == len(screens)
assert summary['navigationRoutes']==summary['homes']
routes = [json.loads(x) for x in (source/'navigation.jsonl').read_text(encoding='utf8').splitlines()]
assert len(routes)==len({r['design'] for r in routes})==summary['homes']
assert all(r['steps'] and 3<=len(r['tabs'])<=5 for r in routes)
assert summary['navigationSteps']==sum(len(r['steps']) for r in routes)
files = ['index.html', 'index-data.js', 'summary.json', 'apps.json', 'scenes.json', 'screens.jsonl', 'transitions.jsonl', 'navigation.jsonl', 'tested-routes.jsonl', 'scenario-actions.jsonl', 'projection.json', 'README.md']
wanted = {}
for line in screens:
    row = json.loads(line)
    relative = row['image']
    assert relative == 'screens/'+row['id']+'.webp'
    assert (source/relative).resolve().parent == (source/'screens').resolve()
    assert row['items'] and row['title'] and row['humanRating'] is None
    assert row['id'] not in wanted
    if row['family']=='navigation':
        assert row['split']=='shared' and any(b.get('actionable') for b in row['items']),row['id']
    wanted[row['id']] = row
for line in (source/'transitions.jsonl').read_text(encoding='utf8').splitlines():
    edge = json.loads(line)
    assert wanted[edge['from']]['design'] == wanted[edge['to']]['design']
def archive(name,names,root,check=None):
    final = base / (name+'.zip')
    tmp = final.with_suffix('.zip.tmp')
    with ZipFile(tmp, 'w') as z:
        for n in names:
            assert (root/n).resolve().is_relative_to(root.resolve())
            if check and n.endswith('.webp'):
                digest=hashlib.sha256((root/n).read_bytes()).hexdigest()
                assert check[Path(n).stem]['sha256']==digest
            z.write(root/n,n,ZIP_STORED if n.endswith(('.webp','.png')) else ZIP_DEFLATED)
    with ZipFile(tmp) as z:
        assert z.testzip() is None
        assert len(z.namelist()) == len(names)
    os.replace(tmp,final)
    print(name, len(names),final.stat().st_size)
archive('UI-PICK-screen-data',files+[r['image'] for r in wanted.values()],source,wanted)
archive('UI-PICK-apps', ['preview.html','HANDOFF.md','UX-REFERENCES.md','shots/nav-comparison.png','shots/nav-native.png','nav-report.json','shots/all-login.png','progress.json','manifest.json','story-report.json','checks.json','member-checks.json','login-checks.json'],base)
gpt=base/'GPT전달용'
names=sorted(f.name for f in gpt.iterdir() if f.suffix in ('.png','.md'))
if len([n for n in names if n.endswith('.png')])==(summary['apps']+2)//3:
    archive('UI-PICK-GPT-'+str(summary['homes']),names,gpt)
