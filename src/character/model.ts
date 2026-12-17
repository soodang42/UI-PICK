import type {Project} from '../types'
import {uid} from '../data'

export const kinds={sprout:'새싹',cat:'고양이',rabbit:'토끼',dog:'강아지',bear:'곰',fox:'여우',robot:'로봇',star:'별',penguin:'펭귄',dragon:'용',chick:'병아리',frog:'개구리',panda:'판다',tiger:'호랑이',ghost:'유령',hamster:'햄스터'}
export const accessories={none:'없음',crown:'왕관',leaf:'새싹',bow:'리본',hat:'모자',star:'별',scarf:'목도리',glasses:'안경',flower:'꽃',headphones:'헤드폰',wizard:'마법사 모자'}
export const moods={smile:'미소',wink:'윙크',sleep:'졸린',happy:'활짝',shy:'수줍은',cool:'시크'}
export const bodies={round:'동글동글',tall:'길쭉한',fluffy:'복슬복슬'}
export type AvatarSpec={kind:keyof typeof kinds;color:string;accent:string;accessory:keyof typeof accessories;mood:keyof typeof moods;body:keyof typeof bodies}
export function isAvatar(raw:unknown):raw is AvatarSpec{
 const a=raw as AvatarSpec
 return !!a&&Object.hasOwn(kinds,a.kind)&&Object.hasOwn(accessories,a.accessory)&&Object.hasOwn(moods,a.mood)&&
   Object.hasOwn(bodies,a.body)&&[a.color,a.accent].every(c=>typeof c==='string'&&/^#[a-f0-9]{6}$/i.test(c))
}
export const defaults:Record<AvatarSpec['kind'],string>={
 sprout:'#FFF4D5',cat:'#FFD493',rabbit:'#FFF1F6',dog:'#F8CF94',bear:'#D9A16B',fox:'#FF974A',robot:'#9DCEFF',star:'#FFDD53',penguin:'#536E97',dragon:'#73D6B3',chick:'#FFF26E',frog:'#9EDC79',panda:'#FFFCF2',tiger:'#FFA332',ghost:'#EFE7FF',hamster:'#EFC687'
}
export const initial:AvatarSpec={kind:'sprout',color:defaults.sprout,accent:'#5FB778',accessory:'leaf',mood:'smile',body:'round'}
const palette:[RegExp,string][]=[
 [/연보라|라일락|라벤더/,'#CFB2FF'],[/보라|퍼플|자주|purple/,'#AC82F9'],[/민트|민뜨|청록/,'#70E4BF'],[/분홍|핑크|pink/,'#FFACCA'],[/노랑|노란|노랗|옐로|금색|골드|yellow/,'#FFD143'],[/연두|초록|녹색|그린|green/,'#7BD578'],[/하늘색|하늘빛|소라색/,'#9CDFFF'],[/파랑|파란|푸른|블루|파랗|남색|blue/,'#6899FF'],[/오렌지|주황|귤색/,'#FFA443'],[/빨강|빨간|붉은|레드|빨갛|red/,'#FF6764'],[/갈색|밤색|브라운/,'#B9825D'],[/검은|검정|검은색|까만|블랙|black/,'#485068'],[/흰색|하얀|화이트|하양|white/,'#FFFCF9'],[/회색|그레이/,'#B4C0D1'],[/아이보리|크림|베이지/,'#FBE6BD']
]
const kindsRE:Record<AvatarSpec['kind'],RegExp>={
 sprout:/새싹|씨앗|풀잎|sprout/i,cat:/고양|야옹|냥이|냥냥|냥캐|kitten|cat\b/i,rabbit:/토끼|토깽|버니|rabbit|bunny/i,
 dog:/강아지|멍멍|멍이|댕댕|푸들|말티즈|시바견|puppy|dog\b/i,bear:/곰|베어|bear\b/i,fox:/여우|fox\b/i,robot:/로봇|로보트|robot/i,star:/별님|별이|별 모양|별 캐릭터|별$/i,
 penguin:/펭귄|펭긴|penguin/i,dragon:/드래곤|공룡|아기\s*용|용\s*(?:캐릭|그려|마스코트|모양)|^용$|dragon/i,chick:/병아리|새끼\s*닭|아기\s*새|오리|chick/i,frog:/개구리|frog/i,
 panda:/팬더|판다|panda/i,tiger:/호랑이|호랭|tiger/i,ghost:/귀신|유령|ghost/i,hamster:/햄스터|햄찌|다람쥐|hamster/i
}
export const wantsAvatar=(text:string)=>!/캐릭터\s*(?:는|가|를)?\s*(?:없|제외|빼|넣지)|마스코트\s*(?:없|제외|빼)/.test(text)&&
 /캐릭터|마스코트|아바타|mascot|avatar|(?:그려|그림|일러스트).*(?:토끼|고양이|강아지|곰|여우|새싹)|(?:토끼|고양이|강아지|곰|여우|새싹|펭귄|판다|로봇).{0,14}(?:그려|그림|일러스트)/i.test(text)
function color(text:string){
 return text.match(/#[a-f0-9]{6}/i)?.[0]||palette.find(([re])=>re.test(text))?.[1]
}
export function parseAvatar(raw:string,base:AvatarSpec=initial):AvatarSpec{
 const text=raw.trim().slice(0,6000)
 const kind=(Object.keys(kindsRE) as AvatarSpec['kind'][]).find(key=>kindsRE[key].test(text))||base.kind
 const gear=text.match(/마법사|마녀|고깔|왕관|티아라|리본|나비넥타이|목도리|스카프|안경|헤드폰|헤드셋|모자|꽃|별핀|새싹핀/)
 const part=gear?.[0]||''
 const accessory:AvatarSpec['accessory']=/없애|장식 없이|빼줘|벗겨|아무것도/.test(text)?'none':
  /마법사|마녀|고깔/.test(part)?'wizard':/왕관|티아라/.test(part)?'crown':/리본|나비/.test(part)?'bow':
  /목도리|스카프/.test(part)?'scarf':/안경/.test(part)?'glasses':/헤드/.test(part)?'headphones':/모자/.test(part)?'hat':/꽃/.test(part)?'flower':/별핀/.test(part)?'star':/새싹/.test(part)?'leaf':kind!==base.kind?'none':base.accessory
 const mood=/윙크|한쪽 눈/.test(text)?'wink':/자고|잠든|졸|쿨쿨|눈 감/.test(text)?'sleep':/활짝|행복|신난|방긋/.test(text)?'happy':/시크|무표정|멋진/.test(text)?'cool':/수줍|부끄/.test(text)?'shy':/웃|미소/.test(text)?'smile':base.mood
 const body=/복슬|보송|폭신|푸들|몽실|털이/.test(text)?'fluffy':/키 큰|길쭉|긴 몸|키가 큰/.test(text)?'tall':/동글|둥근|동그|통통/.test(text)?'round':base.body
 const before=gear?text.slice(0,gear.index):'',adj=before.match(/(?:#[a-f0-9]{6}|[가-힣a-z]+)\s*$/i)
 const accessoryColor=gear&&((adj&&color(adj[0]))||color(text.slice((gear.index??0)+part.length).match(/^(?:은|는|을|를|이|가)?\s*(?:#[a-f0-9]{6}|[가-힣a-z]+)/i)?.[0]||''))
 const rest=gear&&adj&&color(adj[0])?before.slice(0,adj.index)+text.slice((gear.index??0)+part.length):text
 const paint=color(rest)
 return {kind,body,mood,accessory,color:(paint&&paint!==accessoryColor?paint:undefined)||(kind!==base.kind?defaults[kind]:base.color),
   accent:accessoryColor||(accessory===base.accessory?base.accent:accessory==='crown'||accessory==='star'?'#FFCC37':'#FC7773')}
}
export function placeAvatar(p:Project,avatar:AvatarSpec):Project{
 const tag='avatar'
 const app=p.screens.find(s=>s.id==='plan-app-a-home')||p.screens.find(s=>s.id==='app-feed')||p.screens.find(s=>s.id==='home')||p.screens[0]
 const web=p.web?.pages.find(s=>s.id==='plan-web-a-home')||p.web?.pages.find(s=>!s.id.endsWith('-login'))
 const add=(id:string)=>({id:id+'-mascot-'+uid(),type:'card',label:p.name,action:'demo' as const,tag})
 const builtIn=(t?:string)=>t===tag||t==='quest-hero'
 const screens=p.surface==='web'||app?.elements.some(el=>builtIn(el.tag)||el.type==='app-feed-feature')?p.screens:
  p.screens.map(s=>s.id===app?.id?{...s,elements:[add(s.id),...s.elements]}:s)
 const site=!web||web.sections.some(s=>builtIn(s.pattern?.tag)||s.kind==='hero')?p.web:p.web&&{...p.web,pages:p.web.pages.map(page=>
   page.id===web.id?{...page,sections:[{kind:'pattern' as const,id:uid(),title:'',body:'',pattern:add(page.id)},...page.sections]}:page)}
 return {...p,avatar,screens,web:site}
}
