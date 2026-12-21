import {rename} from 'node:fs/promises'
import {setTimeout as delay} from 'node:timers/promises'

// On Windows a concurrent Chrome page load may briefly hold preview.html open.
// Keep the last working HTML in place even when the replacement ultimately fails.
export async function replaceFile(temp,dest){
 for(let i=0;;i++){
  try{return await rename(temp,dest)}
  catch(e){
   if(i>=12||process.platform!=='win32'||!['EPERM','EACCES','EBUSY'].includes(e.code))throw e
   await delay(Math.min(500,50*2**i))
  }
 }
}
