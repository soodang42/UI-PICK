import {chromium} from 'playwright'
import {readFileSync} from 'node:fs'
import sharp from 'sharp'
const rows=readFileSync('learning-kit/screens.jsonl','utf8').trim().split('\n').map(x=>JSON.parse(x))
const native=process.argv.includes('--native')
const groups=native?[
 ['campus','inAppSearch','A','사진으로 공부방 찾기'],['campus','inAppSearch','B','친구·과목 검색'],['campus','inAppSearch','C','공부방의 참여자 확인'],
 ['kiosk','inAppSearch','A','음료 이름과 가격'],['kiosk','inAppSearch','B','사진으로 메뉴 검색'],['kiosk','inAppSearch','C','주문 메뉴 목록'],
 ['clay','inAppSearch','A','유약 기록'],['clay','inAppSearch','B','온도와 색상 확인'],['clay','inAppSearch','C','시편 견본 모아 보기']
]:[
 ['rail','home','A','출발지와 도착지'],['rail','home','B','시간별 열차 조회'],['rail','home','C','노선도에서 역 고르기'],
 ['basket','home','A','구매한 물건 체크'],['basket','home','B','식재료를 바구니에 담기'],['basket','home','C','장보기 예산 확인'],
 ['campus','home','A','참여할 공부방 찾기'],['campus','home','B','집중 시간부터 고르기'],['campus','home','C','초대장과 공부 친구']
]
const b=await chromium.launch({channel:'chrome',headless:true})
try{
const p=await b.newPage({offline:true,viewport:{width:1320,height:2810}})
const cards=groups.map(([app,state,v,title],i)=>{const row=rows.find(r=>r.app===app&&r.situation===state&&r.variant===v)
return '<article><h2><small>0'+(i+1)+'</small>'+title+'</h2><img src="data:image/webp;base64,'+readFileSync('learning-kit/'+row.image).toString('base64')+'"></article>'}).join('')
const font=readFileSync('../../../node_modules/pretendard/dist/web/variable/woff2/PretendardVariable.woff2').toString('base64')
await p.setContent('<!DOCTYPE html><meta charset="utf-8"><style>@font-face{font-family:P;src:url(data:font/woff2;base64,'+font+')}*{box-sizing:border-box}body{font-family:P;background:#eff2f8;margin:0;padding:26px 45px 38px;display:grid;grid-template-columns:repeat(3,390px);gap:14px 30px}article{width:390px}h2{font-size:23px;display:flex;align-items:center;gap:10px;letter-spacing:-.04em;color:#182a47}small{font-size:17px;color:#254eef;background:white;border-radius:8px;padding:4px 8px}img{display:block;box-shadow:0 6px 18px #132c5615;border-radius:30px}</style>'+cards)
await p.evaluate(()=>document.fonts.ready)
await p.evaluate(()=>Promise.all([...document.images].map(im=>im.decode())))
const buffer=await p.screenshot({fullPage:true,path:native?'shots/nav-native.png':'shots/nav-comparison.png'})
await sharp(buffer).resize(840).png().toFile(native?'shots/nav-native-preview.png':'shots/nav-comparison-preview.png')
}finally{await b.close()}
