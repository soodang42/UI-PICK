"""Split synthesis across CPU workers. Audit the entire corpus, in order, in memory."""
from concurrent.futures import ProcessPoolExecutor
from hashlib import sha256
from io import BytesIO
import json
import os
from pathlib import Path

from server import atelier_online as a
from training import atelier_data as data
from training.atelier_daily import frequencies
from training.atelier_values import features
from training.check_atelier import audit

COLUMNS=tuple(a.VALUES)
INDEX={k:{v:i for i,v in enumerate(a.VALUES[k])} for k in COLUMNS}


def packed(values):
    # 255 is reserved for an unseen bin, never silently recode as a known category.
    return bytes(INDEX[k].get(values[k],255) for k in COLUMNS)


def block(pool,briefs,styles,epoch):
    out=BytesIO()
    vectors=bytearray()
    encoded=[]
    occupied=set()
    for row in briefs:
        for item in data.assemble(row,styles,occupied=occupied,epoch=epoch):
            item["pool"]=pool
            out.write((json.dumps(item,sort_keys=True,separators=(",",":"),ensure_ascii=False)+"\n").encode())
            vals=features(item)
            vectors.extend(packed(vals))
            encoded.append(vals)
    return out.getvalue(),frequencies(encoded),bytes(vectors)


def write_cache(path,blob):
    temp=path.with_suffix(".building")
    temp.write_bytes(blob)
    temp.replace(path)


class Fast:
    def __init__(self,workers,folder):
        self.folder=Path(folder)
        self.workers=max(1,min(workers,8,(os.cpu_count() or 2)-1))
        self.pool=ProcessPoolExecutor(max_workers=self.workers)

    def close(self):
        self.pool.shutdown(wait=True,cancel_futures=True)

    def compute(self,groups,epoch,slot):
        from training.night_train import add,exercises
        # Many small blocks prevent one large source dominating the wall time.
        futures=[]
        for pool,(briefs,styles) in enumerate(groups):
            for i in range(0,len(briefs),8):
                futures.append(self.pool.submit(block,pool,briefs[i:i+8],styles,epoch))
        combined=BytesIO()
        vectors=bytearray()
        counts=[[0]*len(row) for row in a.INITIAL]
        for f in futures:
            raw,part,bins=f.result()
            combined.write(raw)
            counts=add(counts,part)
            vectors.extend(bins)
        combined.seek(0)
        report=audit(combined,data.COUNT)
        if not report["ok"] and set(report["issues"])=={"duplicate geometry across corpus"}:
            # The sequential solver handles collisions via the shared occupied set.
            return exercises(groups,epoch)
        n=data.COUNT*sum(len(rows) for rows,_ in groups)
        if not report["ok"] or report["lines"]!=n or len(vectors)!=len(COLUMNS)*n:
            raise ValueError("Parallel audit failed "+str(report["issues"]))
        if slot is not None:
            # A bounded rolling buffer of categorical training features only.
            # No labels from the three final tests or user projects may enter.
            if len(groups)!=8 or n!=7272:
                raise ValueError("Unexpected training partition")
            cache=self.folder/"matrix"
            cache.mkdir(exist_ok=True,parents=True)
            content=bytes(vectors)
            write_cache(cache/f"batch-{slot%16:02}.bin",bytes.fromhex(a.BASE)+sha256(content).digest()+content)
        return counts,report["sha256"],n
