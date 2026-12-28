// The app and its AI gateway must be served together. Browser HTTP credentials
// and session cookies stay in the browser. Never construct an Authorization
// header or copy credentials from a link, project or storage.
export function serverKind(page?:Pick<Location,'protocol'|'hostname'>){
 if(!page)return 'offline'
 const loopback=['localhost','127.0.0.1','[::1]'].includes(page.hostname)
 if(loopback&&(page.protocol==='http:'||page.protocol==='https:'))return 'local'
 return page.protocol==='https:'&&page.hostname?'team':'offline'
}

const page=typeof location==='undefined'?undefined:location
export const localPreview=!!globalThis.document?.querySelector('meta[name="uipick-local-preview"]')
export const editorPreview=localPreview&&!!globalThis.document?.querySelector('meta[name="uipick-editor-server"]')
const kind=localPreview?'offline':serverKind(page)
export const hasServer=kind!=='offline'
export const teamServer=kind==='team'
export const filePage=page?.protocol==='file:'
const localRoot='http://127.0.0.1:8765/'
export const localLink=localPreview?undefined:filePage||kind==='local'&&page?.protocol==='http:'&&page.origin+'/'!==localRoot?localRoot:undefined
export const teamNotice='선택한 내용은 팀 서버를 거쳐 AI 서비스에 전송돼요. 개인정보나 비밀 키는 빼 주세요.'
export const teamConnectionError='팀 서버에 연결하지 못했어요. 팀 주소와 로그인 상태를 확인해 주세요.'

type Endpoint='/api/guide'|'/api/plates'|'/api/status'|'/api/compose'|'/api/recommend'|'/api/analyze'|'/api/session/finish'|'/api/versions'|'/api/brief/link'|'/api/brief/image'
export async function apiFetch(endpoint:Endpoint,init:RequestInit={}){
 if(!hasServer&&!(editorPreview&&(endpoint==='/api/status'||endpoint==='/api/recommend')))throw new Error('AI is unavailable in offline mode')
 return fetch(endpoint,{...init,mode:'same-origin',credentials:'same-origin',redirect:'error',cache:'no-store'})
}
