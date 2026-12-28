export function documentWorker(type:'pdf'|'hwp'){
 const source=document.getElementById('intake-'+type+'-worker')?.textContent
 if(!source)throw Error('이 버전에서 문서를 읽을 수 없어요. 최신 UI PICK을 열어 주세요.')
 const url=URL.createObjectURL(new Blob([JSON.parse(source)],{type:'text/javascript'}))
 try{return new Worker(url,{type:'module'})}finally{URL.revokeObjectURL(url)}
}
