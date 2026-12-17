import type {PartEditor} from './cards/partNames'
import type {Project,El} from '../types'
export type BlockProps={parts?:PartEditor;p:Project;el:El;live:boolean;go:(to:string)=>void;info:(msg:string)=>void;book?:(b:{date:string,time:string})=>void}
