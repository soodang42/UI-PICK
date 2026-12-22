// Example values for the offline preview. The label, units, aggregation and
// scale travel together when the user moves a layer to a different screen.
type Reading={label:string;items:string[];summary:string[]}
const week=['월','화','수','목','금','토']
function metric(label:string,unit:string,values:number[],ticks:string[]=week):Reading{
 const fmt=(v:number)=>String(v)+unit
 return {label,items:values.map((n,i)=>ticks[i]+'|'+fmt(n)),
  summary:['최근|'+fmt(values[values.length-1]),'최저|'+fmt(Math.min(...values)),'최고|'+fmt(Math.max(...values))]}
}
export function readings(subject:string,brief:string):Reading|undefined{
 if(/가마|유약|소성/.test(brief)&&/온도|소성|가열/.test(brief))
  return metric('소성 온도','°C',[110,570,900,1220,890,380],['1시','3시','6시','9시','12시','16시'])
 if(/온도|기온|℃|°C/.test(brief))return metric('온도 변화','°C',[19,21,23,20,25,22])
 if(/습도|수분율/.test(brief))return metric('습도 변화','%',[62,58,64,78,54,67])
 if(/무게|중량|질량|킬로그램|kg\b/i.test(brief))return metric('무게 변화','kg',[3.8,5.6,5.3,5.8,6.4,6.6])
 if(/이동\s*거리|주행\s*거리|걷기|주행|러닝|달리기|조깅|km\b/i.test(brief))
  return metric('이동 거리','km',[1.4,3.7,3.2,5.1,4.4,6.1])
 if(/소음|데시벨|음량|db\b/i.test(brief))return metric('소리 크기','dB',[48,64,31,52,41,47])
 if(/달성률|퍼센트|성공률|충전량|비율|농도|완성도|점유율/.test(brief))return metric((/달성률|성공률|충전량|완성도|점유율|농도/.exec(brief)?.[0]||(/비율$/.test(subject)?subject:subject+' 비율')),'%',[18,26,29,42,68,89])
 if(subject==='식물')return metric('잎의 길이','cm',[7,8,9,11,12],['1주','2주','3주','4주','5주'])
 if(/물의 양|물\s*섭취|수분\s*섭취|물\s*마시|ml\b/i.test(brief))return metric('하루 기록','ml',[920,1000,840,1200,1300,1250])
 if(/운동|시간\s*(?:측정|기록)|분씩|분간/.test(brief))return metric('활동 시간','분',[12,18,23,21,32,28])
 if(/점수|성적|채점/.test(brief))return metric('최근 점수','점',[84,78,93,89,94,91])
}
