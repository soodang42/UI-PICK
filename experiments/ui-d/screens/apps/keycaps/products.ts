export const layouts=['60%','65%','75%','텐키리스','풀배열'] as const
export type Layout=typeof layouts[number]
export type SetInfo={
  name:string, price:number, colors:[string,string,string], swatches:string,
  background:string, legend:string, motif:'citrus'|'wave'|'flower'|'orbit'|'leaf'|'moon',
  fits:readonly Layout[], keys:number, profile:string, material:string
}
export const catalog:SetInfo[]=[
  {name:'블루 소다',price:32000,colors:['#fbf9ee','#91d5f8','#2364c6'],swatches:'화이트 · 소다 블루 · 코발트',
   background:'#d9eeff',legend:'#15457e',motif:'wave',fits:['60%','65%','75%'],keys:91,profile:'체리',material:'PBT 염료승화'},
  {name:'벚꽃 우유',price:38500,colors:['#fff5ee','#ffb7c1','#c53063'],swatches:'크림 · 연분홍 · 체리 핑크',
   background:'#fae2e8',legend:'#a53659',motif:'flower',fits:['60%','텐키리스','풀배열'],keys:108,profile:'XDA',material:'PBT 염료승화'},
  {name:'귤빛 오후',price:49000,colors:['#fff6d7','#95b655','#ff7628'],swatches:'바닐라 · 새싹 그린 · 귤색',
   background:'#ffe7b8',legend:'#89400c',motif:'citrus',fits:layouts,keys:136,profile:'체리',material:'PBT 염료승화'},
  {name:'한밤의 궤도',price:57000,colors:['#373d51','#626a84','#d3fc5c'],swatches:'차콜 · 스틸 그레이 · 라임',
   background:'#cbd0db',legend:'#e1f989',motif:'orbit',fits:['65%','75%','텐키리스'],keys:98,profile:'OEM',material:'ABS 이중사출'},
  {name:'말차 라떼',price:42000,colors:['#f2eace','#b8c492','#286049'],swatches:'오트밀 · 세이지 · 녹차색',
   background:'#e1e9cf',legend:'#355537',motif:'leaf',fits:layouts,keys:132,profile:'MOA',material:'PBT 염료승화'},
  {name:'라일락 문',price:26000,colors:['#eddfff','#cdaffa','#734dd4'],swatches:'라벤더 · 연보라 · 바이올렛',
   background:'#e8dfff',legend:'#4d3285',motif:'moon',fits:['60%','텐키리스','풀배열'],keys:104,profile:'OEM',material:'ABS 이중사출'}
]
export const money=(amount:number)=>amount.toLocaleString('ko-KR')+'원'
export const supports=(s:SetInfo)=>s.fits.length===layouts.length?'모든 배열':s.fits.join(' · ')
export const edits=[
  [0,1,4,2,5,3], [3,2,0,5,4,1], [4,5,3,1,0,2]
].map(order=>order.map(i=>catalog[i]))
