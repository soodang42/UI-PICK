import fit from './collection-fit.json'

// Approximate ink width before painting. Count spaces, punctuation and
// Latin text at their smaller em widths. After an edit measure the new label.
export function columnsFor(items:string[]){
 if(items.length<2||items.length>4)return false
 return items.every(item=>{
  let width=0
  for(const c of item.trim())width+=/\s/.test(c)?.32:/[|.,:!]/.test(c)?.3:/[\x20-\x7e]/.test(c)?.62:1
  return width>0&&width<fit.limitEm
 })
}
