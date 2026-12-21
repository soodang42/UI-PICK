import {chromium} from 'playwright'
import {readFileSync} from 'node:fs'
import sharp from 'sharp'
const rows=readFileSync('learning-kit/screens.jsonl','utf8').trim().split('\n').map(x=>JSON.parse(x))
const groups=[['campus','videoMeet','B','수업 전후 · 영상 통화'],['circle','talk','C','메신저 · 대화와 답장'],['studio','plans','A','멤버십 · 이용권 선택'],['split','wallet','C','내 지갑 · 선물과 충전'],['route','directions','C','지도 · 이동 경로 비교'],['closet','quickMenu','A','폴더 · 더보기 메뉴'],['cinema','ticketCode','B','상영회 · 입장 코드'],['ward','agenda','A','돌봄 · 월간 달력'],['podcast','listen','C','오디오 · 이어듣기']]
const b=await chromium.launch({channel:'chrome',headless:true})
try{
const p=await b.newPage({offline:true,viewport:{width:1320,height:2810}})
const cards=groups.map(([app,state,v,title],i)=>{const row=rows.find(r=>r.app===app&&r.situation===state&&r.variant===v)
return '<article><h2><small>0'+(i+1)+'</small>'+title+'</h2><img src="data:image/webp;base64,'+readFileSync('learning-kit/'+row.image).toString('base64')+'"></article>'}).join('')
const font=readFileSync('../../../node_modules/pretendard/dist/web/variable/woff2/PretendardVariable.woff2').toString('base64')
await p.setContent('<!DOCTYPE html><meta charset="utf-8"><style>@font-face{font-family:P;src:url(data:font/woff2;base64,'+font+')}*{box-sizing:border-box}body{font-family:P;background:#eff2f8;margin:0;padding:26px 45px 38px;display:grid;grid-template-columns:repeat(3,390px);gap:14px 30px}article{width:390px}h2{font-size:23px;display:flex;align-items:center;gap:10px;letter-spacing:-.04em;color:#182a47}small{font-size:17px;color:#254eef;background:white;border-radius:8px;padding:4px 8px}img{display:block;box-shadow:0 6px 18px #132c5615;border-radius:30px}</style>'+cards)
await p.evaluate(()=>document.fonts.ready)
await p.evaluate(()=>Promise.all([...document.images].map(im=>im.decode())))
const buffer=await p.screenshot({fullPage:true,path:'shots/situations.png'})
await sharp(buffer).resize(690).png().toFile('shots/situations-preview.png')
}finally{await b.close()}
