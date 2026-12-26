// What the AI would write for each request. Everything here is sample data.
export const apps:any={
 beauty:{ask:'화장품 쇼핑몰',types:[2],feats:['가','다','러','거'],need:'사진으로 보기, 검색·조건, 장바구니, 추천',brand:'온결',icon:'sparkles',mine:'주문 내역',
  hero:{kicker:'12월의 추천',title:'로즈 벨벳 립스틱',sub:'가볍게 발리고 하루 종일 편안해요',from:'24,000원'},cta:'장바구니 담기',
  goods:[{n:'로즈 벨벳 립스틱',s:'3.5g',p:24000,k:'lipstick',c:'#B93A50',bg:'#F9DFDF',t:'립'},{n:'물빛 글로우 틴트',s:'4ml',p:16000,k:'tint',c:'#E0695E',bg:'#FCE6D5',t:'립'},{n:'데일리 톤 쿠션',s:'15g',p:32000,k:'cushion',c:'#D9A27F',bg:'#E3EAF1',t:'베이스'},{n:'맑은 장미 세럼',s:'30ml',p:38000,k:'serum',c:'#D98A97',bg:'#E8EEDC',t:'기초'},{n:'포근 수분 크림',s:'50ml',p:29000,k:'cream',c:'#D8B4A0',bg:'#EFE6F3',t:'기초'},{n:'한낮 크림 블러셔',s:'5g',p:18000,k:'blush',c:'#EE8D7D',bg:'#FBE3E1',t:'립'}],
  heading:'오늘은 뭘 발라 볼까요?',filters:['전체','립','베이스','기초'],
  shades:[['로즈 벨벳','#A92E45'],['브릭 레드','#9E3B2B'],['코랄 노을','#E26D58'],['말린 장미','#B9656B'],['누드 피치','#D48F78'],['딥 플럼','#6B2742']],shadeFacts:[['질감','벨벳 매트'],['지속력','8시간'],['가격','24,000원']],shadeCta:'이 색 담기',shadeAlt:'피부톤별로',
  tiles:{title:'비슷한 색 더 보기',items:[['장밋빛 뺨','#C95A6A'],['붉은 벽돌','#A44A36'],['복숭아','#E99A82'],['베리잼','#7E2C46']]},
  list:{title:'많이 담은 제품',side:'1개 가격',items:[2,3]},nav:['추천','검색','찜','장바구니','MY'],navIcons:['sparkles','search','heart','bag','user']},
 salon:{ask:'미용실 예약',types:[8],feats:['라','나','사'],need:'날짜·시간 고르기, 가격 비교, 예약 상태',brand:'결 헤어',icon:'scissors',mine:'내 예약',
  hero:{title:'언제 자르러 갈까요?',kicker:'결 헤어 연남점'},
  ticket:{state:'예약 확정',no:'NO. 1228',who:'하늘 디자이너',title:'레이어드 컷',time:'12월 28일 14:00',place:'연남점 2층',go:'예약 보기',tabs:[['예정',1],['지난 예약',6]]},
  days:[['월',28],['화',29],['수',30],['목',31],['금',1],['토',2],['일',3]],month:'12월',soon:['가장 빠른 시간','하늘 디자이너 · 11:30','35,000원~'],soonCta:'이 시간으로 예약',
  menu:[{n:'커트',s:'40분',p:35000,k:'cut',c:'#D9694A',bg:'#DDE8E4'},{n:'펌',s:'2시간',p:120000,k:'perm',c:'#D9694A',bg:'#F7E1D3'},{n:'염색',s:'1시간 30분',p:90000,k:'color',c:'#8D4CA8',bg:'#E9E0F2'},{n:'클리닉',s:'50분',p:60000,k:'care',c:'#62A08E',bg:'#DCEDE6'}],
  choose:'어떤 시술을 받을까요?',chooseSub:'연남점 · 하늘 디자이너',chooseCta:'예약하기',
  list:{title:'다음엔 이 시술 어때요?',side:'커트 포함',items:[1,2,3]},times:{title:'28일 월요일',items:['11:30','14:00','15:30','18:00'],off:[2]},nav:['예약','검색','내 예약','기록','MY'],navIcons:['scissors','search','ticket','history','user']},
 money:{ask:'가계부',types:[17],feats:['아','허','퍼','커'],need:'숫자·통계, 지난 내역, 달력, 알림',brand:'하루지갑',icon:'wallet',mine:'지난달',
  total:{label:'12월에 쓴 돈',v:684500,place:'우리 집 가계부',more:'내역 23건 보기'},bars:{title:'예산이 얼마 남았나요?',side:'이번 달',items:[['식비','utensils',312000,400000,'#FFE4C4'],['교통','bus',86000,120000,'#CEE1FF'],['생활','home',148500,250000,'#F4DCEB'],['취미','music',138000,150000,'#D1EDC1']]},
  chart:{state:'예산 안에서 쓰는 중',sub:'이번 주 지출 · 12월 넷째 주',v:'142,300',unit:'원',side:['하루 평균','20,300원'],pts:[12000,31000,8500,24800,9000,38000,19000],x:['월','화','수','목','금','토','일'],mix:[['식비',46,'#73BDA8'],['교통',19,'#A7C5EC'],['생활',21,'#DBB577'],['취미',14,'#B99BD6']]},
  week:{title:'12월 넷째 주',side:'예산 200,000원',days:[['월',21],['화',22],['수',23],['목',24],['금',25],['토',26],['일',27]],spent:[12000,31000,8500,24800,9000,38000,19000]},
  ledger:{title:'최근 지출',items:[['동네 마트','생활','home',24800,'#F4DCEB'],['점심 도시락','식비','utensils',9500,'#FFE4C4'],['버스 충전','교통','bus',30000,'#CEE1FF'],['전시회','취미','music',18000,'#D1EDC1']]},
  daylist:{title:'다가오는 결제',side:'전체 3건',items:[['월',28,'통신비','자동이체',45000],['수',30,'음악 구독','카드',10900],['목',31,'월세','자동이체',450000]]},cta:'지출 쓰기',nav:['지갑','내역','달력','예산','MY'],navIcons:['wallet','receipt','calendar','chart','user']}
}
