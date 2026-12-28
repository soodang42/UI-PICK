// Colour families and moods a style line can name, as in "따뜻한 색/차가운 색,
// 깔끔한 느낌, 포인트 #3565e5". Options split by "/" take turns across the
// drafts. A family colours the whole screen; the point colour goes on buttons
// and other things that should stand out, the same in every draft.
export type Palette={name:string;hint:string;bg:string;accents:[string,string,string]}
export const palettes:Palette[]=[
 {name:'따뜻한 색',hint:'벽돌 · 살구 · 장미',bg:'#fbf3ec',accents:['#b1452c','#a0560f','#a23a52']},
 {name:'차가운 색',hint:'파랑 · 청록 · 남보라',bg:'#eff4fb',accents:['#285fca','#0f7285','#4a55b8']},
 {name:'자연의 색',hint:'숲 · 올리브 · 흙',bg:'#f2f5ec',accents:['#2f7345','#66691c','#84552b']},
 {name:'파스텔 색',hint:'연보라 · 분홍 · 하늘',bg:'#f8f2fb',accents:['#7553ac','#b44a71','#3b6cb3']},
 {name:'선명한 색',hint:'빨강 · 보라 · 파랑',bg:'#f6f6fa',accents:['#cc1f45','#5b2be0','#0b5be0']},
 {name:'무채색',hint:'검정 · 회색',bg:'#f5f5f5',accents:['#23262b','#454a52','#33373d']},
 {name:'어두운 배경',hint:'밤 화면',bg:'#171a21',accents:['#8ab5ff','#5aeacb','#ffb281']}
]
export const moods=['깔끔한 느낌','포근한 느낌','귀여운 느낌','고급스러운 느낌','미래적인 느낌']
export const colorWord=/#[a-f0-9]{6}(?![a-f0-9])|(?:파란|노란|빨간|하얀|검은|하늘|주황|살구|보라|초록|연두|분홍|흰|녹)색?|파랑|노랑|빨강|검정|블루|민트|청록|핑크|로즈|그린|레드|옐로|오렌지|퍼플|라벤더|화이트|블랙|다크|네온|모노톤|파스텔(?: 색)?/gi

const hex=/^#[a-f0-9]{6}$/i
export type Look={colors:string[];moods:string[];rest:string;point?:string}
const pointed=/^포인트 (#[a-f0-9]{6})$/i
const isColor=(s:string)=>hex.test(s)||palettes.some(p=>p.name===s)
export function readLook(style:string):Look{
 const look:Look={colors:[],moods:[],rest:''}
 const rest:string[]=[]
 for(const group of style.split(',').map(s=>s.trim()).filter(Boolean)){
  const parts=group.split('/').map(s=>s.trim()),point=pointed.exec(group)?.[1]
  if(point)look.point=point
  else if(parts.every(isColor))look.colors.push(...parts)
  else if(parts.every(s=>moods.includes(s)))look.moods.push(...parts)
  else rest.push(group)
 }
 return {...look,rest:rest.join(', ')}
}
export function writeLook({colors,moods,rest,point}:Look,limit=60){
 // A picked colour replaces one written in the request; a typeface stays.
 const kept=colors.length||point?rest.replace(colorWord,' ').replace(/\s+/g,' ').replace(/^[\s,]+|[\s,]+$/g,''):rest
 return [colors.join('/'),moods.join('/'),point&&'포인트 '+point,kept].filter(Boolean).join(', ').slice(0,limit)
}
// Colours chosen before the drafts are made. They stand in for every colour
// the request names, since those were offered as answers and could be taken out.
const shade=/[^\s,]*(?:다크|어두|어둡|따뜻|차가운|흑백|무채|모노톤|파스텔)[^\s,]*/g
export function applyLook(style:string,picked?:string,limit=60){
 if(picked===undefined)return style
 const own=readLook(style),{colors,point}=readLook(picked)
 const rest=own.rest.replace(colorWord,w=>/네온/.test(w)?w:' ').replace(colors.length?shade:/$^/,' ').replace(/\s+/g,' ').replace(/^[\s,]+|[\s,]+$/g,'')
 return writeLook({colors,point,moods:own.moods,rest},limit)
}
// The same choices in words, for an AI that draws the drafts itself.
export function lookText(picked?:string){
 const {colors,point}=readLook(picked||'')
 return [point&&'대표색 '+point+' 중심으로 색상을 조화롭게 구성해 주세요. 대표색은 버튼처럼 강조할 곳에 써 주세요.',
  colors.length&&'배경을 포함한 전체 색감은 “'+colors.join(', ')+'”입니다.'].filter(Boolean).join('\n')
}
// What one draft should look like. Colours turn within a row, moods by row.
export function lookFor(style:string,slot:number):{text:string;accent?:string;paper?:boolean;point?:string}{
 const look=readLook(style),{colors,moods,rest,point}=look
 if(!colors.length&&!moods.length&&!point)return {text:style}
 const color=colors[slot%colors.length]
 const mood=moods[Math.floor(slot/3)%moods.length]
 const family=palettes.find(p=>p.name===color)
 return {text:[color,mood,rest].filter(Boolean).join(', '),
  // A picked colour is judged on paper; only the dark option turns it off.
  paper:!!color&&color!=='어두운 배경',accent:family?.accents[Math.floor(slot/colors.length)%3]||(hex.test(color||'')?color:point),point}
}
