import {createRoot} from 'react-dom/client'
import {mix} from './mix'
import {apps} from './content'
import {Screen} from './parts'
import thumbs from 'thumbs'
import './mix.css'
const ko:Record<string,string>={가:'사진',나:'비교',다:'검색',라:'날짜·시간',사:'예약 상태',아:'통계',커:'알림',러:'장바구니',거:'추천',퍼:'달력',허:'내역',머:'옵션'}
createRoot(document.getElementById('root')!).render(<main><h1>화면 섞기 시험</h1><p className="lead">평가에서 뽑힌 홈 두 개씩을 섞었어요. 짝은 앱 종류와 기능을 보고 규칙이 골랐고, 색과 모서리는 중심 화면을 따라요. 큰 화면은 눌러 볼 수 있어요.</p>
 {Object.entries(apps).map(([k,c]:any)=><section className="app" key={k}><h2>{c.ask}</h2><p>필요한 기능: {c.need}</p><div className="three">{mix(c).map((p,i)=><article key={i} data-shot={k+i}><Screen pair={p} c={c}/><div className="from"><h3>시안 {i+1}</h3>{[['중심',p.main],['함께',p.side]].map(([t,h]:any)=><figure key={t}><img src={(thumbs as any)[h.screen]} alt=""/><figcaption><b>{t}</b>{h.name}</figcaption></figure>)}<small>{p.met.map(f=>ko[f]).join(', ')}</small></div></article>)}</div></section>)}</main>)
