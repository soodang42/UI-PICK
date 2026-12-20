"""Prepare independent, unscored evaluation sheets without reading any labels."""
import csv
from pathlib import Path

root = Path(__file__).resolve().parents[1] / 'data'
out = root / 'day7'
out.mkdir(exist_ok=True)
seen = set()
for name, parts, count in [('practice', ['train','compare'],45), ('final', ['final'],15)]:
    rows = []
    for part in parts:
        with (root / 'day3' / (part+'.csv')).open(encoding='utf-8-sig') as f:
            reader = csv.reader(f)
            header = next(reader)[:10]
            rows.extend(row[:10] for row in reader)
    ids = {row[0] for row in rows}
    assert len(ids)==count and len(rows)==count*5 and not ids & seen
    assert all(len({r[8] for r in rows if r[0]==i and r[8]})==5 for i in ids)
    seen.update(ids)
    with (out / (name+'-blank.csv')).open('w', encoding='utf-8-sig',newline='') as f:
        writer = csv.writer(f, quoting=csv.QUOTE_ALL, lineterminator='\n')
        writer.writerow(header+['점수','근거'])
        writer.writerows(row+['',''] for row in rows)
