import model from './vector-lighting.json' with {type: 'json'}

// A ranking signal for multi-pass shading, not a beauty score or a mandatory palette.
// Dimensions refer to the coordinate hull of the path relative to the artwork viewBox.
type LayerGeometry = {width:number;height:number;order:number}

const enabled = model.version===1 && model.enabled &&
  model.train>=180 && model.test>=90 && model.pairsByIcon>=50 &&
  model.pairInterval[0]>.5 && model.brier<model.base &&
  model.center.length===4 && model.scale.length===4 && model.coef.length===5 &&
  model.scale.every(n=>n>0 && Number.isFinite(n)) &&
  model.center.every(Number.isFinite) && model.coef.every(Number.isFinite)

export function lighting({width,height,order}:LayerGeometry):number{
  if(!enabled || ![width,height,order].every(Number.isFinite) || width<=0 || height<=0)return 0
  const x=Math.min(1,width),y=Math.min(1,height),z=Math.max(0,Math.min(1,order))
  const features=[Math.log1p(100*x*y),Math.min(x,y)/(Math.max(x,y)+.01),z,z*z]
  let logit=model.coef[0]
  for(let i=0;i<features.length;i++){
    logit+=model.coef[i+1]*(features[i]-model.center[i])/model.scale[i]
  }
  return 1/(1+Math.exp(-logit))
}
