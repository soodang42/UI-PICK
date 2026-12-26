// The short questions before a design add sentences about its look to the
// request. They say how it should look, never what the app does.
const look=/(?:대표색[^\n“”"]{1,60}?중심으로 색상을 조화롭게 구성해 주세요|(?:디자인의 참고 대상이나 분위기는|이미지 스타일은)\s*[“"]([^”"\n]*)[”"]\s*입니다)\.?/g
const opening=/홈 화면에서 가장 중요한 일은\s*[“"][^”"\n]*[”"]\s*입니다\.?/g
export const looksOf=(text:string)=>[...text.matchAll(look)].map(m=>m[1]||m[0].match(/#[\da-f]{6}/i)?.[0]||m[0].slice(3).split(' 중심')[0]).map(s=>s.trim()).filter(Boolean)
// What was asked for, without the sentences about its look.
export const askedOf=(text:string)=>text.replace(look,' ').replace(/[ \t]+$/gm,'').trim()||text
// Only what the person typed as their idea.
export const ideaOf=(text:string)=>askedOf(text).replace(opening,' ').trim()||text
