// Keep this allowlist in sync with the home controls in home-actions.css.
// A poster, an entire result row or a header shortcut is not a primary button.
const allVariants=new Set([
 'film','stage','route','audio','press', // existing button slots, styled in edit-panel.css
 'basket','car','cardcase','choir','closet','dye','ferry','kiosk','lens','loop',
 'mission','night','orbit','paddle','perks','post','pour','rip','scanner','sign',
 'sky','split','stadium','stitch','walk'
])
const selectedVariants:Record<string,readonly number[]>={
 book:[0,2],boulder:[0],bouquet:[0,2],campus:[0,1],cinema:[0],court:[0],crew:[1],
 garage:[0,1],garden:[0,2],laundry:[0,1],locker:[0,2],lost:[1],petcam:[1,2],
 podcast:[1],rail:[0,2],ramen:[0,2],resale:[0],sail:[0,1],sortit:[1,2],
 stay:[0,1],studio:[0,1],tide:[0,2],vinyl:[0],volunteer:[2]
}
export function supportsButtonSize(app:string,v:number):boolean{
 return [0,1,2].includes(v)&&(allVariants.has(app)||
  (Object.hasOwn(selectedVariants,app)&&selectedVariants[app].includes(v)))
}
