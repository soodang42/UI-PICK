"""Create a local archive from a conservative allowlist. No credentials or runtime data."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import json
base=Path(__file__).resolve().parent
count=len(json.loads((base/'progress.json').read_text(encoding='utf8'))['passedIds'])
out=base/'deliveries'/f'UI-PICK-parts-{count}.zip'
out.parent.mkdir(exist_ok=True)
pending=out.with_suffix('.tmp')
with ZipFile(pending,'w',compression=ZIP_DEFLATED) as z:
    for p in sorted(base.rglob('*')):
        if p.is_file() and p.suffix in {'.ts','.tsx','.css','.md','.mjs','.json','.png','.html','.py'} and not set(p.relative_to(base).parts)&{'node_modules','deliveries','__pycache__'}:
            z.write(p, 'parts/'+p.relative_to(base).as_posix())
with ZipFile(pending) as z:
    assert z.testzip() is None
    print(count,len(z.namelist()),out.name)
pending.replace(out)
