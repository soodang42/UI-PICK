import type {Tool} from '../../src/composed/guide'
export const cases:[string,string,Tool[],Tool[]][]=[
 ['스터디 카페 빈자리를 보고 싶어','좌석',['seats'],['timer']],
 ['스터디 카페 빈자리와 좌석 목록을 보여줘. 공부 타이머는 필요 없어','좌석',['seats','list'],['timer']],
 ['지금 비어 있는 좌석 수와 자리 목록을 보여줘','좌석',['seats','list'],['field']],
 ['친구들과 다음 모임 날짜를 투표로 정해. 채팅은 빼 줘','모임',['calendar','vote'],['chat']],
 ['산책길에서 만난 새를 사진과 메모로 남기고 위치는 저장하지 마','탐조',['photo','field'],['map']],
 ['카메라 없이 45분 공부하고 할 일을 체크할래','공부',['timer','checklist'],['camera']],
 ['동아리 부원 명단과 출석률을 볼래. 초대는 생략해','동아리',['people','stats'],['invite']],
 ['주말 플리마켓 장소를 지도에서 찾고 목록에 저장해. 결제는 빼 줘','마켓',['map','search','list'],[]],
 ['재활 운동 횟수와 진행률만 보여줘. 시간은 재지 마','재활',['counter','progress'],['timer']],
 ['기타 연습 일정을 달력에 넣고 노래는 재생하지 마','기타',['calendar'],['audio']]
]
