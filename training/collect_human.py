"""Package unmodified UI PICK screenshots in a self-contained offline rating form.

The UI PICK model, prompts, app UI and screenshots are never edited here.
Only locally generated QA samples from the pre-registered request list qualify.
"""
import argparse
from base64 import b64encode
from hashlib import sha256
from html import escape
import json
from pathlib import Path
from training.human_gate import reference,read

ROOT=Path(__file__).resolve().parents[1]


def collect(protocol,folder):
    batch=protocol['batch']
    cases=[]
    media=[]
    for index,prompt in enumerate(protocol['prompts'],1):
        key=f'{index:02}'
        directory=folder/f'look-rating{key}'
        response=read(directory/'result.json')
        received=read(directory/'received.json')
        if (response['idea']!=prompt or not response['variants'] or
            not received or received[0]['v']!=response['variants'][0]):
            raise ValueError('Request or first candidate mismatch '+key)
        # Keep the original byte stream. One vote per design, even when the
        # second raw capture shows the bottom of the scrollable screen.
        raw=(directory/'home-1.png').read_bytes()
        end=directory/'end-1.png'
        frames=[raw]+([end.read_bytes()] if end.exists() else [])
        if not all(frame.startswith(b'\x89PNG\r\n\x1a\n') for frame in frames):
            raise ValueError('Expected original PNG capture')
        record=dict(id=key,sha256=sha256(raw).hexdigest(),prompt=prompt,model=response['model'])
        if len(frames)>1:
            record['end_sha256']=sha256(frames[1]).hexdigest()
        cases.append(record)
        media.append(frames)
    manifest=dict(batch=batch,commit=protocol['commit'],cases=cases)
    reference(manifest)
    return manifest,media


def package(manifest,media):
    items=[]
    for case,frames in zip(manifest['cases'],media,strict=True):
        key=case['id']
        def img(i):
            data=b64encode(frames[i]).decode('ascii')
            alt='홈 첫 화면' if i==0 else '같은 화면의 아래쪽'
            return f'<img width="306" alt="{alt}" src="data:image/png;base64,{data}">'
        more=('<details><summary>스크롤한 아래쪽도 보기</summary>'+img(1)+'</details>') if len(frames)>1 else ''
        items.append(f'''<fieldset data-id="{key}" data-hash="{case['sha256']}">
<legend>시안 {key} / 10</legend><p>{escape(case['prompt'])}</p>
{img(0)}{more}
<p><strong>이 앱의 홈으로 실제로 쓸 만한가요?</strong></p>
<label><input type="radio" name="q{key}" value="yes" required> 그대로 또는 조금만 고쳐서 쓸 수 있어요</label>
<label><input type="radio" name="q{key}" value="no" required> 다시 설계해야 해요</label>
<label>가장 큰 이유 한 가지 (선택)<br><textarea rows="2" placeholder="개인정보는 쓰지 마세요"></textarea></label>
</fieldset>''')
    return '''<!doctype html><html lang="ko"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; form-action 'none'; base-uri 'none'">
<title>UI PICK · 홈 시안 평가</title>
<style>body{font:16px/1.55 system-ui,sans-serif;max-width:34rem;margin:auto;padding:1rem}h1{font-size:1.4rem}fieldset{margin:1.5rem 0;min-width:0}img{display:block;margin:auto;max-width:100%;height:auto}textarea{width:98%}label,button,summary{display:block;padding:.45rem 0;cursor:pointer}button{font:inherit;padding:.5rem 1rem}output{display:block;padding:1rem 0}footer{position:sticky;bottom:0;background:Canvas;padding:.8rem 0}</style>
<body><h1>UI PICK · 홈 시안 평가</h1>
<p>요청한 앱에 어울리는지, 무엇을 누를지 알 수 있는지, 실제로 쓰고 싶은 디자인인지 보고 골라 주세요. 사진은 실제 첫 시안의 캡처라 버튼을 누를 수 없어요.</p>
<p>평가 내용은 이 기기에만 남아요. 10개를 모두 고른 뒤 결과 파일을 저장하면 돼요. 제출할 때는 저장한 JSON 파일만 공유해 주세요.</p>
<form autocomplete="off" data-batch="'''+escape(manifest['batch'],quote=True)+'">'+''.join(items)+'''
<footer><small id="progress" aria-live="polite"></small>
<button type="submit">평가 결과 저장</button></footer></form>
<output id="result" aria-live="polite"></output>
<script>
const form=document.querySelector("form"), rows=[...form.querySelectorAll("fieldset")];
const result=document.querySelector("#result"), progress=document.querySelector("#progress");
const key="uipick-rating-"+form.dataset.batch;
let saved;
try {saved=JSON.parse(localStorage.getItem(key))} catch{}
const reviewer=saved?.reviewer || Array.from(crypto.getRandomValues(new Uint8Array(12)),n=>n.toString(16).padStart(2,'0')).join('');
for (const row of rows) {
 const answer=saved?.ratings?.find(a=>a.id===row.dataset.id && a.sha256===row.dataset.hash);
 if(answer && typeof answer.usable==='boolean'){
  row.querySelector(answer.usable?'input[value=yes]':'input[value=no]').checked=true;
  row.querySelector("textarea").value=answer.reason;
 }
}
function current(){
 const ratings=[];
 for(const row of rows){
  const radio=row.querySelector("input:checked");
  if(radio) ratings.push({id:row.dataset.id,sha256:row.dataset.hash,usable:radio.value==="yes",reason:row.querySelector("textarea").value.trim()});
 }
 return {batch:form.dataset.batch,reviewer,ratings};
}
function update(){
 const data=current();
 progress.textContent=data.ratings.length+" / 10개 평가";
 result.textContent="";
 try{localStorage.setItem(key,JSON.stringify(data))}catch{}
}
form.addEventListener("input",update);
form.addEventListener("submit",event=>{
 event.preventDefault();
 const data=current();
 if(data.ratings.length!==10) return;
 const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:"application/json"}));
 const a=document.createElement("a");
 a.href=url; a.download="UI-PICK-"+reviewer.slice(0,8)+".json"; a.click();
 setTimeout(()=>URL.revokeObjectURL(url),2000);
 const n=data.ratings.filter(r=>r.usable).length;
 result.textContent="내가 쓸 만하다고 평가한 시안은 10개 중 "+n+"개예요. 내 평가 기준으로 "+(n>=8?"목표를 달성했어요.":"아직 목표에 도달하지 못했어요.");
 result.scrollIntoView({block:"center"});
});
update();
</script></body></html>'''


if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('folder',type=Path)
    p.add_argument('out',type=Path)
    p.add_argument('--protocol',type=Path,default=ROOT/'training'/'human_round_01.json')
    opt=p.parse_args()
    manifest,media=collect(read(opt.protocol),opt.folder)
    html=package(manifest,media)
    opt.out.mkdir(exist_ok=True,parents=True)
    (opt.out/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
    (opt.out/'UI-PICK-Review.html').write_text(html,encoding='utf8')
