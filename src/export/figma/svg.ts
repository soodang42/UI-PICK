import {escapeXml as esc,round,type Layer} from './model'
import {rgb} from './style'

function shape(l:Layer,attrs:string){
  const {w,h}=l
  const [a,b,c,d]=l.radii||[0,0,0,0]
  if(a===b&&b===c&&c===d)return '<rect width="'+w+'" height="'+h+'" rx="'+a+'" '+attrs+'/>'
  const path='M'+a+' 0H'+(w-b)+'Q'+w+' 0 '+w+' '+b+'V'+(h-c)+'Q'+w+' '+h+' '+(w-c)+' '+h+'H'+d+'Q0 '+h+' 0 '+(h-d)+'V'+a+'Q0 0 '+a+' 0Z'
  return '<path d="'+path+'" '+attrs+'/>'
}

export function screenSvg(root:Layer,images:string[]){
  let next=0
  const defs:string[]=[]
  function layer(l:Layer):string{
    const id='l'+next++
    const {w,h,fill,gradient,shadow}=l
    const attrs='id="'+id+'" transform="translate('+l.x+' '+l.y+')"'+(l.opacity!=null?' opacity="'+l.opacity+'"':'')
    let content=''
    if(l.vector)content=l.vector
    else if(l.text){
      const t=l.text
      const deco=t.strike?'line-through':t.underline?'underline':'none'
      content='<text xml:space="preserve" y="'+round(h/2+t.size*.36)+'" font-family="'+esc(t.family)+', sans-serif" font-weight="'+t.weight+
        '" font-size="'+t.size+'" letter-spacing="'+t.spacing+'" font-style="'+(t.italic?'italic':'normal')+'" text-decoration="'+deco+
        '" fill="'+rgb(fill!)+'" fill-opacity="'+fill!.a+'">'+esc(t.value)+'</text>'
    }else{
      if(fill)content=shape(l,'fill="'+rgb(fill)+'" fill-opacity="'+fill.a+'"')
      if(gradient){
        const a=gradient.angle*Math.PI/180
        const dx=Math.sin(a),dy=-Math.cos(a),length=Math.abs(dx*w)+Math.abs(dy*h)
        const x=round((w-length*dx)/2),y=round((h-length*dy)/2)
        defs.push('<linearGradient id="'+id+'g" gradientUnits="userSpaceOnUse" x1="'+x+'" y1="'+y+'" x2="'+(w-x)+'" y2="'+(h-y)+'">'+
          gradient.stops.map(({position,color:c})=>'<stop offset="'+position+'" stop-color="'+rgb(c)+'" stop-opacity="'+c.a+'"/>').join('')+'</linearGradient>')
        content+=shape(l,'fill="url(#'+id+'g)"')
      }
      if(shadow&&content){
        defs.push('<filter id="'+id+'s" x="-60%" y="-60%" width="220%" height="220%"><feDropShadow dx="'+shadow.x+'" dy="'+shadow.y+'" stdDeviation="'+round(shadow.blur/2)+'" flood-color="'+rgb(shadow.color)+'" flood-opacity="'+shadow.color.a+'"/></filter>')
        content='<g filter="url(#'+id+'s)">'+content+'</g>'
      }
      let inner=l.photo===undefined?'':'<image width="'+w+'" height="'+h+'" preserveAspectRatio="none" xlink:href="'+images[l.photo]+'"/>'
      if(l.children)inner+=l.children.map(layer).join('')
      if(inner&&(l.clip||l.photo!==undefined&&l.radii)){
        defs.push('<clipPath id="'+id+'c">'+shape(l,'')+'</clipPath>')
        inner='<g clip-path="url(#'+id+'c)">'+inner+'</g>'
      }
      content+=inner
      if(l.stroke){
        const {color,width}=l.stroke
        content+=shape(l,'fill="none" stroke="'+rgb(color)+'" stroke-opacity="'+color.a+'" stroke-width="'+width+'"')
      }
    }
    return '<g '+attrs+'><title>'+esc(l.name)+'</title>'+content+'</g>'
  }
  const body=layer(root)
  return '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="'+root.w+'" height="'+root.h+
    '" viewBox="0 0 '+root.w+' '+root.h+'"><defs>'+defs.join('')+'</defs>'+body+'</svg>'
}
