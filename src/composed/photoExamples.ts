import sea from '../../experiments/ui-d/screens/assets/glass0.webp'
import pebbles from '../../experiments/ui-d/screens/assets/glass1.webp'
import amber from '../../experiments/ui-d/screens/assets/glass3.webp'
import stained from '../../experiments/ui-d/screens/assets/glass6.webp'
import greenhouse from '../../experiments/ui-d/screens/assets/green0.webp'
import leaves from '../../experiments/ui-d/screens/assets/green1.webp'
import tomatoes from '../../experiments/ui-d/screens/assets/green2.webp'
import biscuit from '../../experiments/ui-d/screens/assets/clay0.webp'
import bowl from '../../experiments/ui-d/screens/assets/clay1.webp'
import glazes from '../../experiments/ui-d/screens/assets/clay3.webp'
import puppy from '../../experiments/ui-d/screens/assets/dog0.webp'
import park from '../../experiments/ui-d/screens/assets/dog1.webp'
import walk from '../../experiments/ui-d/screens/assets/dog2.webp'
import cat from '../../experiments/ui-d/screens/assets/book3.webp'
import notes from '../../experiments/ui-d/screens/assets/cam0.webp'
import tablet from '../../experiments/ui-d/screens/assets/cam1.webp'
import library from '../../experiments/ui-d/screens/assets/cam5.webp'
import railway from '../../experiments/ui-d/screens/assets/scene1.webp'
import coast from '../../experiments/ui-d/screens/assets/scene3.webp'

import {pictureFor,type PhotoKey} from './mediaTopics'
const sources:Record<PhotoKey,string>={sea,pebbles,amber,stained,greenhouse,leaves,tomatoes,biscuit,bowl,glazes,puppy,park,walk,cat,notes,tablet,library,railway,coast}
export function photoExample(label:string,idea:string,index:number){
 const picture=pictureFor(label,idea,index)
 if(picture)return {src:sources[picture.src],alt:picture.alt}
}
