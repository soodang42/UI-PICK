"""Offline comparison experiment, no user data and no image production.

Encode UIClip comparisons in both directions with a frozen image-pair judge.
No generated explanations. Use only the relative evidence for the two choices,
and hidden features for a separate small model trained on human choices.
"""
import os
from pathlib import Path
import sys
import argparse
from hashlib import sha256
import time

HERE=Path(__file__).resolve().parent.parent
os.environ.update(HF_HUB_OFFLINE="1",HF_HUB_DISABLE_TELEMETRY="1",TOKENIZERS_PARALLELISM="false")
for directory in ("vision-deps","torch-deps","judge-deps"):
    path=HERE/".local"/directory
    if path.is_dir():
        sys.path.insert(0,str(path))
from transformers import AutoProcessor,Qwen3_5ForConditionalGeneration
import torch
from training import discern_fit as corpus
from training.discern_fit import np,ds,LOCAL
from training.night_train import awake

MODEL=LOCAL/"judge-v1"
CACHE=LOCAL/"ordered-pairs-v1"
PINS={"model.safetensors":"2d23a44f9c082b24e00f4f4fb5405b77ca4b4d45b71bf40c9f86de782b171b7c",
      "tokenizer.json":"87a7830d63fcf43bf241c3c5242e96e62dd3fdc29224ca26fed8ea333db72de4",
      "config.json":"1d340e341b3287a38148c7e9cd27ec483639815f4aee69814d2680ee432cddb3",
      "chat_template.jinja":"273d8e0e683b885071fb17e08d71e5f2a5ddfb5309756181681de4f5a1822d80",
      "README.md":"130aa4d90700a19ef300a1ff189355d56f03e54cc02e57ea2c3c450e89b2b82d"}
REVISION="193d23a72ec6ec50dd2b7bc7a54c8c4e9c4d3331"
LEVELS=(4,8,12,16,20,23,24)


def check():
    for name,expected in PINS.items():
        digest=sha256()
        with (MODEL/name).open("rb") as handle:
            for row in iter(lambda:handle.read(4*1024*1024),b""):
                digest.update(row)
        if digest.hexdigest()!=expected:
            raise ValueError(f"Unexpected model version for {name}")


def load():
    check()
    torch.set_num_threads(3)
    if not torch.cuda.is_available() or not torch.cuda.is_bf16_supported():
        raise RuntimeError("Needs a suitable device for this version of the experiment")
    processor=AutoProcessor.from_pretrained(MODEL,use_fast=True,trust_remote_code=False,local_files_only=True)
    net=Qwen3_5ForConditionalGeneration.from_pretrained(MODEL,local_files_only=True,
                      use_safetensors=True,dtype=torch.bfloat16,attn_implementation="sdpa")
    net.eval().requires_grad_(False).to("cuda")
    # Reuse only the stated comparison prompt in the pinned model card as
    # literal text. No source code is loaded from the model repository.
    question=(MODEL/"README.md").read_text(encoding="utf8").split('prompt = """',1)[1].split('"""',1)[0]
    parts=[{"type":"text","text":question}]
    for choice in "AB":
        parts.extend([{"type":"text","text":f"\n\nImage {choice}:"},{"type":"image"}])
    parts.append({"type":"text","text":"\n\nWhich is better? Answer A or B:"})
    query=processor.apply_chat_template([{"role":"user","content":parts}],tokenize=False,add_generation_prompt=True)
    ids=[processor.tokenizer.encode(k,add_special_tokens=False) for k in "AB"]
    if not all(len(a)==1 for a in ids) or ids[0]==ids[1]:
        raise ValueError("Unrecognized output alphabet")
    print("comparison model loaded",net.config.model_type,flush=True)
    return processor,net,query,[q[0] for q in ids]


@torch.inference_mode()
def encode(bundle,left,right):
    processor,net,query,ids=bundle
    # Two presentations have the same token count. No masking asymmetry
    # across orderings, even when the images have very different heights.
    prepared=processor(text=[query,query],images=[left,right,right,left],
                       padding=True,return_tensors="pt").to("cuda")
    if prepared.input_ids.shape[1]>850 or not prepared.attention_mask.all():
        raise ValueError("Unexpected token count")
    out=net(**prepared,output_hidden_states=True,use_cache=False,logits_to_keep=1)
    logits=out.logits[:,-1].float()
    score=logits[:,ids]
    mass=logits.softmax(-1)[:,ids].sum(-1)
    hidden=torch.stack([out.hidden_states[i][:,-1,:] for i in LEVELS],1)
    # Float32 subtraction before centering avoids loss of small differences.
    result=hidden.float().cpu().numpy()
    if not np.isfinite(result).all() or not torch.isfinite(logits).all():
        raise ValueError("Non-finite output")
    return result,score.cpu().numpy(),mass.cpu().numpy()


def path_for(split,edge):
    a,b=edge
    return CACHE/split/f"{a}-{b}.npz"


def extract(bundle,split,cap):
    if split=="test" and not (CACHE/"sealed.json").exists():
        raise ValueError("Select and freeze the new experiment first")
    info=corpus.corpus()
    index=info[0]
    pairs=corpus.pairset(*info[:4],split)
    paths=np.unique(np.stack([pairs["a"],pairs["b"]],axis=1),axis=0)
    selected=paths[:cap]
    pending=[edge for edge in selected if not path_for(split,edge).exists()]
    if not pending:
        print("Already cached",split,len(selected))
        return
    start=time.monotonic()
    needed=set(np.array(pending).ravel())
    images={}
    for key,_,pic in ds.source_images(split):
        if index[key] in needed:
            if max(pic.size)>1200:
                # Keep memory bounded. The processor then applies its own
                # area limit, interpolation and channel normalization.
                pic.thumbnail((1200,1200),ds.Image.Resampling.LANCZOS)
            images[index[key]]=pic
    (CACHE/split).mkdir(exist_ok=True,parents=True)
    print(split,"pending",len(pending),"images",len(images),flush=True)
    for j,edge in enumerate(pending):
        if (LOCAL/"STOP").exists() or (CACHE/"STOP").exists():
            raise SystemExit("Stopped")
        f=path_for(split,edge)
        a,b=edge
        hidden,scores,mass=encode(bundle,images[a],images[b])
        tmp=f.with_suffix(".part")
        with tmp.open("wb") as h:
            np.savez_compressed(h,revision=REVISION,split=split,signature=info[4],
                                edge=edge,hidden=hidden,logits=scores,mass=mass)
        tmp.replace(f)
        if not j or (j+1)%50==0 or j+1==len(pending):
            print(split,j+1,"choice mass",mass.round(4),"elapsed",round(time.monotonic()-start,1),
                  "peak MiB",torch.cuda.max_memory_allocated()//1024**2,flush=True)


if __name__=="__main__":
    p=argparse.ArgumentParser()
    p.add_argument("--split",choices=("train","validation","test","develop"),default="train")
    p.add_argument("--cap",type=int,default=1000)
    a=p.parse_args()
    with awake(True):
        bundle=load()
        for split in (("train","validation") if a.split=="develop" else [a.split]):
            extract(bundle,split,a.cap)
