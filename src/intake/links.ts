import {apiFetch} from '../ai/connection'
import type {BriefFile} from './model'
import {readBrief} from './read'

export function splitLinks(input:string){
 const urls=new Set<string>()
 const text=input.replace(/https?:\/\/[^\s<>"']+/gi,match=>{
  let url=match.replace(/[.,!?。！？,，]+$/u,'')
  if(url.endsWith(')')&&url.split(')').length>url.split('(').length)url=url.slice(0,-1)
  urls.add(url)
  return ''
 }).trim()
 return {text,urls:[...urls]}
}

const errors:Record<string,string>={
 invalid_link:'올바른 http 또는 https 링크를 넣어 주세요.',
 private_link:'공개 인터넷 주소만 읽을 수 있어요.',
 link_access:'페이지를 열 수 없어요. 로그인 없이 볼 수 있는 공유 링크인지 확인해 주세요.',
 link_unavailable:'페이지에 연결하지 못했어요. 주소를 확인하거나 잠시 후 다시 시도해 주세요.',
 link_too_large:'페이지가 너무 커요. 필요한 본문을 복사해서 넣어 주세요.',
 link_empty:'읽을 수 있는 본문이 없어요. 페이지의 글을 복사해서 넣어 주세요.',
 link_unreadable:'읽을 수 없는 페이지나 문서 형식이에요. 본문을 복사해서 넣어 주세요.',
 rate_limit:'링크 읽기 요청이 많아요. 잠시 후 다시 시도해 주세요.',
 login:'팀 서버에 다시 로그인한 뒤 시도해 주세요.'
}

export async function readLinks(urls:string[],signal:AbortSignal):Promise<BriefFile[]>{
 if(urls.length>3)throw Error('링크는 한 번에 최대 3개까지 읽을 수 있어요.')
 if(urls.some(url=>url.length>2048))throw Error('링크가 너무 길어요. 공유 주소를 다시 복사해 주세요.')
 const status=await apiFetch('/api/status',{signal})
 if(!status.ok)throw Error(errors.login)
 const {token}=await status.json()
 const files:BriefFile[]=[]
 for(const url of urls){
  const response=await apiFetch('/api/brief/link',{method:'POST',signal,
   headers:{'Content-Type':'application/json','X-UI-Pick':token},body:JSON.stringify({url})})
  const data=await response.json()
  if(!response.ok)throw Error(errors[data.error]||errors.link_unavailable)
  let text=data.text
  if(data.document){
   const bytes=Uint8Array.from(atob(data.document),char=>char.charCodeAt(0))
   text=await readBrief(new File([bytes],'linked-document.'+data.extension))
  }
  if(typeof text!=='string'||!text.trim())throw Error(errors.link_empty)
  const limit=Math.floor(15_000/urls.length)
  files.push({name:'링크 · '+data.name+(data.truncated||text.length>limit?' (일부)':''),text:text.slice(0,limit),source:'link'})
 }
 return files
}
