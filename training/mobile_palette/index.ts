import {infer,type Style,type Palette} from './runtime'
import weights from './weights.json'

export {boundary,contrast,type Palette,type Style} from './runtime'

/** Fixed accent and six companion colors. Use onAccent for content directly on the accent fill. */
export function harmonize(accent:string,dark:boolean,style:Style):Palette {
  if(typeof dark!=='boolean'||typeof style!=='string'||!/^[esbdc]$/.test(style)||typeof accent!=='string') {
    throw new TypeError('Expected an opaque hex accent, boolean mode and style e/s/b/d/c')
  }
  return infer(weights,accent,dark,style)
}
