// Never replay transport, privacy or billing failures. Only an explicitly
// supported server can accept a narrower second pass on the same outline.
const repairable=new Set(['output_limit','schema','invalid_json','missing_layout','missing_flow','missing_camera','target','repeat'])
export type Attempt={pass:1|2;reason:string;avoid?:string}

export function recovery(enabled:boolean|undefined,code:string,prior?:Attempt,avoid?:string):Attempt|undefined{
 if(!enabled||!repairable.has(code)||prior?.pass===2)return
 return {pass:prior?2:1,reason:code,avoid:avoid?.slice(0,275)}
}

export function recoveryLabel(attempt?:Attempt){
 return !attempt?'':attempt.reason==='repeat'?'겹치는 구성을 다시 설계하고 있어요 · ':
  attempt.reason==='output_limit'?'긴 응답을 한 화면씩 나누고 있어요 · ':'화면 연결과 형식을 다시 맞추고 있어요 · '
}
