import type {ReactNode} from 'react'
import {Aperture,ArrowRight,BookHeart,CalendarDays,MapPin,Music2,ShoppingBasket,TrainFront,WalletCards,Waves} from 'lucide-react'
import {BrandSign} from './Opening'
import {Art} from './apps/orbit/sky'
import {Face,items,ProductArt} from './apps/basket/produce'
import beach from './assets/glass4.webp'
import daylight from './assets/glass3.webp'
import blue from './assets/glass2.webp'
import mint from './assets/glass0.webp'
import stained from './assets/glass7.webp'
import coast from './assets/scene3.webp'
import train from './assets/scene1.webp'
import room from './assets/scene0.webp'
import camera from './assets/product1.webp'
import book from './assets/book0.webp'
import orange from './assets/book1.webp'
import windowCat from './assets/book3.webp'
import before from './assets/clay0.webp'
import after from './assets/clay1.webp'
import details from './assets/clay2.webp'
import './authReview.css'

const seq=(n:number)=>Array.from({length:n},(_,i)=>i)
const photo=(src:string,tag='cover')=><img src={src} alt="" draggable={false} className={'authReview-'+tag}/>
const dots=<svg className="authReview-dots" viewBox="0 0 360 240" aria-hidden>{[[163,38],[252,75],[309,126],[81,125],[51,186],[301,186],[93,63]].map(([x,y],i)=>
 <path key={x} transform={'translate('+x+' '+y+') scale('+(i%3===0?1.3:.67)+')'} fill="currentColor" d="M0-9C1-2 3-1 8 0C3 1 1 2 0 9C-1 2-3 1-8 0C-3-1-1-2 0-9"/>)}</svg>

type Props={app:string,v:number,brand:string,children:ReactNode}
export function AuthReview({app,v,brand,children}:Props){
 const mark=<span className="authReview-mark"><BrandSign app={app} v={v}/>{brand}</span>
 const frame=(hero:ReactNode,extra?:ReactNode)=><div className={'authReview authReview-'+app+v}>
    <div className="authReview-scene">{hero}</div>
    <div className="authReview-base">{extra}<div className="authReview-choices">{children}</div></div>
 </div>
 const head=(title:ReactNode)=><div className="authReview-caption">{mark}<h1>{title}</h1></div>
 if(app==='tide'){
  if(v===0)return frame(<>
   {photo(beach)}
   <svg aria-hidden viewBox="0 0 360 72" preserveAspectRatio="none" className="authReview-break">
     <path d="M-2 33 Q113 71 231 31 T370 8V73H-2Z" fill="#ffffff84"/>
     <path d="M-2 43 Q90 82 231 39 T370 16V73H-2Z" fill="currentColor"/>
   </svg>
   <div className="authReview-stamp"><Waves size={14}/> 협재해변</div>
  </>,head(<>나만의 바다를<br/>수집해 볼까요?</>))
  if(v===1)return frame(<>
   {mark}<div className="authReview-hues">
   {[mint,blue,daylight].map((src,i)=><div key={i}><span>{photo(src)}</span><small>{['01　비취','02　파랑','03　호박'][i]}</small></div>)}</div>
   <h1>모아 둔 색을<br/>다시 만나요.</h1>
  </>)
  return frame(<>
    <div className="authReview-sunlit"><i/>{photo(stained)}</div>
    {head('빛을 담는 나의 창')}
  </>)
 }
 if(app==='film'){
  if(v===0)return frame(<>
    <div className="authReview-filmstrip"><img src={train} alt=""/><img src={coast} alt=""/><img src={room} alt=""/></div>
    <div className="authReview-type"><b>grain<span>.</span></b><h1>다음 한 롤을 골라요.</h1></div>
  </>)
  if(v===1)return frame(<>{mark}
    <div className="authReview-case">{photo(camera)}<span><CalendarDays size={26}/></span></div>
    <h1>빌린 카메라와<br/>픽업 일정을 한곳에</h1>
  </>)
  return frame(<>
    {mark}
    <div className="authReview-lens">
      <svg viewBox="0 0 220 220" aria-hidden>{seq(72).map(i=><path d={'M110 4V'+(i%6?10:16)} key={i} transform={'rotate('+i*5+' 110 110)'} stroke={i%6?'#939492':'#F87847'} strokeWidth={i%6?1:2}/>)}</svg>
      <Aperture size={44} strokeWidth={1}/>
    </div>
    <h1>내 카메라 찾기</h1>
  </>)
 }
 if(app==='book'){
  if(v===0)return frame(<>
   {mark}
   <div className="authReview-ilse"><span>{photo(book)}<i/></span><h1>다음 페이지를<br/>함께 열어요.</h1></div>
  </>)
  if(v===1)return frame(<>
    <div className="authReview-headline">동네 서점 소식지 <span>연남동</span></div>
    <div className="authReview-number">{photo(orange)}<b>{brand}</b></div>
    <h1>이웃과 약속한 책이 있나요?</h1>
  </>)
  return frame(<>
    {mark}
    <div className="authReview-mail"><div>{photo(windowCat)}</div><span><BookHeart size={26}/></span></div>
    <h1>내게 온 편지를 열어요.</h1>
  </>)
 }
 if(app==='clay'){
  if(v===0)return frame(<>
   <div className="authReview-enamel">{photo(details)}{mark}</div>
   <h1>흙과 불의 기록을<br/>이어갑니다.</h1>
  </>)
  if(v===1)return frame(<>
   {mark}
   <svg aria-hidden viewBox="0 0 320 174" className="authReview-gauge">
    {seq(79).map(i=><path key={i} d={'M160 8v'+(i%13===0?31:18)} transform={'rotate('+(i*180/78-90)+' 160 160)'} strokeWidth="2.4" stroke={i<=63?'hsl('+(48-i*.51)+' 95% 66%)':'#43464B'}/>)}
    <text x="160" y="135" fontSize="54" fontWeight="740" fill="currentColor" textAnchor="middle" letterSpacing="-2">1,245<tspan fill="#FF985C" dy="-19" fontSize="27"> °C</tspan></text>
   </svg>
   <h1>내 가마 기록 열기</h1>
  </>)
  return frame(<>
    <div className="authReview-slides">
     {[before,after].map((src,i)=><figure key={i}>{photo(src)}<figcaption>{i?'소성 후':'소성 전'}</figcaption></figure>)}
    </div>
    {head('구워낸 색을 모아 두세요.')}
  </>)
 }
 if(app==='orbit'){
  if(v===0)return frame(<>
   <Art/><div className="authReview-planet"><Art id={1} large/></div>
   {head(<>별을 찾아 떠나는<br/>오늘의 여행</>)}
  </>)
  if(v===1)return frame(<>
   <Art rich/>{mark}
   <svg viewBox="0 0 330 160" className="authReview-dipper" aria-hidden>
    <path d="M43 46L98 34L142 52L182 82L267 73L256 126L195 135L182 82" fill="none" stroke="#C7E9FF8A"/>
    {[[43,46],[98,34],[142,52],[182,82],[267,73],[256,126],[195,135]].map(([x,y],i)=><g key={x} transform={'translate('+x+' '+y+')'} fill={i===3?'#FFE4AB':'#C5E7FF'}><circle r={i===3?5:3.6}/><path d="M-18 0L0-1.4L18 0L0 1.4ZM0 18L1.1 0L0-18L-1.1 0Z"/></g>)}
   </svg>
   <h1>내가 찾은 별을 기억해요.</h1>
  </>)
  return frame(<>
   <div className="authReview-journal">{mark}<span>제 01권</span></div>
   <div className="authReview-phases">{seq(5).map(i=><span key={i}><Art id={3}/></span>)}</div>
   <h1>오늘의 밤을 기록하세요.</h1>
  </>)
 }
 if(app==='basket'){
  if(v===0)return frame(<>
   {mark}
   <div className="authReview-bag">
    {[8,1,2].map(i=><ProductArt key={i} product={items[i]}/>)}<span><BrandSign app={app} v={v}/></span>
   </div>
   <h1>우리 집 장보기 목록</h1>
  </>)
  if(v===1)return frame(<>
    <div className="authReview-awning">{seq(11).map(i=><i key={i}/>)}</div>
    <div className="authReview-fruit"><ProductArt product={items[0]}/></div>
    <b className="authReview-market">{brand}</b>
    <h1>다 같이 장바구니를 채워요.</h1>
  </>)
  return frame(<>
   {mark}
   <div className="authReview-wallet">
    <WalletCards size={35}/><div>{[0,1,2].map(i=><Face key={i} who={i}/>)}</div>
    <i/><ShoppingBasket size={24}/>
   </div>
   <h1>장볼 사람, 여기 모여요.</h1>
  </>)
 }
 if(app==='rail'){
  if(v===0)return frame(<>
   <div className="authReview-window">{photo(coast)}</div>
   {head('다음 열차가 기다려요.')}
  </>)
  if(v===1)return frame(<>
   {mark}
   <div className="authReview-ticket">
    <div><TrainFront size={18}/>고속 101<span>07:08</span></div>
    <div>서울<ArrowRight strokeWidth={1.5}/>부산</div><i/>
   </div>
   <h1>내 승차권을 꺼내세요.</h1>
  </>)
  return frame(<>
   {head(<>가고 싶은 곳,<br/>어디든 기차로</>)}
   <svg viewBox="0 0 360 140" className="authReview-route" aria-hidden>
    {seq(3).map(i=><path key={i} d="M-2 72H90Q123 72 136 92T180 113H199Q216 113 235 82L250 60Q263 41 280 41H362" fill="none" stroke={['#D7E3DD','#01796A','#BFCCCC'][i]} strokeWidth={i===1?5:2} transform={'translate(0 '+(i-1)*13+')'}/>)}
    {[[57,72],[184,113],[302,41]].map(([x,y],i)=><g key={i} transform={'translate('+x+' '+y+')'}><circle r="8" fill="white" stroke="#01796A" strokeWidth="4"/><text y={i===2?35:-22} fill="#144C43" textAnchor="middle" fontSize="16" fontWeight="720">{['서울','대전','부산'][i]}</text></g>)}
    <MapPin x="282" y="-5" width="40" height="40" stroke="#fff" fill="#F06B3B"/>
   </svg>
  </>)
 }
 if(v===0)return frame(<>
   <div className="authReview-grooves"><span/><i/></div>
   {head(<>나의 첫 곡은<br/>무엇이었나요?</>)}
 </>)
 if(v===1)return frame(<>
   {mark}
   <div className="authReview-shop">
    {['#FF5734','#1E42CD','#BEA1FC'].map((c,i)=><span key={c} style={{backgroundColor:c}}>
      <svg viewBox="0 0 90 90" aria-hidden>
       {seq(10).map(k=><ellipse key={k} cx={i===2?15+6*k:45} cy={i===0?22:45} rx={i===1?4:12} ry={i===0?20:38} transform={'rotate('+(i===2?13:i===0?k*36:k*18)+' 45 45)'} fill={i===0?'#FFF3C5':i===1?'#DFF592':k%2?'#332558':'#F1A4C5'}/>)}<circle cx="45" cy="45" r="5" fill={c}/>
      </svg></span>)}
   </div>
   <h1>내 취향으로 채운 음반장</h1>
 </>)
 return frame(<>
  {dots}{mark}<div className="authReview-night"><Music2 strokeWidth={1.4}/></div>
  <h1>밤에 듣던 그 곡,<br/>다시 만나세요.</h1>
 </>)
}
