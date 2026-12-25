import {createRoot} from 'react-dom/client'
import {useState} from 'react'
import './trial.css'
import {contents} from './content'
import {layouts,Phone} from './layouts'
import {current,source} from './shots'
function App(){
 const [app,pick]=useState(0),c=contents[app]
 return <main><h1>화면 배치만 가져오기 시험</h1>
  <p>같은 배치 3개에 앱 내용만 바꿔 넣었어요. 문구와 가격은 시험용으로 미리 적어 둔 거예요.</p>
  <div className="apps" role="group" aria-label="앱 선택">{contents.map((x,i)=><button key={x.brand} aria-pressed={i===app} onClick={()=>pick(i)}>{x.request.replace(/ 앱을.*/,'')}</button>)}</div>
  <section className="band"><h2>배치를 가져온 새 시안</h2><div className="three">{layouts.map((l,i)=><figure key={l.name}><Phone key={app} c={c} index={i}/><figcaption><b>{l.name}</b><br/>{l.from}의 배치</figcaption></figure>)}</div></section>
  <section className="band"><h2>지금 엔진이 만든 시안</h2><div className="three">{current[app].map((src,i)=><figure key={i}><img src={src} alt={'지금 시안 '+(i+1)}/></figure>)}</div></section>
  <section className="band"><h2>배치를 가져온 원본</h2><div className="three">{layouts.map((l,i)=><figure key={l.name}><img src={source[i]} alt={l.from}/><figcaption>{l.from}</figcaption></figure>)}</div></section>
 </main>
}
createRoot(document.getElementById('root')!).render(<App/>)
