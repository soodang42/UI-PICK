import type {ComponentType} from 'react'

export type PlanProps={request:string,onUse:(notes:string[],terms:string)=>void,onSkip:()=>void}
// The offline bundle has no network planner. The local, opt-in build resolves this module separately.
export const Planner:ComponentType<PlanProps>|null=null
