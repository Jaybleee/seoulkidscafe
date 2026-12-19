// Source-verified book snapshots, not an inventory or a live ranking feed.
const recStore='https://store.kyobobook.co.kr/bestseller/online/weekly/domestic';
const recBooks='https://store.kyobobook.co.kr/recommend';
const recTech='https://store.kyobobook.co.kr/bestseller/online/weekly/domestic/33';
const recLib='https://lib1.mods.go.kr/statistics/loanBestList';
const recNovel='https://mlib1.kostat.go.kr/statistics/popularloanList?category=813.6&dtf=20260917&dtt=20261216&newdays=90';
const recChildren='https://www.nlcy.go.kr/NLCY/contents/C10600000000.do?schBdcode=_nlcy_normal0801';
const recToddler='https://bookstart.org/bbs/content.php?co_id=book_box';
const recBaby='https://bookstart.org/bbs/content.php?co_id=book_start';
const recWonju='https://lib.wonju.go.kr/portal/menu/588/content';
const recToddler25='https://bookstart.org/bbs/content.php?cidx=6767&co_id=book_box';
const recBaby25='https://bookstart.org/bbs/content.php?cidx=6767&co_id=book_start';
const recProduct='https://product.kyobobook.co.kr/detail/';
function pick(title,reason,label,src,more={}){return {title,reason,label,src,...more}}
const baseRecommendationPools=[
 [
 pick('장하석의 과학하는 마음','익숙한 현상에서 연구 질문을 뽑는 법','교보 MD',recProduct+'S000221248730'),
 pick('혁신의 설계자','좋은 아이디어가 나오는 협업 설계','교보 MD',recProduct+'S000001962601',{isbn:'9791195463886'}),
 pick('아이에게 공부를 말할 때','잔소리 대신 대화로 아이 마음 듣기','교보 MD',recProduct+'S000221881092'),
 pick('아빠 놀이 백과사전','집에서 바로 해 볼 아빠표 놀이','교보 MD',recProduct+'S000001792794'),
 pick('아빠가 육아를 시작한 후 바뀐 것들','아빠의 시선으로 보는 돌봄의 일상','교보 MD',recProduct+'S000001928469'),
 pick('가호','현실과 환상이 섞인 하루키 장편','교보 베스트',recStore,{author:'무라카미 하루키'}),
 pick('한국사 이상현상 연구원','한국사와 미스터리를 한 권에','교보 베스트','https://store.kyobobook.co.kr/recommend/22/1744/10800',{author:'최인서'}),
 pick('서늘한 대화','AI 시대에 사람이 할 일을 묻는 책','교보 베스트','https://store.kyobobook.co.kr/category/domestic/0501/best?page=1&pcMode=on',{author:'정재승'}),
 pick('섬의 애슐리','바쁜 날 짧게 읽기 좋은 소설','교보 베스트',recStore,{author:'정세랑'}),
 pick('고전이 답했다','고전을 일상의 질문과 연결','교보 추천',recBooks,{author:'고명환'}),
 pick('동물농장','짧은 우화로 권력의 작동을 읽기','교보 베스트 · 12월','https://www.fnnews.com/news/202612101243107226',{author:'조지 오웰'}),
 pick('채식주의자','같은 사건을 보는 세 시선','문학','https://www.changbi.com/BookDetail?bookid=3777',{author:'한강',isbn:'9788936434595'}),
 pick('불편한 편의점','부담 없이 읽는 청파동 이야기','문학','https://ebook-product.kyobobook.co.kr/dig/epd/ebook/E000002940137',{author:'김호연',isbn:'9791161571188'}),
 ],
 [
 pick('IT 트렌드 2027','AI 에이전트가 서비스와 사업에 미치는 변화','교보 MD',recProduct+'S000221581752'),
 pick('과학자가 되는 방법','연구자로 일하는 현실과 진로','교보 MD',recProduct+'S000001974375'),
 pick('경제학은 어떻게 과학을 움직이는가','연구비와 보상 구조가 연구에 미치는 영향','교보 MD',recProduct+'S000001046362'),
 pick('야생 학습','실제 문제에서 출발해 작게 실험하는 법','교보 MD',recProduct+'S000221745495'),
 pick('박태웅의 AI 사회','AI가 조직과 사회를 바꾸는 방식','교보 도서',recProduct+'S000221846000'),
 pick('요즘 개발자를 위한 쿠버네티스/도커','AI 서비스를 배포하는 기본기','교보 MD','https://product.kyobobook.co.kr/detail/S000221973541',{author:'조훈 외',query:'요즘 개발자를 위한 쿠버네티스'}),
 pick('지능의 기원','뇌과학에서 AI의 출발점을 보기','교보 추천',recBooks),
 pick('클로드 잘하는 사람은 이렇게 AI 팀을 만듭니다','AI에 역할을 나눠 일을 맡기는 법','교보 베스트',recTech),
 pick('AI 2027 트렌드&활용백과','AI 도구와 업계 흐름을 한눈에','교보 베스트','https://store.kyobobook.co.kr/bestseller/online/daily/domestic/13',{author:'김덕진',query:'AI 2027 트렌드'}),
 pick('나는 AI와 공부한다','AI를 답안지 대신 학습 파트너로','교보 추천',recBooks),
 pick('바이브 코딩 도전기','아이디어를 실제 앱으로 옮긴 사례','교보 베스트','https://store.kyobobook.co.kr/category/domestic/330143/best'),
 pick('AI 시대의 데이터 패러독스','데이터가 많아도 쓸모가 다른 이유','도서관 인기',recLib,{author:'세스 니틴'}),
 pick('나의 첫 AI 에이전트','직접 만들며 에이전트의 작동 원리 익히기','교보 도서','https://search.kyobobook.co.kr/search?keyword=9791124309131',{isbn:'9791124309131'}),
 pick('AI가 두려운 당신에게','AI의 변화가 일에 미치는 영향','도서관 인기',recLib,{author:'배경훈',isbn:'9791175790704'}),
 ],
 [
 pick('혼모노','짧은 소설로 여러 세계를 맛보기','도서관 인기','https://mlib1.kostat.go.kr/statistics/popularloanList?category=823&dtf=20260910&dtt=20261209&newdays=90',{author:'성해나'}),
 pick('아코디언','천명관의 장편을 다시 읽고 싶을 때','도서관 인기',recNovel,{author:'천명관'}),
 pick('지푸라기 왕관을 쓴 여자','지금 주목받는 한국 장편','도서관 인기',recLib,{author:'박상영'}),
 pick('홍학의 자리','몰입되는 한국 미스터리가 필요할 때','도서관 인기','https://mlib1.kostat.go.kr/statistics/popularloanList?category=895.743&dtf=20260913&dtt=20261212&newdays=90',{author:'정해연'}),
 pick('파친코','세대를 건너 이어지는 가족 서사','도서관 인기',recLib,{author:'이민진'}),
 pick('단 한 번의 삶','짧게 나눠 읽기 좋은 삶의 에세이','도서관 인기',recLib,{author:'김영하'}),
 pick('곰탕','미래와 현재를 오가는 시간여행 소설','도서관 인기',recLib,{author:'김영탁'}),
 pick('달러구트 꿈 백화점','잠들기 전 가볍게 읽는 판타지','도서관 인기',recLib,{author:'이미예'}),
 pick('매스커레이드 나이트','한정된 공간에서 단서를 쫓는 추리','도서관 인기',recLib,{author:'히가시노 게이고'}),
 ],
 [
 pick('감자 감자 뿅','3세~ · 서로 다른 점을 자연스럽게 이야기하기','북스타트',recToddler25,{author:'재희'}),
 pick('낙엽 다이빙','3세~ · 나뭇잎을 다이빙 선수로 상상하기','북스타트',recToddler25,{author:'강은옥'}),
 pick('남매는 좋다','3세~ · 형제자매가 다투고 다시 노는 일상','북스타트',recToddler25,{author:'강효선'}),
 pick('내 걱정은 하지 마!','3세~ · 아픈 가족을 돌보는 마음','북스타트',recToddler25,{author:'이영림'}),
 pick('느티나무 언덕에 비가 내리면','3세~ · 비 오는 날 함께 읽기 좋은 그림','북스타트',recToddler25,{author:'허구'}),
 pick('미안해','3세~ · 발밑 작은 생명에 눈을 돌리기','북스타트',recToddler25,{author:'김병하'}),
 pick('숲속 재봉사의 옷장','3세~ · 계절에 따라 달라지는 자연물 찾기','북스타트',recToddler25,{author:'최향랑'}),
 pick('아빠와 호랑이 버스','3세~ · 아빠와 떠나는 상상 속 나들이','북스타트',recToddler25,{author:'국지승'}),
 pick('얼음땡','3세~ · 그림을 보며 교통 약속 찾아보기','북스타트',recToddler25,{author:'문명예'}),
 pick('간다 난다 달다','3세~ · 리듬 있게 따라 하는 말놀이','북스타트',recToddler,{author:'이서연'}),
 pick('별의 아이','유아 · 우주에서 지구를 상상해 보기','사서 추천',recChildren,{author:'클레어 A. 니볼라',isbn:'9788939572591'}),
 pick('새 친구 세 친구','유아 · 새 친구에 대해 이야기하기','사서 추천',recChildren,{author:'김유진'}),
 pick('100곰','3세~ · 그림 속 곰 찾고 숫자 세기','북스타트',recWonju),
 pick('이 선을 넘지 말아줄래?','3세~ · 서로의 선을 존중하는 이야기','북스타트',recWonju,{query:'이 선을 넘지 말아줄래'}),
 pick('가방을 열면','3세~ · 그림을 보고 꿈을 상상하기','북스타트',recToddler,{author:'이영림'}),
 pick('두두와 새 친구','3세~ · 서로 달라도 함께 노는 이야기','북스타트',recToddler,{author:'옥희진'}),
 pick('또드랑 할매와 호랑이','3세~ · 소리 내어 읽는 옛이야기','북스타트',recToddler,{author:'오호선'}),
 pick('모두 다 음악','3세~ · 주변 소리를 찾아보는 놀이','북스타트',recToddler,{author:'미란'}),
 pick('이런, 멋쟁이들!','3세~ · 곤충 좋아하는 아이에게','북스타트',recToddler,{author:'김유대',query:'이런 멋쟁이들'}),
 pick('목화씨','3세~ · 씨앗이 자라는 과정 관찰','북스타트',recToddler,{author:'조혜란'}),
 ],
 [
 pick('기차가 달려요','0~18개월 · 기차 소리를 내며 선과 모양 보기','북스타트',recBaby25,{author:'꼼꼼'}),
 pick('나비야 다 모여!','0~18개월 · 나비 날개로 여러 색 만나기','북스타트',recBaby25,{author:'석철원'}),
 pick('내가 안아 줄게','0~18개월 · 안아 주는 몸짓을 따라 하기','북스타트',recBaby25,{author:'송선옥'}),
 pick('노랑노랑 봄봄','0~18개월 · 병아리와 봄 그림 함께 보기','북스타트',recBaby25,{author:'최정선'}),
 pick('누가 숨었나?','0~18개월 · 그림 속 동물과 까꿍 놀이','북스타트',recBaby25,{author:'수수'}),
 pick('동글동글 동그라미책','0~18개월 · 접지를 펼쳐 동그라미 찾기','북스타트',recBaby25,{author:'이수연'}),
 pick('부릉부릉 누구 생일?','0~18개월 · 촛불을 후 불며 소리 놀이','북스타트',recBaby25,{author:'김정희'}),
 pick('아니야 아니야','0~18개월 · 동물과 옷 그림 함께 보기','북스타트',recBaby25,{author:'변가람'}),
 pick('열매가 톡!','0~18개월 · 열매와 잎의 여러 색 찾아보기','북스타트',recBaby25,{author:'김중석'}),
 pick('와! 무지개다!','0~18개월 · 빗소리와 겹친 색깔 즐기기','북스타트',recBaby25,{author:'문종훈'}),
 pick('나의 첫 그림책','0~18개월 · 흑백과 색을 번갈아 보기','북스타트',recBaby,{author:'가애'}),
 pick('찾았다! 우리 아기','0~18개월 · 까꿍으로 읽는 그림책','북스타트',recWonju,{query:'찾았다 우리 아기'}),
 pick('아빠랑 간질간질','0~18개월 · 읽으며 간질간질 놀이','북스타트',recWonju),
 pick('곰 공 콩','0~18개월 · 짧고 비슷한 소리 듣기','북스타트',recWonju),
 pick('먹으니까 좋다','0~18개월 · 밥 먹기 전 함께 볼 책','북스타트',recWonju),
 pick('내가 있어요','0~18개월 · 쭉 펼치는 아코디언 책','북스타트',recBaby,{author:'김효은'}),
 pick('몸을 쭉','0~18개월 · 몸짓과 소리를 함께','북스타트',recBaby,{author:'신혜영'}),
 pick('꽃아, 안녕!','0~18개월 · 꽃이 자라는 말놀이','북스타트',recBaby,{author:'꼼꼼',query:'꽃아 안녕'}),
 pick('뽀뽀','0~18개월 · 선명한 흑백을 보는 책','북스타트',recBaby,{author:'나윤지'}),
 pick('사과 냠냠','0~18개월 · 애벌레와 한 입씩 따라 읽기','북스타트',recBaby,{author:'송선옥'}),
 pick('방긋 웃어요','0~18개월 · 얼굴 표정을 보고 웃기','북스타트',recBaby,{author:'문종훈'}),
 ],
];

const recMD='https://store.kyobobook.co.kr/new/md/domestic';
const recToday='https://store.kyobobook.co.kr/today-book/domestic';
const recParent='https://store.kyobobook.co.kr/bestseller/online/weekly/domestic/07';
const recDrawing='https://store.kyobobook.co.kr/category/domestic/070511/best';
const recBookstartArchive='https://home.pen.go.kr/upload/gupolib/na/bbs_3893/ntt_814845/doc_88ebvbe27-c2v12-41vf3-bcv2d-8c99vbf19va42d_v3153.pdf';
const recNlkWinter='https://www.nl.go.kr/NL/contents/N50603000000.do?id=60134&schBcid=normal0302&schM=view';
const recNlkSpring='https://www.nl.go.kr/NL/contents/N50603000000.do?id=55209&schBcid=normal0302&schM=view';
const recNlkLoans='https://www.nl.go.kr/NL/contents/N50603000000.do?id=60018&schBcid=normal0302&schM=view';
const recNlk2025='https://librarian.nl.go.kr/LI/contents/L30301000000.do?id=55281&page=1&schBdcode=&schGroupCode=&schM=view&viewCount=9';
const batchBooks=(label,src,rows)=>rows.map(([theme,title,reason,author])=>pick(title,reason,label,src,{theme,...(author?{author}:{})}));

const varietyBooks=[
 [
 ...batchBooks('교보 MD',recMD+'/01',[
  ['소설','아우구스투스','로마 제정의 출발을 소설로 읽기'],['소설','춤을 추며, 말없이','동시대 한국소설을 한 권에서 만나기']]),
 ...batchBooks('교보 MD',recMD+'/23',[
  ['예술','모지스 할머니, 인생은 좋은 하루였어요','늦게 그림을 시작한 예술가의 삶'],['예술','비타협','사진으로 사회의 다른 단면 보기'],['역사·사회','나도 나그네','이주 경험으로 조선의 역사를 읽기']]),
 ...batchBooks('교보 MD',recMD,[
  ['인문','철학의 귀환','지금의 문제를 철학의 질문으로 보기'],['예술','베토벤의 손끝에서','베토벤을 들으며 같이 읽기'],['예술','대한민국 민중미술사','한국 근현대 사회를 그림으로 따라가기'],['역사·사회','슈퍼히어로는 누구의 세계를 구하는가','히어로 서사를 사회의 시선으로 읽기']]),
 ...batchBooks('교보 오늘의 선택',recToday,[['역사·사회','경계로 지은 집','이주와 소속을 당사자의 삶에서 보기']]),
 ...batchBooks('교보 큐레이션',recParent,[
  ['육아','부모의 불안이 아이의 일상이 되지 않게','아이를 대할 때 내 마음도 살펴보기'],['육아','오늘도 남의 집 육아에 맘이 흔들렸다면','다른 집과 비교하느라 지칠 때'],['육아','아이의 미래를 열어 주는 이야기의 힘','아이와 이야기 나누는 시간을 만들기'],['놀이','0~5세 성장 발달에 맞추는 놀이 육아','아이 발달에 맞는 놀이를 골라 보기']]),
 ...batchBooks('교보 큐레이션',recDrawing,[['놀이','아이가 좋아하는 가장 쉬운 그림 그리기','주말에 아이와 간단한 그림부터 그리기']]),
 ...batchBooks('교보 도서','https://ebook-product.kyobobook.co.kr/dig/epd/ebook/E000007827092',[['육아','부모 말하기 연습','훈육해야 할 때 꺼낼 말을 연습하기']]),
 ],
 [
 ...batchBooks('교보 MD',recMD+'/29',[
  ['뇌·건강','나는 어떻게 뇌를 늙게 하는가','뇌 건강과 일상 습관의 연결 고리'],['반도체','에피 38호: 칩, 세계를 이루는 작은 조각들','반도체를 산업과 기술 양쪽에서 보기'],['우주','지구와 우주 사이 거의 모든 것의 과학','지구에서 출발해 우주로 넓혀 읽기'],['생태','자연주의자','자연을 관찰해 온 과학자의 삶'],['우주','빅뱅 전쟁','우주의 시작을 둘러싼 이론과 논쟁'],['생태','아주 오래된 약속','나무의 시간으로 보는 자연']]),
 ...batchBooks('교보 오늘의 선택',recToday,[['뇌·건강','우리 안의 동물','동물행동학과 뇌과학으로 인간 바라보기']]),
 ...batchBooks('교보 베스트','https://store.kyobobook.co.kr/bestseller/total/annual/science',[['우주','코스모스','우주의 역사와 탐구의 역사를 함께','칼 세이건'],['우주','존재의 역사','우주에서 생명까지 큰 흐름을 한 권에']]),
 ...batchBooks('교보 도서','https://store.kyobobook.co.kr/person/detail/2013350101?pcMode=on',[['에너지','배터리 전쟁','리튬 자원과 배터리 공급망을 한눈에','루카스 베드나르스키']]),
 ...batchBooks('국립중앙도서관 사서 추천',recNlkWinter,[
  ['AI·로봇','피지컬 AI 메가 트렌드','AI가 로봇과 현실 공간으로 들어갈 때'],['생태','식물의 시간은 천천히 흐른다','식물의 생체시계와 생존 방식 살피기'],['기술·사회','문명의 뼈대','문명을 지탱하는 구조를 과학으로 보기'],['기술·사회','엔시티피케이션','편리했던 플랫폼이 불편해지는 구조']]),
 ...batchBooks('국립중앙도서관 사서 추천',recNlkSpring,[
  ['과학 탐구','미래를 여행하는 회의주의자를 위한 안내서','예측을 읽을 때 근거부터 따져 보기'],['생태','뒷마당 탐조 클럽','동네에서 새를 관찰하는 취미의 시작']]),
 ],
 [
 ...batchBooks('도서관 인기 대출',recNlkLoans,[
  ['한국 문학','소년이 온다','광주의 기억을 여러 사람의 목소리로','한강'],['역사 소설','작별하지 않는다','제주의 역사와 기억을 따라 읽기','한강'],
  ['마음·철학','내가 틀릴 수도 있습니다','마음이 급할 때 확신을 잠시 내려놓기','비욘 나티코 린데블라드'],['마음·철학','초역 부처의 말','짧은 문장으로 하루를 돌아보기']]),
 ...batchBooks('도서관 인기 대출',recNlk2025,[
  ['한국 문학','모순','가족의 선택을 통해 삶의 모순 읽기','양귀자'],['에세이','흰','흰 사물에서 기억과 상실을 떠올리기','한강']]),
 ...batchBooks('국립중앙도서관 사서 추천',recNlkWinter,[
  ['SF·판타지','구름 사람들','구름 위 사회에서 존엄의 문제 읽기'],['번역 문학','미츠','낯선 인물과 관계를 따라가는 소설'],
  ['인문','읽지 않는 사람들','AI 시대에 직접 읽는다는 것의 의미'],['인문','게임으로 철학하기','게임 속 선택을 철학 질문으로 이어 보기']]),
 ...batchBooks('국립중앙도서관 사서 추천',recNlkSpring,[
  ['번역 문학','구멍 난 세계','틈이 생긴 세계를 문학으로 들여다보기'],['번역 문학','영원을 향하여','긴 시간과 존재의 문제에 빠져보기'],['예술','고흐로 읽는 심리 수업','고흐의 그림에 기대어 마음 들여다보기'],
  ['인문','철학자 16인의 인생 수업','철학자의 삶으로 서로 다른 선택 비교하기'],['일·성장','나는 다시 나를 설계하기로 했다','일하는 방식과 다음 단계를 다시 생각할 때'],['사회','낯섦과 공존','서로 다른 사람이 함께 사는 방법 생각하기']]),
 ],
 batchBooks('북스타트 선정',recBookstartArchive,[
  ['일상','내 노란 신발','익숙한 물건으로 이야기 시작','재희'],['관계','넌 토끼가 아니야','서로 다른 점을 이야기하기','백승임'],['우리 동네','노란 길을 지켜 줘','그림 속 길을 함께 짚어 보기','박선영'],
  ['감정','눈물문어','눈물이 나는 기분 이야기','한연진'],['상상','다시는 낚시 안 해','다음 장에서 생길 일을 상상하기','윤여림'],['말놀이','달그락 탕','읽으며 소리 흉내 내기','이영림'],
  ['일상','당신의 가방 안에는?','내 가방 안에는 뭐가 있을지 말하기','이주미'],['관계','머리숱 많은 아이','저마다 다른 생김새 이야기','이덕화'],['말놀이','바나나 바나나','제목의 리듬을 따라 말하기','나승현'],
  ['자연','백 개의 꽃씨와 쥐','씨앗이 꽃이 되는 과정 이야기','이조호'],['상상','번개 열매','번개가 열매라면 어떤 맛일지 상상','이덕화'],['우리 동네','사자마트','마트에 빗대어 가게 놀이','김유'],
  ['가족','아빠가 주르륵','아빠와 함께 읽고 장면 따라 말하기','홍주연'],['우리 동네','안녕하세요? 우리 동네 사장님들','동네 가게를 떠올리며 읽기','박현주'],['상상','호랭떡집','호랑이와 떡으로 이야기 시작','서현'],
  ['자연','걷다 보면','산책 가기 전이나 다녀와서 읽기','이윤희'],['관계','공 좀 주워 주세요','도움을 청할 때 하는 말 나누기','차야다'],['자연','꽃들의 시간','꽃과 계절을 관찰하며 읽기','황상미'],
  ['동물','나는 사자','사자의 모습을 상상하며 읽기','경혜원'],['일상','나의 구석','집에서 좋아하는 공간 떠올리기','조오'],['관계','내 거야 다 내 거야','어떤 물건을 같이 쓰는지 이야기하기','노인경'],
  ['가족','놀이터에 간 아빠','놀이터 가기 전 함께 읽기','유진'],['자연','달빛 조각','달빛으로 다른 밤 풍경 상상하기','윤강미'],['동물','두더지의 여름','두더지가 보낸 여름을 함께 따라가기','김상근'],
  ['잠자리','곰 할머니의 잠 가게','잠자리에 들기 전 읽는 이야기','양선'],['상상','꽁꽁 사르르 비밀의 밤','겨울밤을 배경으로 상상을 이어 가기','노인경'],
 ]),
 batchBooks('북스타트 선정',recBookstartArchive,[
  ['소리','도도도 도착!','짧은 말의 리듬을 반복해 듣기','한얼'],['소리','랄랄라ㄱㄴㄷ','자음 모양을 보며 따라 말하기','고수'],['일상','맘마 먹자!','먹는 동작을 함께 흉내 내기','우주선'],
  ['모양·색','바퀴달린ㄱㄴㄷ','바퀴와 글자 모양 보기','조은수'],['일상','우리 나가 놀자','나들이 전에 한 장씩 보기','루시'],['동물','햇살이와 나비','나비를 손가락으로 따라가기','이재희'],
  ['관계','같이 놀까?','함께 놀이를 시작하는 말','이예숙'],['까꿍','누굴까?','다음 그림을 넘기기 전 맞혀 보기','혜영드로잉'],['까꿍','안녕 숲속 친구들','동물들과 까꿍 놀이','홍나리'],
  ['소리','야호, 비 온다! 123','빗소리와 숫자를 말해 보기','꼼꼼'],['몸놀이','여기에 주세요','주는 동작을 함께 해 보기','장선환'],['소리','오늘도 고고고!','따라 말하기 좋은 짧은 리듬','석철원'],
  ['잠자리','이불에 폭!','잠들기 전 이불을 덮으며 보기','한얼'],['일상','컵','가까이 있는 물건에 이름 붙이기','수아현'],['모양·색','그래, 어떤 색을 갖고 싶어?','손으로 색을 짚어 말하기','꼼꼼'],
  ['동물','누구 밥일까요?','어떤 동물의 밥인지 짐작하기','김은정'],['까꿍','누구네 아기야?','그림 속 아기 찾아보기','홍지니'],['까꿍','딩동! 누구지?','초인종 소리 내며 넘겨 보기','조영지'],
  ['모양·색','땅콩 동그라미','동그란 모양을 눈으로 따라가기','최윤혜'],['소리','또르르 당나귀','소리 나는 말을 들려주기','조은수'],['일상','바다 목욕탕','목욕 전에 한 장씩 보기','멜리'],
  ['표정','방긋, 안녕!','인사와 표정을 함께 따라 하기','가애'],['동물','아기 토끼의 생일 파티','토끼와 생일 장면 구경하기','박현종'],['소리','어디 가니?','짧은 질문을 주고받으며 읽기','정호선'],
  ['일상','장화 신는 날','비 오는 날에 꺼내 읽기','이승범'],['소리','주세요 주세요','짧은 말을 반복하며 읽기','신혜영'],['소리','퐁당','물에 빠지는 소리를 따라 하기','이주혜'],
  ['몸놀이','뛰어 보자 폴짝','움직임을 말로 옮겨 보기','김주현'],['일상','나가서 놀래','바깥에 나가기 전 읽기','이상교'],['표정','웃어요','그림 속 표정을 보며 같이 웃기','채상우'],
 ]),
];

// Old entries keep their source and receive a theme for round-robin selection.
const oldThemes=[
 [["육아",/아이|육아|아빠/],["소설",/소설|장편|서사|청파동|우화|판타지|한강/],["과학·일",/연구|협업|AI/]],
 [["AI·로봇",/인공지능|에이전트|클로드|AI/],["과학 탐구",/과학|뇌/],["기술·사회",/데이터|배포|쿠버네티스/]],
 [["미스터리",/추리|미스터리/],["에세이",/에세이|삶의/],["SF·판타지",/판타지|시간여행/]],
 [["관계",/친구|함께 노|서로|형제/],["자연",/씨앗|낙엽|식물|곤충|계절|우주/],["말놀이",/소리|말놀이|음악|리듬/],["가족",/아빠|가족/]],
 [["까꿍",/숨었|까꿍/],["모양·색",/모양|흑백|색|동그라미/],["소리",/리듬|소리/],["몸놀이",/몸짓|간질간질|안아/],["표정",/얼굴|웃어요/]],
];
const defaultThemes=['인문','일·성장','한국 문학','상상','일상'];
export const recommendationPools=baseRecommendationPools.map((pool,lane)=>[
 ...pool.map(book=>({...book,theme:oldThemes[lane].find(([,rule])=>rule.test(book.title+' '+book.reason))?.[0]||defaultThemes[lane]})),
 ...varietyBooks[lane]
]);

// Kept self-contained: this same tested function is injected into the browser.
export function selectRecommendationBatch(pools, history, count=4, random=Math.random){
 const key=book=>String(book.title).normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
 const seenThisRound=new Set();
 const prior=Array.isArray(history)?history:[];
 return pools.map((pool,lane)=>{
  const latest=Array.isArray(prior[0]?.[lane])?prior[0][lane]:[];
  const older=prior.slice(1).flatMap(row=>Array.isArray(row?.[lane])?row[lane]:[]);
  const themeCount=new Map(), sourceCount=new Map(), result=[];
  const items=pool.map(book=>({book, id:key(book), order:random()}));
  while(result.length<count){
   const ranked=items.filter(x=>!seenThisRound.has(x.id)).sort((a,b)=>{
    const age=x=>latest.includes(x.id)||latest.includes(x.book.isbn||x.book.title)?2:older.includes(x.id)||older.includes(x.book.isbn||x.book.title)?1:0;
    const weight=(map,x,k)=>map.get(x.book[k])||0;
    return age(a)-age(b)||weight(themeCount,a,'theme')-weight(themeCount,b,'theme')||weight(sourceCount,a,'label')-weight(sourceCount,b,'label')||a.order-b.order;
   });
   const first=ranked[0];if(!first)break;
   seenThisRound.add(first.id);result.push(first.book);
   for(const [map,k] of [[themeCount,'theme'],[sourceCount,'label']])map.set(first.book[k],(map.get(first.book[k])||0)+1);
  }
  return result;
 });
}
