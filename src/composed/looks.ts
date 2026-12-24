// Colour families and moods people can pick by name. A plan keeps them in its
// style line as "따뜻한 색/차가운 색, 깔끔한 느낌": options split by "/" take
// turns across the drafts, so choosing two gives drafts of both to compare.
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
export type Look={colors:string[];moods:string[];rest:string}
const isColor=(s:string)=>hex.test(s)||palettes.some(p=>p.name===s)
export function readLook(style:string):Look{
 const look:Look={colors:[],moods:[],rest:''}
 const rest:string[]=[]
 for(const group of style.split(',').map(s=>s.trim()).filter(Boolean)){
  const parts=group.split('/').map(s=>s.trim())
  if(parts.every(isColor))look.colors.push(...parts)
  else if(parts.every(s=>moods.includes(s)))look.moods.push(...parts)
  else rest.push(group)
 }
 return {...look,rest:rest.join(', ')}
}
export function writeLook({colors,moods,rest}:Look){
 // A picked colour replaces one written in the request; a typeface stays.
 const kept=colors.length?rest.replace(colorWord,' ').replace(/\s+/g,' ').replace(/^[\s,]+|[\s,]+$/g,''):rest
 return [colors.join('/'),moods.join('/'),kept].filter(Boolean).join(', ').slice(0,60)
}
// What one draft should look like. Colours turn within a row, moods by row.
export function lookFor(style:string,slot:number):{text:string;accent?:string;paper?:boolean}{
 const look=readLook(style),{colors,moods,rest}=look
 if(!colors.length&&!moods.length)return {text:style}
 const color=colors[slot%colors.length]
 const mood=moods[Math.floor(slot/3)%moods.length]
 const family=palettes.find(p=>p.name===color)
 return {text:[color,mood,rest].filter(Boolean).join(', '),
  // A picked colour is judged on paper; only the dark option turns it off.
  paper:!!color&&color!=='어두운 배경',accent:family?.accents[Math.floor(slot/colors.length)%3]}
}
