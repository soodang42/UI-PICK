import {getDocument,PDFWorker,PasswordException,VerbosityLevel} from 'pdfjs-dist/legacy/build/pdf.mjs'
import {documentWorker} from './document-worker'

export async function pdfText(data:ArrayBuffer){
 const port=documentWorker('pdf')
 const worker=PDFWorker.create({port})
 const task=getDocument({data,worker,useWorkerFetch:false,useWasm:false,disableFontFace:true,
  stopAtErrors:true,verbosity:VerbosityLevel.ERRORS})
 let timer:number|undefined
 const limit=450_000
 const read=async()=>{
  const pdf=await task.promise
  if(pdf.numPages>120)throw Error('PDF는 120쪽까지 읽을 수 있어요. 필요한 쪽만 넣어 주세요.')
  const pages:string[]=[]
  let length=0
  for(let pageNumber=1;pageNumber<=pdf.numPages;pageNumber++){
   const page=await pdf.getPage(pageNumber)
   const stream=page.streamTextContent().getReader()
   const lines:string[]=[]
   try{
    while(true){
     const chunk=await stream.read()
     if(chunk.done)break
     for(const item of chunk.value.items){
      if(!('str' in item))continue
      length+=item.str.length+1
      if(length>limit)throw Error('PDF 본문이 너무 길어요. 필요한 부분만 넣어 주세요.')
      lines.push(item.str,item.hasEOL?'\n':'')
     }
    }
   }finally{
    await stream.cancel().catch(()=>{})
    page.cleanup()
   }
   const text=lines.join('').trim()
   if(text)pages.push(text)
  }
  if(!pages.length)throw Error('PDF에 선택할 수 있는 글자가 없어요. 스캔 PDF는 이미지로 첨부해 글을 읽어 주세요.')
  return pages.join('\n\n')
 }
 try{
  return await Promise.race([read(),new Promise<never>((_,reject)=>{
   timer=window.setTimeout(()=>reject(Error('PDF를 읽는 데 시간이 너무 오래 걸려요. 필요한 쪽만 넣어 주세요.')),20_000)
  })])
 }catch(error){
  if(error instanceof PasswordException)throw Error('암호가 걸린 PDF는 암호를 해제한 사본을 넣어 주세요.')
  if(error instanceof Error&&error.constructor===Error)throw error
  throw Error('PDF 본문을 읽지 못했어요. 다른 PDF나 TXT 파일을 넣어 주세요.')
 }finally{
  clearTimeout(timer)
  void task.destroy().catch(()=>{})
  worker.destroy()
  port.terminate()
 }
}
