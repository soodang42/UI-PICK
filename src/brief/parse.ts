import {partNames} from '../screens/cards/partNames'

type Part={
  x?:'left'|'right'|'center';y?:'top'|'bottom'|'middle'
  dx?:number;dy?:number;scale?:number;color?:string;text?:string
}
export type Brief={
  color?:string;mood?:string;themes:string[];dark?:boolean;radius?:number;font?:string
  designs:string[];parts:Record<string,Part>;scale?:number;density?:'airy'|'compact';labels:string[]
}

const clamp=(value:number,min:number,max:number)=>Math.max(min,Math.min(max,Math.round(value)))
const unique=(items:string[])=>[...new Set(items)]

// Explicit style names come before the more general mood vocabulary.
const themes:[RegExp,string,string][]=[
  [/모던\s*다크|modern\s*dark/i,'Modern Dark','모던 다크'],
  [/글[래라]스(?:모피즘)?|유리(?:처럼|같|질감|느낌)|반투명|glassmorphism/i,'Glassmorphism','유리 질감'],
  [/뉴모피즘|소프트\s*UI|neumorphism/i,'Neumorphism','부드러운 입체감'],
  [/벤토|bento\s*grid/i,'Bento Grid','벤토 그리드'],
  [/미니멀|미니말|minimal/i,'Minimal','미니멀'],
  [/파스텔|pastel/i,'Pastel','파스텔'],
  [/(?<!\d)픽셀|도트\s*(?:풍|감성|게임)|8비트|retro\s*pixel/i,'Retro Pixel','픽셀'],
  [/일러스트|그림책|손그림|illustration/i,'Illustration','일러스트'],
  [/에디토리얼|잡지|매거진|화보|editorial|magazine/i,'Editorial','잡지 스타일'],
  [/뉴\s*브루탈|네오\s*브루탈|굵은\s*테두리|neo\s*brutalism/i,'Neo Brutalism','뉴브루탈리즘'],
  [/모노크롬|모노톤|흑백|무채색|monochrome/i,'Monochrome','모노크롬'],
  [/내추럴|네추럴|자연스러운|natural/i,'Natural','내추럴'],
  [/럭셔리|명품|프리미엄|고급|우아|luxury/i,'Luxury','고급스러운'],
  [/스포티|스포츠|활동적|역동|sport/i,'Sport','역동적인'],
  [/다이어리|일기장|손글씨|폴라로이드|diary/i,'Diary','다이어리'],
  [/시티\s*팝|도시의?\s*밤|네온|city\s*pop/i,'City Pop','시티팝'],
  [/보딩\s*패스|탑승권|항공권|boarding\s*pass/i,'Boarding Pass','보딩패스'],
  [/블루\s*프린트|청사진|설계도|blueprint/i,'Blueprint','블루프린트'],
  [/다이너|체커보드|diner/i,'Diner','레트로 다이너'],
  [/뉴스페이퍼|신문|활판|newsprint/i,'Newsprint','신문 스타일'],
  [/젤리|말랑|버블|jelly/i,'Jelly','말랑한'],
  [/보태니컬|식물|정원|숲속|botanical/i,'Botanical','보태니컬'],
  [/터미널|코딩\s*화면|terminal/i,'Terminal','터미널'],
  [/고대비|대비를?\s*(?:높|강)|high\s*contrast/i,'High Contrast','고대비']
]
const moods:[RegExp,string,string[],string[]][]=[
  [/차분|잔잔|평온|고요|담백|편안|안정감|calm/i,'차분한',['Minimal','Natural','Monochrome'],['poster','film','carousel']],
  [/심플|깔끔|간결|군더더기|단정|정갈|simple/i,'깔끔한',['Minimal','Monochrome','Natural'],['poster','grid','film']],
  [/귀여|귀엽|아기자기|러블리|사랑스|깜찍|cute/i,'귀여운',['Pastel','Jelly','Illustration'],['stack','ticket','grid']],
  [/따뜻|포근|부드럽|부드러|은은|감성|아늑|몽글|따스|warm/i,'포근한',['Pastel','Natural','Diary'],['film','poster','ticket']],
  [/시원|청량|산뜻|맑은|싱그|상큼|화사|깨끗/i,'청량한',['Glassmorphism','Minimal','Pastel'],['carousel','poster','grid']],
  [/세련|감각적|트렌디|모던|도시적|시크|힙한|modern/i,'세련된',['Editorial','Minimal','Modern Dark'],['poster','carousel','stack']],
  [/활기|화려|선명|발랄|톡톡|통통|생기|강렬|팝한|키치/i,'활기찬',['Neo Brutalism','Jelly','Sport'],['stack','carousel','ticket']],
  [/몽환|신비|환상|꿈같|영롱/i,'몽환적인',['Glassmorphism','City Pop','Pastel'],['stack','carousel','poster']],
  [/복고|빈티지|레트로|빈티쥐|retro|vintage/i,'레트로',['Retro Pixel','Diner','Diary'],['film','ticket','poster']],
  [/어두|어둡|다크|야간|dark/i,'어두운',['Modern Dark','Luxury','City Pop'],['poster','film','stack']],
  [/밝은|밝게|환한|라이트\s*모드|light\s*mode/i,'밝은',['Minimal','Pastel','Natural'],['poster','carousel','grid']]
]
const layouts:[RegExp,string,string][]=[
  [/포스터|한\s*장(?:씩)?\s*(?:크|만|집중)|커버|표지|전면\s*사진|풀\s*스크린|poster/i,'poster','커버 포스터'],
  [/스택|겹쳐|겹친|쌓[아인]|홀로그램|stack/i,'stack','홀로그램 스택'],
  [/격자|그리드|바둑판|여러\s*장|모아\s*보|한눈에|[2-6두세네]\s*열|grid/i,'grid','컬렉션 그리드'],
  [/캐러셀|캐로셀|카루셀|옆으로\s*(?:넘|밀)|슬라이드|스와이프|가로\s*(?:넘|스크롤)|carousel/i,'carousel','가로 캐러셀'],
  [/티켓|입장권|탑승권|항공권|공연|콘서트|ticket/i,'ticket','콘서트 티켓'],
  [/필름|스트립|네거티브|인생네컷|영화|film/i,'film','필름 스트립']
]
const typeLayouts:Record<string,string[]>={
  Editorial:['poster','film','grid'],'Bento Grid':['grid','film','carousel'],Diary:['film','ticket','poster'],
  'Boarding Pass':['ticket','poster','stack'],Luxury:['poster','ticket','film'],'City Pop':['stack','carousel','poster']
}
const fonts:[RegExp,string][]=[
  [/프리텐다드|pretendard/i,'Pretendard'],[/맑은\s*고딕|malgun\s*gothic/i,'Malgun Gothic'],
  [/궁서|gungsuh/i,'Gungsuh'],[/바탕체|명조|batang/i,'Batang'],[/아리알|arial/i,'Arial'],
  [/조지아|georgia/i,'Georgia'],[/고정폭|모노스페이스|monospace/i,'monospace'],[/고딕|산세리프/i,'Pretendard']
]

// Long aliases take precedence so that 연보라 and 진한 파랑 stay intact.
const colors:[string,string][]=[
  ['연한?\\s*(?:하늘|파랑|파란|블루)|베이비\\s*블루|소라색|파스텔\\s*블루','#b4ddff'],
  ['하늘(?:색|빛)|스카이\\s*블루|sky\\s*blue','#80ceff'],
  ['짙은?\\s*(?:파랑|파란|청색|블루)|진한?\\s*(?:파랑|파란|블루)|남색|네이비|navy','#182c55'],
  ['연한?\\s*(?:보라|퍼플)|라벤더|라일락|lavender','#c6b2f4'],
  ['연한?\\s*(?:분홍|핑크)|베이비\\s*핑크|파스텔\\s*핑크|벚꽃색','#ffc8dc'],
  ['핫\\s*핑크|마젠타|푸시아|hot\\s*pink','#ed258d'],
  ['진한?\\s*(?:초록|녹색|그린)|딥\\s*그린','#145644'],
  ['연두|라임|lime','#b4df46'],['민트|박하색|mint','#61d8bd'],['청록|에메랄드|틸색|teal','#138d92'],
  ['코발트|cobalt','#315eff'],['파랑|파란|파랗게|파래|푸른|푸르게|청색|블루(?!\\s*프린트)|\\bblue\\b','#3569ee'],
  ['보라|퍼플|바이올렛|purple|violet','#8555ce'],['핑크|분홍|분홍빛|pink','#f46b9e'],
  ['코랄|산호색|coral','#fb826f'],['살구|복숭아색|피치색|peach','#ffb394'],
  ['빨강|빨간|빨갛게|붉은|레드|다홍|적색|\\bred\\b','#ec4056'],
  ['주황|오렌지|orange','#f48435'],['금색|골드|금빛|gold','#d3a552'],
  ['노랑|노란|노랗게|옐로우?|yellow','#ffcf42'],['초록|녹색|그린|green','#23a36e'],
  ['아이보리|크림|ivory','#fff6df'],['베이지|beige','#e8d6bc'],
  ['갈색|브라운|brown','#89583e'],['차콜|먹색|charcoal','#292c38'],
  ['검정|검은|검게|블랙|까만|까맣게|흑색|black','#111111'],
  ['흰색|흰(?!색)|하얀|하양|하얗게|화이트|백색|white','#ffffff'],
  ['회색|그레이|grey|gray','#9096a4']
]
const palette=new RegExp('#(?:[0-9a-f]{6}|[0-9a-f]{3})(?![0-9a-f])|(?:'+colors.map(([s])=>s).join('|')+')(?:색상?|빛)?','gi')
const hues=colors.map(([source,hex])=>[new RegExp('^(?:'+source+')','i'),hex] as const)
function hex(value:string){
  if(value.startsWith('#'))return value.length===4?'#'+value.slice(1).split('').map(c=>c+c).join('').toLowerCase():value.toLowerCase()
  return hues.find(([re])=>re.test(value))?.[1]
}
const subjects:[string,string][]=[
  ['edition','상단\\s*(?:문구|글씨|텍스트|라벨)|에디션|시리즈\\s*문구|edition'],
  ['status','교환\\s*(?:가능\\s*)?(?:상태|문구|표시|뱃지|배지)|교환\\s*가능|상태\\s*(?:문구|표시|라벨)|status'],
  ['counter','카드\\s*(?:번호|순번|카운터)|카운터|counter'],
  ['dots','페이지\\s*(?:표시|점|인디케이터)|인디케이터|dots'],
  ['prev','이전\\s*(?:버튼|화살표|아이콘)|prev(?:ious)?'],
  ['next','다음\\s*(?:버튼|화살표|아이콘)|next'],
  ['detail','상세\\s*(?:보기\\s*)?버튼|자세히\\s*보기|detail'],
  ['arrow','(?:상세\\s*)?화살표|arrow'],
  ['heart','(?:하트|관심|찜|좋아요)(?:\\s*(?:아이콘|버튼|표시))?|heart|[♡♥❤]'],
  ['title','(?:앨범|카드|메인|포스터)?\\s*(?:제목|타이틀)|앨범\\s*이름|title'],
  ['name','(?:멤버|아티스트|가수|인물|사용자|닉네임)?\\s*이름|닉네임|name'],
  ['global','배경(?:\\s*색상?)?|바탕색|(?:메인|포인트|기본|전체)\\s*(?:색상?|컬러)|전체(?!적으로)|사진|이미지|카드']
]
const scope=new RegExp(subjects.map(([,s])=>'('+s+')').join('|'),'gi')
const colorPrefix=new RegExp('('+palette.source+')\\s*(?:의|인)?\\s*$','i')
const areaPrefix=/(?:(?:맨\s*)?(?:왼쪽|왼편|우측|좌측|오른쪽|오른편|가운데|중앙|상단|하단|위쪽|아래쪽|아래|위|[좌우][상하]단|작은|커다란|큼직한|큰|조그만)\s*)+(?:에|의)?\s*$/i
const literal=/\uE000(\d+)\uE001/
const textParts=['title','edition','status']

// Protect quoted copy, even when it contains a comma, a colour or another layer name.
function protect(input:string,copy:string[]){
  const token=(text:string)=>'\uE000'+(copy.push(text.trim().slice(0,48))-1)+'\uE001'
  return input.replace(/["“'‘]([^"”'’\n]+)["”'’]/g,(_,words)=>token(words))
    .replace(/(제목|타이틀|상단\s*(?:문구|글씨|텍스트)|에디션|교환\s*(?:상태|문구))([은는을를]?\s*)([^,;.!?\n]{1,48}?)\s*(?:으로|로|라고)\s*(?:바꿔|바꾸|변경|고쳐|설정|써|적어|해\s*줘)/gi,
      (all,subject,particle,words:string)=>{
        const value=words.trim()
        if(!value||literal.test(value)||/[%\d]배?$|(?:쪽|왼편|오른편|위|아래|중앙|가운데|[상하]단|측|크게|작게|크기|사이즈|px|픽셀|색상?|컬러)$/.test(value)
          ||colorPrefix.test(value)||fonts.some(([re])=>re.test(value))||value.search(scope)>=0)return all
        return subject+particle+token(value)
      })
}
function size(s:string,limit:[number,number]){
  const pct=s.match(/(\d{1,8}(?:\.\d{1,8})?)\s*(%|퍼센트|프로|배)/)
  if(pct){
    const n=Number(pct[1])
    const delta=!/(?:%|퍼센트|프로)\s*(?:으?로|까지)/.test(s)&&/(더|늘|줄|축소|확대|키워|키우|감소|증가)/.test(s)&&n<100
    return clamp(pct[2]==='배'?n*100:delta?100+(/작|줄|축소|감소/.test(s)?-n:n):n,...limit)
  }
  const amount=/살짝|조금|약간/.test(s)?10:/훨씬|많이|아주|엄청|왕창|최대/.test(s)?40:20
  if(/크게|크고|커다랗|커다란|크[게기]?\s*키|(?:^|\s)큰|키워|키우|키운|늘려|확대|큼직|꽉\s*차|가득/.test(s))return 100+amount
  if(/조그만|작게|작은|작고|줄여|줄이|축소|아담|작아/.test(s))return 100-amount
}

const direction='왼쪽|왼편|좌측|오른쪽|오른편|우측|위쪽|아래쪽|밑|상단|하단|왼|오른|위|아래|올려|올리|내려|내리|left|right|up|down'
const amount='(?:\\d{1,8}(?:\\.\\d{1,8})?\\s*(?:px|픽셀)?|약간|조금|살짝)'
const displacement=new RegExp('('+direction+')(?:으?로)?\\s*('+amount+')(?![\\d%배])|('+amount+')\\s*('+direction+')','gi')
function location(value:string){
  const part:Part={}
  const move=(dir:string,amount:string)=>{
    const d=clamp(parseFloat(amount)||(/살짝|약간|조금/.test(amount)?8:0),0,1200)
    if(/왼|좌|left/i.test(dir))part.dx=-d
    else if(/오른|우|right/i.test(dir))part.dx=d
    else if(/위|상단|올|up/i.test(dir))part.dy=-d
    else part.dy=d
  }
  const rest=value.replace(displacement,(_,d,a,b,e)=>{move(d||e,a||b);return ''})
  if(/왼|좌[측상하]|left/i.test(rest))part.x='left'
  else if(/오른|우[측상하]|right/i.test(rest))part.x='right'
  if(/위(?:로|쪽|에|\s|$)|상단|[좌우]상|top/i.test(rest))part.y='top'
  else if(/아래|밑|하단|[좌우]하|bottom/i.test(rest))part.y='bottom'
  if(/가운데|중앙|중간|center|middle/i.test(rest)){
    part.x??='center'
    part.y??='middle'
  }
  if(/올려|올리/.test(rest)&&!part.y&&part.dy===undefined)part.dy=-12
  if(/내려|내리/.test(rest)&&!part.y&&part.dy===undefined)part.dy=12
  return part
}

// Separate local instructions from whole-card styling in sentences without punctuation.
function sections(sentence:string){
  const sections=[{key:'global',subject:'',body:''}]
  let offset=0
  for(const match of sentence.matchAll(scope)){
    const key=subjects[match.slice(1).findIndex(g=>g!==undefined)][0]
    const prev=sections[sections.length-1]
    prev.body+=sentence.slice(offset,match.index)
    let prefix=''
    if(key!=='global'&&(!/^\s*[은는을를이가]/.test(prev.body)||/하고\s*|두고\s*|하며\s*/.test(prev.body))){
      for(let n=0;n<2;n++){
        const attrs=prev.body.match(colorPrefix)??prev.body.match(areaPrefix)
        if(!attrs)break
        prefix=attrs[0]+prefix
        prev.body=prev.body.slice(0,attrs.index)
      }
    }
    sections.push({key,subject:match[0],body:prefix})
    offset=(match.index??0)+match[0].length
  }
  sections[sections.length-1].body+=sentence.slice(offset)
  return sections
}
function partLabel(id:string,p:Part){
  const words=[
    p.text?'“'+p.text+'”':'',p.x&&({left:'왼쪽',center:'중앙',right:'오른쪽'})[p.x],
    p.y&&({top:'위',middle:p.x==='center'?'':'가운데',bottom:'아래'})[p.y],
    p.dx&&(p.dx>0?'오른쪽 ':'왼쪽 ')+Math.abs(p.dx)+'px',
    p.dy&&(p.dy>0?'아래 ':'위 ')+Math.abs(p.dy)+'px',p.scale&&p.scale+'%',p.color
  ]
  return partNames[id]+' · '+words.filter(Boolean).join(' ')
}

export function parseBrief(text:string):Brief{
  const brief:Brief={themes:[],designs:[],parts:{},labels:[]}
  const copy:string[]=[]
  const clean=protect(text.normalize('NFC').replace(/[^\S\n]+/g,' '),copy)
    .replace(/(?:블랙|black)\s*(?:앤|&|and)\s*(?:화이트|white)/gi,'모노크롬')
    .replace(/(?:(?<!\S)\S+\s*)?(?:말고|대신에?|빼고|제외하고|아니라|싫고|싫어)/g,' ')
    .replace(/\d{1,8}\s*픽셀/g,s=>s.replace(/\s*픽셀/,'px'))
  let last='global'
  let colorName=''
  const styleText:string[]=[]
  for(const sentence of clean.split(/[,，;!?\n。]|[.](?!\d)/)){
    if(!sentence.trim()||/하지\s*마|지\s*말아|바꾸지\s*마|그대로\s*둬|유지해/.test(sentence))continue
    styleText.push(sentence)
    const segments=sections(sentence)
    for(const section of segments){
      const value=section.body.trim()
      let key=section.key
      if(segments.length===1&&last!=='global'&&/^(?:[좌우][상하]|왼|오른|상단|하단|아래|위로|위쪽|중앙|가운데|\d+\s*(?:px|%|배))/.test(value))key=last
      if(section.subject)last=key
      const lastColor=value.match(palette)?.at(-1)
      const color=lastColor&&hex(lastColor)
      if(key==='global'){
        if(color){
          brief.color=color
          colorName=lastColor!
          if(['#111111','#000000','#292c38','#182c55'].includes(color))brief.dark=true
          else if(['#ffffff','#fff6df'].includes(color))brief.dark=false
          else if(/배경|바탕/.test(section.subject+sentence)){
            const [r,g,b]=[1,3,5].map(n=>Number.parseInt(color.slice(n,n+2),16))
            brief.dark=(.299*r+.587*g+.114*b)<105
          }
        }
        const scale=size(value,[35,150])
        if(scale!==undefined)brief.scale=scale
      }else{
        const part=location(value)
        const scale=size(value,[30,300])
        if(scale!==undefined)part.scale=scale
        if(color)part.color=color
        const words=value.match(literal)
        if(words&&textParts.includes(key)&&copy[+words[1]])part.text=copy[+words[1]]
        if(Object.keys(part).length)brief.parts[key]={...brief.parts[key],...part}
      }
    }
  }

  const source=styleText.join(' ')
  const explicit=themes.filter(([re])=>re.test(source))
  const inferred=moods.filter(([re])=>re.test(source))
  const formats=layouts.filter(([re])=>re.test(source)).sort((a,b)=>source.search(a[0])-source.search(b[0]))
  brief.themes=unique([...explicit.map(([,name])=>name),...inferred.flatMap(([, ,keys])=>keys)])
  brief.designs=unique([...formats.map(([,name])=>name),...explicit.flatMap(([,name])=>typeLayouts[name]||[]),
    ...((brief.scale??0)>100?['poster']:[]),...inferred.flatMap(([, , ,keys])=>keys)])
  const mood=explicit[0]?.[2]??inferred[0]?.[1]
  if(mood)brief.mood=mood
  const font=fonts.find(([re])=>re.test(source))?.[1]
  if(font)brief.font=font
  if(/다크|어두|어둡|야간|\bdark\b/i.test(source))brief.dark=true
  else if(/라이트\s*모드|밝은|밝게|환한|light\s*mode/i.test(source))brief.dark=false
  if(/여백.{0,5}(?:넉넉|많|크|넓|늘|충분)|여유|여백을?\s*두|널찍|넓게|시원하게|airy/i.test(source))brief.density='airy'
  else if(/여백.{0,5}(?:적|작|좁|줄|없)|촘촘|빽빽|알차게|압축|간격.{0,4}좁|컴팩트|콤팩트|compact/i.test(source))brief.density='compact'
  const radius=source.match(/(?:모서리|곡률|둥글기|라운드|반경|radius)[^\d,]{0,8}(\d+)/i)
  if(radius)brief.radius=clamp(+radius[1],0,32)
  else if(/각진|각지게|직각|네모|뾰족|둥글지\s*않/.test(source))brief.radius=0
  else if(/동글|둥글|둥근|라운드|곡선|둥실/.test(source))brief.radius=/살짝|조금/.test(source)?12:26

  brief.labels=unique([
    colorName,brief.mood??'',...formats.map(([, ,label])=>label),
    brief.dark===true?'다크 모드':brief.dark===false?'라이트 모드':'',
    brief.density==='airy'?'넓은 여백':brief.density==='compact'?'촘촘한 간격':'',
    brief.font??'',brief.radius===undefined?'':'모서리 '+brief.radius+'px',
    brief.scale?'사진 '+brief.scale+'%':'',...Object.entries(brief.parts).map(([key,p])=>partLabel(key,p))
  ].filter(Boolean))
  return brief
}
