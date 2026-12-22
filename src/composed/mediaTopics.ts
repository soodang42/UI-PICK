export type PhotoKey='sea'|'pebbles'|'amber'|'stained'|'greenhouse'|'leaves'|'tomatoes'|'biscuit'|'bowl'|'glazes'|'puppy'|'park'|'walk'|'cat'|'notes'|'tablet'|'library'|'railway'|'coast'
type Example={src:PhotoKey;alt:string}
const photos=(...rows:[PhotoKey,string][]):Example[]=>rows.map(([src,alt])=>({src,alt}))
const subjects:[RegExp,Example[]][]=[
 [/스테인드\s*글라스|유리\s*공예|stained\s*glass/i,photos(['stained','노을을 담은 유리 장식'])],
 [/바다\s*유리|바닷\s*유리|씨\s*글라스|시\s*글라스|(?:sea|beach)[ -]?glass/i,
  photos(['sea','파도 앞의 옥빛 바다 유리'],['pebbles','얕은 물에 담긴 색색의 바다 유리'],['amber','햇빛에 비친 호박색 바다 유리'])],
 [/토마토|tomato/i,photos(['tomatoes','줄기에 매달린 방울토마토'])],
 [/온실|식물원|greenhouse/i,photos(['greenhouse','햇살이 비치는 온실'])],
 [/몬스테라|monstera/i,photos(['leaves','물방울이 맺힌 몬스테라 잎'])],
 [/식물|화분|반려목|가드닝|원예|\b(?:house)?plants?\b|gardening/i,
  photos(['leaves','물방울이 맺힌 몬스테라 잎'],['greenhouse','햇살이 비치는 온실'],['tomatoes','줄기에 매달린 방울토마토'])],
 [/청자유|색\s*시편|유약\s*(?:표|배합|조합)/,photos(['glazes','여러 유약을 입힌 도자기 시편'])],
 [/흙그릇|초벌|비스크/,photos(['biscuit','흙의 질감이 남은 초벌 그릇'])],
 [/청록\s*(?:찻잔|그릇|사발)|비취\s*(?:그릇|사발)/,photos(['bowl','청록색 유약을 입힌 그릇'])],
 [/도예|도자기|도자\s*(?:체험|수업|공방)|유약|세라믹|(?:^|\s)(?:공예\s*(?:수업|체험|클래스)|공방)|pottery|ceramics?/i,
  photos(['bowl','청록색 유약을 입힌 그릇'],['biscuit','흙의 질감이 남은 초벌 그릇'],['glazes','여러 유약을 입힌 도자기 시편'])],
 [/강아지|반려견|댕댕|멍멍|애견|\b(?:dogs?|puppy|puppies)\b/i,
  photos(['puppy','꽃밭의 강아지'],['walk','산책 중 올려다보는 강아지'],['park','공원을 달리는 강아지'])],
 [/고양이|반려묘|\b(?:cats?|kittens?)\b/i,photos(['cat','창가에 앉은 고양이'])],
 [/공부|스터디|책상|필기|독서|\b(?:study|desk|reading)\b/i,
  photos(['notes','창가 책상 위의 교재와 노트'],['tablet','태블릿 필기'],['library','도서관에서 공부하는 모습'])],
 [/기차|철도|전철|\btrains?\b/i,photos(['railway','해안선을 달리는 열차'])],
 [/여행|여행지|바닷가|해안|등대|\btravel\b/i,
  photos(['coast','바다를 바라보는 등대'],['railway','해안선을 달리는 열차'])]
]

// Only local sample assets are eligible. A specialized field takes precedence
// over the broader project subject, e.g. a receipt in a travel journal.
export function pictureFor(label:string,idea:string,index:number){
 if(/영수증|신분증|인증서|프로필|얼굴|셀카|증명사진|문서|바코드|QR|receipt|profile|selfie/i.test(label))return
 if(/목공|가죽|직조|뜨개|라탄|금속|은공예|반지|향수|캔들|비누|페페로미아|아레카야자/.test(label))return
 const topic=(text:string)=>subjects.find(([pattern])=>pattern.test(text))?.[1]
 const choices=topic(label)??topic(idea)
 return choices?.[index%choices.length]
}
