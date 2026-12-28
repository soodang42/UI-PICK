// The short questions before a design add sentences about its look to the
// request. They say how it should look, never what the app does.
const look=/(?:대표색[^\n“”"]{1,60}?중심으로 색상을 조화롭게 구성해 주세요(?:\. 대표색은 버튼처럼 강조할 곳에 써 주세요)?|(?:디자인의 참고 대상이나 분위기는|배경을 포함한 전체 색감은|이미지 스타일은)\s*[“"]([^”"\n]*)[”"]\s*입니다)\.?/g
const opening=/홈 화면에서 가장 중요한 일은\s*[“"][^”"\n]*[”"]\s*입니다\.?/g
export const looksOf=(text:string)=>[...text.matchAll(look)].map(m=>m[1]||m[0].match(/#[\da-f]{6}/i)?.[0]||m[0].slice(3).split(' 중심')[0]).map(s=>s.trim()).filter(Boolean)
// What was asked for, without the sentences about its look.
export const askedOf=(text:string)=>spelled(text.replace(look,' ').replace(/[ \t]+$/gm,'').trim())||text
// "꽃집 앱" names a place and leaves open what the app does there. What people
// most often do is written out; a request that says more is left as it is.
const usual:[RegExp,string][]=[
 [/^(?:꽃\s*(?:집|가게)|플라워\s*샵|옷\s*가게|신발\s*가게|가방\s*가게|빵집|베이커리|서점|책방|가구점|과일\s*가게|반찬\s*가게|펫\s*샵|화장품\s*가게|케이크\s*가게|디저트\s*가게|도자기\s*가게)$/,'쇼핑'],
 [/^(?:카페|커피숍|커피)$/,'주문'],[/^중고차$/,'거래'],
 [/^(?:병원|의원|치과|한의원|동물\s*병원|미용실|헤어샵|네일샵|네일|마사지|세차장|세차|사진관|헬스장|피트니스|필라테스\s*학원|요가원|체육관|풋살장|테니스장|호텔|펜션|숙소|민박|게스트\s*하우스|캠핑장|영화관|공연장|미술관|박물관|공방|상담소|세탁소|빨래방|레스토랑|기차|비행기)$/,'예약'],
 [/^(?:동네\s*소식|마을\s*소식|아파트|학교|맘\s*카페)$/,'커뮤니티'],[/^가족$/,'일정'],[/^(?:커플|연인)$/,'기념일'],
 [/^(?:반려\s*동물|반려견|반려묘|강아지|고양이|펫)$/,'돌봄 기록'],[/^(?:자동차|차량|내\s*차)$/,'관리 기록'],[/^(?:교회|성당)$/,'일정']]
// The words that were added to a bare name, for reading its kind.
export const addedTo=(text:string)=>{const said=text.replace(look,' ').replace(/[ \t]+$/gm,'').trim(),full=askedOf(text);return said&&full!==said&&full!==text?full:''}
const ending=/^(.+?)\s*(앱|어플(?:리케이션)?)(\s*(?:을|를)?\s*만들어\s*(?:줘|주세요))?[.!]?$/
function spelled(text:string){
 if(/^(?:동네|마을)\s*소식$/.test(text))return text+' 커뮤니티 앱'
 const m=ending.exec(text),hit=m&&usual.find(([cue])=>cue.test(m[1].trim()))
 return hit?`${m![1].trim()} ${hit[1]} ${m![2]}${m![3]||''}`:text
}
// Only what the person typed as their idea.
export const ideaOf=(text:string)=>askedOf(text).replace(opening,' ').trim()||text
