import {plain,attr} from './catalog.js';
const kySearch='https://search.kyobobook.co.kr/search?keyword=';
const kyProduct='https://product.kyobobook.co.kr/detail/';
// Show a complete relevant sentence, not a chopped leading fragment. Cap total
// displayed quotation from either provider to 25 words per book.
function kyExcerpt(text,max,kind='intro'){
 const clean=plain(text);
 if(!clean)return '';
 const candidates=(clean.match(/[^。.!?！？]+(?:[。.!?！？]+(?=\s|$)|$)/g)||[]).map(x=>x.trim());
 const wanted=kind==='author'?/공부|전공|지었|그렸|썼|쓰고|출간|활동|연구|재직|수상|작가|교수/:/이야기|그린|다룬|과정|주인공|담아|설명|풀어|따라|살펴|전한|소개|탐구|작품/;
 const valid=candidates.map(v=>({v,words:v.split(/\s+/).filter(Boolean).length})).filter(({v,words})=>words>=(kind==='toc'?1:4)&&words<=max&&v.length<=160&&!/이 책이 속한 분야|^(?:이 책의 분류|국내도서 >|책소개$|목차$)|…|\.\.\.$/.test(v));
 const score=({v,words})=>Number(wanted.test(v))*10+Math.min(words,12)-Number(/출간되었|출간됐다|독자 여러분|강력 추천|재미있어!$/.test(v))*20;
 valid.sort((a,b)=>score(b)-score(a));
 return valid[0]?.v||'';
}
function kyDiv(html,id){
 const opening=new RegExp('<(div|section)\\b[^>]*\\bid=["\']'+id+'["\'][^>]*>','i').exec(html);if(!opening)return '';
 const kind=opening[1], offset=opening.index+opening[0].length, token=new RegExp('</?'+kind+'\\b[^>]*>','gi');let match,depth=1;token.lastIndex=offset;
 while((match=token.exec(html))){depth+=match[0][1]==='/'?-1:1;if(!depth)return html.slice(offset,match.index)}
 return ''
}
function kyCover(value){
 try{const u=new URL(value,'https://contents.kyobobook.co.kr');return u.protocol==='https:'&&u.hostname==='contents.kyobobook.co.kr'&&u.pathname.startsWith('/sih/fit-in/')&&/\/pdt\//.test(u.pathname)?u.href:''}catch{return ''}
}
function kyImages(html){
 const tags=[...html.matchAll(/<img\b[^>]*>/gi)].map(m=>m[0]);
 const front=tags.find(t=>attr(t,'alt').includes('대표 이미지'));
 const side=tags.find(t=>/책등|측면|입체/.test(attr(t,'alt'))&&kyCover(attr(t,'src')||attr(t,'data-src')));
 return {cover:front?kyCover(attr(front,'src')||attr(front,'data-src')):'',side:side?kyCover(attr(side,'src')||attr(side,'data-src')):''};
}
function kyItems(html){
 const blocks=html.split(/<li\b[^>]*class="prod_item(?:\s[^"]*)?"[^>]*>/i).slice(1), items=[];
 for(const s of blocks.slice(0,20)){
  const tag=s.match(/<input\b[^>]*class="[^"]*result_checkbox[^"]*"[^>]*>/i)?.[0];if(!tag)continue;
  const id=attr(tag,'data-pid'),isbn=attr(tag,'data-bid');
  if(!/^S\d{12}$/.test(id)||!/^97[89]\d{10}$/.test(isbn)||attr(tag,'data-code')!=='KOR'||attr(tag,'data-prhb-age')==='1')continue;
  const publisher=plain(s.match(/<div\b[^>]*class="prod_publish"[^>]*>[\s\S]*?<a[^>]*>([\s\S]*?)<\/a>/i)?.[1]);
  const rating=Number(plain(s.match(/<span[^>]*class="[^"]*\breview_klover_text\b[^"]*"[^>]*>([\s\S]*?)<\/span>/i)?.[1])),countText=s.match(/class="review_desc"[^>]*>\s*\(([\d,]+)\)/i)?.[1];
  const author=plain(s.match(/<a\b[^>]*class="author rep"[^>]*>([\s\S]*?)<\/a>/i)?.[1]);
  const title=plain(attr(tag,'data-name'));if(!title)continue;
  const date=plain(s.match(/<span[^>]*class="date"[^>]*>([\s\S]*?)<\/span>/i)?.[1]);
  const cover=[...s.matchAll(/<img\b[^>]*>/gi)].map(m=>kyCover(attr(m[0],'src')||attr(m[0],'data-src'))).find(v=>{if(!v)return false;return new URL(v).pathname.includes('/'+isbn)})||'';
  items.push({id,isbn,title,author,publisher,cover,year:date.match(/^\d{4}/)?.[0]||'',rating:rating>0&&rating<=10?rating:null,reviewCount:countText?Number(countText.replaceAll(',','')):null,url:kyProduct+id});
 }
 return items
}
function kyRead(html,item){
 const schemas=[...html.matchAll(/<script\b[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)].flatMap(m=>{try{const t=JSON.parse(m[1]);return t['@graph']||[t]}catch{return []}});
 const b=schemas.find(x=>x?.['@type']==='Book'&&x.isbn===item.isbn);
 if(!b)return item;
 const src=kyDiv(html,'bookDescription'); const intro=kyExcerpt(plain(src).length>8?src:b.description||kyDiv(html,'bookSimpleIntro'),12);
 const publisherWrap=kyDiv(html,'publisherReview'),tocWrap=kyDiv(html,'productComposition'),authorWrap=kyDiv(html,'authorInfo');
 function extractBlock(raw, label,limit,kind){
  const copy=raw.match(/<h[2-4][^>]*>([\s\S]*?)<\/h[2-4]>([\s\S]*)/i);
  if(!copy||!new RegExp(label).test(plain(copy[1])))return '';
  return kyExcerpt(copy[2],limit,kind)
 }
 const author=typeof b.author?.name==='string'?b.author.name:item.author;
 const rating=Number(b.aggregateRating?.ratingValue),reviews=Number(b.aggregateRating?.ratingCount);
 return {...item,...kyImages(html),title:b.name,author,publisher:b.publisher?.name||item.publisher,year:b.workExample?.[0]?.datePublished?.slice(0,4)||'',rating:rating>0&&rating<=10?rating:item.rating,reviewCount:Number.isFinite(reviews)?reviews:item.reviewCount,intro, publisherNote:intro?'':extractBlock(publisherWrap,'출판사',12), toc:extractBlock(tocWrap,'목차',4,'toc'), authorNote:extractBlock(authorWrap,'작가|저자',9,'author'),excerpts:true};
}
async function kyFetch(url,ms){
 const abort=new AbortController(), timer=setTimeout(()=>abort.abort(),ms);
 try{const r=await fetch(url,{redirect:'manual',headers:{accept:'text/html'},signal:abort.signal});if(!r.ok||!r.headers.get('content-type')?.includes('text/html'))throw Error('kyobo upstream');return await r.text()}finally{clearTimeout(timer)}
}
// Hand-reviewed work summaries for the two supported examples. The notes do not supply live ratings or proof of same-pagination print contents.
const aiBookSource='https://www.hanbit.co.kr/books/B3749417541?code=B3749417541';
const aiImageRoot='https://bnk.kpipa.or.kr/files/onix/2026/07/07/';
const kyVerifiedExtras={
 '9788947529877':{
  source:'https://bp.hankyung.com/books/view/800',sourceLabel:'한경BP 책 소개 바탕 요약',originalLabel:'출판사 책 소개 원문',
  intro:'이미 있는 시장에서 더 잘 경쟁할 것인지, 지금까지 없던 가치로 새 시장을 만들 것인지 묻는 책입니다. 구글과 항공사의 수익 구조를 비교하고, 테슬라 사례에서는 기술뿐 아니라 시장 진입과 판매 방식도 맞아떨어져야 한다고 설명합니다. 창업 절차를 알려주는 매뉴얼보다는 제품이 어디에서 남다른 가치를 만드는지 점검하는 관점에 가깝습니다.',
  authorNote:'피터 틸은 페이팔 공동창업자이자 투자자입니다. 블레이크 매스터스는 스탠퍼드에서 틸의 창업 강의를 듣고 공개한 노트를 바탕으로 이 책을 함께 썼습니다.'
 },
 '9791157849086':{
  source:'https://bnk.kpipa.or.kr/home/v3/addition/adiPromoMetaDataView01/seq_20261102091429753026',sourceLabel:'출판유통통합전산망·출판사 자료 바탕 요약',
  intro:'AI를 도입해도 일이 빨라지지 않는 조직이라면 도구부터 바꾸기보다 보고와 승인 절차를 살펴봐야 한다는 데서 출발합니다. 담당자가 바뀌어도 의사결정의 맥락이 남도록 기록하는 법부터 전력망·반도체·배터리·AI를 함께 보는 산업 전략까지 다룹니다. 도구 사용법을 배우기보다 일하는 방식과 제도를 어떻게 바꿀지 고민할 때 읽기 좋습니다.',
  authorNote:'박태웅은 KTH와 엠파스 등에서 일했고, 녹서포럼에서 기술과 사회에 관한 토론에 참여해 왔습니다. 『눈 떠보니 선진국』과 『박태웅의 AI 강의』 시리즈를 썼습니다.'
 },

 '9788965968603':{
  source:'https://kobic.net/book/bookInfo/view.do?isbn=9788965968603',sourceLabel:'흐름출판 책 소개 바탕 요약',
  intro:'과학을 믿는다는 건 지금의 정답을 고수하는 일이 아니라, 더 나은 증거가 나오면 판단을 바꿀 준비를 하는 일이라고 설명하는 산문집입니다. 지구의 둘레를 재는 방법과 전기 연구의 역사 같은 사례에서 출발해 기후변화와 AI처럼 과학만으로 결론 내리기 어려운 문제로 나아갑니다. 실험과 관찰에서 무엇을 믿을 수 있고, 무엇을 아직 모르는지 구분하는 태도를 생각하게 합니다.',
  authorNote:'장하석은 케임브리지대학교에서 과학의 역사와 철학을 연구합니다. 온도를 믿을 만하게 잰다는 것이 무엇인지 추적한 『온도계의 철학』으로 러커토시상을 받았습니다.'
 },
 '9791141691370':{
  source:'https://munhak.com/bookAndAuthor/books/detail/10975',sourceLabel:'문학동네·포천시립도서관 자료 바탕 요약',
  intro:'도쿄 외곽 무사시사카이로 옮겨 간 가호는 개미핥기의 부탁을 받아들이면서 뜻밖의 거래에 연루됩니다. 구체적인 도시 풍경에 환상적인 사건이 섞이고, 가호가 낯선 상황을 자기 방식으로 지나가는 과정을 따라갑니다. 사건의 반전보다는 일상과 환상이 만나는 분위기, 인물의 변화를 읽고 싶을 때 잘 맞는 장편입니다.',
  authorNote:'무라카미 하루키는 『노르웨이의 숲』과 『도시와 그 불확실한 벽』을 쓴 일본 소설가입니다. 이 한국어판은 홍은주가 옮겼습니다.'
 },
 '9788936429249':{
  source:'https://www.changbi.com/BookDetail?bookid=4363',sourceLabel:'창비 책 소개 바탕 요약',originalLabel:'출판사 책 소개 원문',
  intro:'코끼리 두두는 물놀이터에서 코가 짧은 모모와 귀가 큰 둠바를 만납니다. 처음부터 자연스럽게 어울리는 건 아니지만, 서로 다른 몸으로 물놀이를 하는 동안 각자에게 재미있는 방식이 있다는 걸 발견합니다. 아이와 읽으며 처음 본 친구에게 어떻게 같이 놀자고 말할지, 몸이 다르면 놀이를 어떻게 바꿀 수 있을지 이야기해 보기 좋습니다.',
  authorNote:'옥희진은 그림책에 글과 그림을 함께 담는 작가입니다. 『너에게』를 쓰고 그렸으며, 이 책에서 들을 수 있는 코끼리 노래의 가사도 썼습니다.'
 },
 '9788936429188':{
  source:'https://www.changbi.com/BookDetail?bookid=4346',sourceLabel:'창비 책 소개 바탕 요약',originalLabel:'출판사 책 소개 원문',
  intro:'숲속 재봉사의 옷장을 열면 계절마다 다른 옷과 놀이가 펼쳐집니다. 꽃잎과 씨앗 꼬투리 같은 자연물이 옷과 가구가 된 장면을 사진으로 들여다볼 수 있습니다. 이야기를 따라간 뒤 산책에서 주운 나뭇잎으로 우리만의 옷을 꾸며보기에도 좋은 그림책입니다.',
  authorNote:'최향랑은 씨앗과 꽃잎 같은 자연물로 장면을 만들고 직접 촬영하는 그림책 작가입니다. 『숲속 재봉사』와 『숲속 재봉사와 털뭉치 괴물』을 쓰고 그렸습니다.',
  authorSource:'https://www.changbi.com/authorDetail?authorid=2869'
 },
 '9791168630536':{
  source:'https://dl.nanet.go.kr/detail/MONO12024000022302',sourceLabel:'국회도서관 소장 자료 바탕 요약',originalLabel:'책 소개 원문',
  intro:'준우는 유치원에 가는 길에 아빠와 친구들의 가방이 궁금해집니다. 가방을 열면 물건이 나오지만, 접힌 면을 한 겹 더 넘기면 그 사람만의 상상 세계가 펼쳐집니다. 함께 읽을 때는 가방의 주인이 무엇을 꿈꾸는지 아이와 먼저 맞혀 봐도 재미있습니다.',
  authorNote:'이영림은 글과 그림을 함께 작업하는 그림책 작가입니다. 『내 걱정은 하지 마!』에서도 아이의 눈으로 가족의 하루를 바라봤습니다.'
 },
 '9791169811842':{
  source:'https://www.sakyejul.net/bbs/m/publishing_data_view.php?ep=ep993587793575e55ff04653&gp=all&item=B2752&type=publishing',sourceLabel:'사계절 책 소개 바탕 요약',originalLabel:'출판사 책 소개 원문',
  intro:'주인공이 도시와 숲을 지나는 동안 차가 지나가는 소리와 잎이 바람에 흔들리는 소리가 하나씩 눈에 들어옵니다. 가느다란 펜 선과 노란색이 중심인 그림을 보며 장면마다 어떤 소리가 날지 아이와 흉내 낼 수 있습니다. 책을 덮고 집 밖에서 들리는 소리를 차례로 찾아보는 놀이로 이어가기 좋습니다.',
  authorNote:'미란은 시각디자인을 공부하고 광고 일을 거쳐 그림책을 만들고 있습니다. 『구멍과 나』도 쓰고 그렸습니다.'
 },
 '9788943317928':{
  source:'https://bookstart.org/bbs/content.php?co_id=book_start',sourceLabel:'북스타트·미감도서관 도서 정보 바탕 요약',originalLabel:'북스타트 도서 소개',
  intro:'흑백 쪽에는 아기가 처음 만나는 세상이, 색이 있는 쪽에는 동물 친구들이 담겨 있습니다. 또렷한 윤곽을 한 장씩 보여주거나, 아코디언처럼 펼쳐 놓고 아기의 시선이 머문 그림에 말을 붙여볼 수 있습니다. 긴 이야기를 따라가기보다 얼굴과 모양을 함께 보는 첫 책입니다.',
  authorNote:'가애는 콜라주 작업을 하는 그림책 작가입니다. 이 책에서는 단순한 모양과 뚜렷한 색 대비를 써서 아기와 함께 볼 장면을 만들었습니다.'
 },
 '9791195463886':{
  author:'린다 힐 · 그레그 브랜도 · 에밀리 트루러브 · 켄트 라인백',publisher:'북스톤',year:'2016',
  source:'https://library.krihs.re.kr/s/10110/contents/5934099',
  sourceLabel:'국토연구원 도서관 · 한국어판 차례 / 하버드비즈니스리뷰 프레스 · 원서',
  introSource:'https://store.hbr.org/product/collective-genius-the-art-and-practice-of-leading-innovation/13296',
  introSourceLabel:'원서 출판사 책 소개',
  tocSourceLabel:'한국어판 전체 목차와 쪽수',
  intro:[
   '이 책은 혁신을 이끄는 리더가 가장 먼저 답을 제시해야 한다는 통념에 도전합니다. 여러 나라의 조직을 살펴보며, 서로 다른 전문성을 지닌 사람들이 불확실한 문제를 함께 푸는 환경을 리더가 어떻게 만들 수 있는지 설명합니다.',
   '저자들이 강조하는 출발점은 공동의 목적과 행동 규칙입니다. 목표는 공유하되 해결책까지 미리 정하지 않아야, 현장에서 나온 다른 의견이 토론에 올라올 수 있습니다. 반대 의견을 개인에 대한 공격으로 받아들이지 않고, 아이디어를 검증할 자료로 쓰는 것이 중요합니다.',
   '책의 중반은 세 가지 역량을 사례로 설명합니다. 관점 차이를 드러내고 토론하기, 작은 실험을 반복하며 배우기, 서로 충돌하는 제안에서 쓸 만한 요소를 결합하기입니다. 후반부는 이를 조직 밖 파트너와 협력하거나 다음 세대의 리더를 키우는 문제로 넓힙니다.'
  ].join('\n\n'),
  authorNote:'린다 힐은 하버드경영대학원에서 리더십을 연구합니다. 그레그 브랜도는 픽사와 디즈니에서 기술 조직을 이끌었고, 에밀리 트루러브는 조직과 혁신을 연구했습니다. 켄트 라인백은 힐과 함께 경영과 리더십에 관한 책을 쓴 공동저자입니다. 한국어판은 이은주가 옮겼습니다.',
  toc:[
   '들어가며 · 리더가 직접 혁신하기보다 팀이 혁신할 조건 만들기',
   '1부 · 개인의 재능을 팀의 역량으로',
   '01 뛰어난 개인의 합보다 강한 조직을 만드는 조건',
   '02 관점 차이와 시행착오를 협업의 자원으로 쓰기',
   '03 현장 구성원이 먼저 움직이고 리더는 그 과정을 지원하기',
   '2부 · 팀이 혁신하고 싶게 만드는 환경',
   '04 부서와 지역을 묶는 공동의 목적 정하기',
   '05 공유하는 가치와 일하는 규칙을 구체화하기',
   '3부 · 조직이 혁신을 반복하는 방법',
   '06 이견을 안전하게 말하고 토론의 질을 높이기',
   '07 작은 실험으로 배우고 다음 시도를 조정하기',
   '08 양자택일 대신 상충하는 아이디어를 결합하기',
   '4부 · 혁신을 조직 밖과 다음 세대로',
   '09 경쟁자와 다른 조직까지 아우르는 협력 생태계 만들기',
   '10 잠재적 리더가 성장할 기회와 환경 만들기',
   '마치며 · 리더가 자기 방식과 판단을 되돌아보는 이유'
  ].join('\n'),tocLabel:'차례 요약 · 10개 장'
 },
 '9791175790704':{
  source:aiBookSource,sourceLabel:'한빛미디어 · 소개와 차례 요약 / 출판유통통합전산망 · 이미지',
  cover:aiImageRoot+'s_20260707113041-1769067787608419547.jpg',
  side:aiImageRoot+'s_20260707113240-5383637229037568611.png',sideLabel:'책등이 보이는 입체 표지',
  intro:'배경훈과 과학기술정보통신부가 AI를 어디서부터 이해하고 써야 할지 고민하는 독자에게 14가지 질문으로 답합니다. 자녀에게 AI를 가르치는 법부터 직장에서 AI 에이전트와 일하는 법, 창업, 회사 자료를 다룰 때 지켜야 할 원칙까지 생활 속 사례로 설명합니다. 이어 한국이 자체 AI 생태계에 투자하는 이유와 정보 격차·딥페이크·개인정보 문제를 살펴보고, 제조·의료·공공서비스 등에서 AI가 개인과 사회를 어떻게 바꿀지 짚습니다.',
  toc:[
   '프롤로그 · AI 개발 현장에서 정책 현장으로',
   '1부 · AI 시대를 준비하는 법',
   '01 자녀의 AI 교육과 질문하는 힘',
   '02 직장에서 AI 에이전트와 일하기',
   '03 작은 팀과 1인 창업의 기회',
   '2부 · 한국의 AI 전략',
   '04 회사 자료를 다룰 때 필요한 보안과 책임',
   '05 반도체·GPU·전력과 국제 경쟁',
   '06 한국어와 국내 현실에 맞는 독자 AI',
   '3부 · 편리함 뒤에 놓인 위험',
   '07 AI 접근성 차이와 새로운 불평등',
   '08 딥페이크와 허위정보를 구별하는 법',
   '09 개인정보와 사이버 보안',
   '4부 · 생활과 산업에 들어오는 AI',
   '10 제조 현장의 피지컬 AI와 일자리 변화',
   '11 진단·수술·신약 개발을 돕는 의료 AI',
   '12 공공서비스에서 체감하는 AI 투자',
   '13 국방·농업·돌봄·교통·금융의 변화',
   '14 5년 뒤 AI와 함께하는 일상',
   '에필로그 · AI를 이해하며 두려움을 줄이기'
  ].join('\n'),tocLabel:'차례 요약 · 14개 장',
 },

 '9788939572591':{source:'https://nlcy.go.kr/NLCY/contents/C10600000000.do?schBdcode=_nlcy_normal0801',sourceLabel:'국립어린이청소년도서관 사서 추천 및 원출판사 작가 소개',intro:'먼 우주에서 지구를 바라보던 별 아이는 그곳에서 사람으로 살아 보기로 합니다. 별 아이의 여정을 따라가며 삶에 찾아오는 기쁨과 슬픔을 함께 생각해 보는 그림책입니다.',authorNote:'클레어 A. 니볼라는 글을 쓰고 그림도 그리는 그림책 작가입니다. 바다를 탐구한 Life in the Ocean과 왕가리 마타이를 다룬 Planting the Trees of Kenya를 썼습니다.'},
 '9788936434595':{source:'https://ebook-product.kyobobook.co.kr/dig/epd/ebook/E000003088592',sourceLabel:'교보eBook 개정판 · 작품 정보',intro:'영혜가 육식을 거부하기 시작하면서 가족과 충돌합니다. 남편·형부·언니가 바라본 영혜의 이야기가 세 편의 연작으로 이어집니다.',toc:'수록작: 채식주의자 · 몽고반점 · 나무 불꽃',authorNote:'한강은 『소년이 온다』와 『작별하지 않는다』 등을 썼습니다. 『채식주의자』 영어판은 2016년 인터내셔널 부커상을 받았습니다.'},
 '9791161571188':{source:'https://ebook-product.kyobobook.co.kr/dig/epd/ebook/E000002940137',sourceLabel:'교보eBook 1권 · 작품 정보',intro:'서울역에서 지내던 독고가 지갑을 주워준 인연으로 청파동 편의점에서 일하게 됩니다. 야간 근무를 하며 만나는 동네 사람들의 사연을 그린 소설입니다.',toc:'목차 일부: 산해진미 도시락 · 삼각김밥의 용도 · 원 플러스 원',authorNote:'김호연은 2013년 『망원동 브라더스』로 세계문학상 우수상을 받았습니다. 『불편한 편의점』은 그의 다섯 번째 장편소설입니다.'}
};
const kyBasicCache=new Map(),kyDetailCache=new Map();
function kyMemo(cache,key,value,ttl){
 if(value!==undefined){if(cache.size>=120)cache.delete(cache.keys().next().value);cache.set(key,{value,expires:Date.now()+ttl});return value}
 const hit=cache.get(key);if(hit?.expires>Date.now())return hit.value;
}
function kyKey(s){return String(s||'').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'')}
function kyBase(s){return s.replace(/\([^()]*(?:에디션|개정판|일반판|보급판|양장)[^()]*\)\s*$/i,'').trim()}
const kyKnownEditions=[
 {id:'S000001962601',isbn:'9791195463886',title:'혁신의 설계자',author:'린다 힐',publisher:'북스톤',year:'2016'},
 {id:'S000220466593',isbn:'9791175790704',title:'AI가 두려운 당신에게',author:'배경훈 · 과학기술정보통신부',publisher:'한빛미디어',year:'2026'},
 {id:'S000220511653',isbn:'9788939572591',title:'별의 아이',author:'클레어 A. 니볼라',publisher:'대교',year:'2026'}
];
function kyKnown(q){
 const item=kyKnownEditions.find(x=>x.isbn===q||kyKey(x.title)===kyKey(q));
 return item?{...item,url:kyProduct+item.id,...kyVerifiedExtras[item.isbn]}:null;
}
export async function kyoboBasic(q){
 const cacheKey=q.trim().toLowerCase(), cached=kyMemo(kyBasicCache,cacheKey);
 if(cached!==undefined)return cached;
 let html;try{html=await kyFetch(kySearch+encodeURIComponent(q),10500)}catch(e){const safe=kyKnown(q);if(safe)return safe;throw e}const items=kyItems(html);
 const item=/^97[89]\d{10}$/.test(q)?items.find(b=>b.isbn===q):items.find(b=>kyKey(b.title)===kyKey(q))||items.find(b=>kyKey(kyBase(b.title))===kyKey(q));
 if(!item)return kyKnown(q);
 return kyMemo(kyBasicCache,cacheKey,{...item,...(kyVerifiedExtras[item.isbn]||{})},600000);
}
export async function kyoboDetail(id,isbn){
 if(!/^S\d{12}$/.test(id)||!/^97[89]\d{10}$/.test(isbn))throw Error('invalid');
 const key=id+':'+isbn, cached=kyMemo(kyDetailCache,key);if(cached!==undefined)return cached;
 const start={id,isbn,url:kyProduct+id}, read=kyRead(await kyFetch(start.url,21000),start);
 if(read===start)return null;
 return kyMemo(kyDetailCache,key,read,3600000);
}
const kobicCache=new Map();
export async function publisherBook(isbn){
 if(!/^97[89]\d{10}$/.test(isbn))throw Error('invalid');
 const cached=kyMemo(kobicCache,isbn);if(cached!==undefined)return cached;
 const source='https://kobic.net/book/bookInfo/view.do?isbn='+isbn, reviewed=kyVerifiedExtras[isbn];
 let html;try{html=await kyFetch(source,14500)}catch(e){if(reviewed)return {isbn,...reviewed,reviewed:true};throw e}

 // Query echo in an OG URL is not proof: check the ISBN printed in the bibliographic record.
 const actual=html.match(/<div[^>]*class="item-title"[^>]*>\s*ISBN\s*<\/div>\s*<div[^>]*class="item-des"[^>]*>\s*([0-9]{13})/i)?.[1]
  ||html.match(/<div\b[^>]*>\s*ISBN\s*<\/div>\s*<div[^>]*class="item-des"[^>]*>\s*([0-9]{13})/i)?.[1];
 if(actual!==isbn)return reviewed?{isbn,...reviewed,reviewed:true}:null;
 function block(label){
  const first=new RegExp('<h2[^>]*>\\s*'+label+'\\s*<\/h2>\\s*<div[^>]*class="intro-con[^"]*"[^>]*>([\\s\\S]*?)<button\\b','i').exec(html);
  return first?.[1]||'';
 }
 const record=html.split('class="book-name"')[1]?.split('class="intro-box"')[0]||'';
 const title=plain(record.split('</div>')[0]?.replace(/<p\b[^>]*>[\s\S]*?<\/p>/gi,'').replace(/^\s*>/,''));
 const author=plain(record.match(/<span class="author">([\s\S]*?)<\/span>/i)?.[1]);
 const year=record.match(/<em>발행일<\/em>\s*:\s*(\d{4})/i)?.[1]||'';
 const publisher=plain(html.match(/<div class="item-name">출판사<\/div>\s*<div[^>]*>([\s\S]*?)<\/div>/i)?.[1]);
 const intro=kyExcerpt(block('도서소개')||block('출판사서평'),12),authorNote=kyExcerpt(block('저자소개'),9,'author'),toc=kyExcerpt(block('목차'),4,'toc');
 const img=html.match(/<img\b[^>]*src=["'](\/bookImage\/book\/coverImg\/\d{6}\/[^"']+)["'][^>]*>/i)?.[1];
 const cover=img&&img.split('/').at(-1).startsWith(isbn)?'https://kobic.net'+img:'';
 if(!reviewed&&!title&&!intro&&!authorNote&&!toc&&!cover&&!block('도서소개')&&!block('목차')&&!block('저자소개'))return null;
 return kyMemo(kobicCache,isbn,{isbn,title,author,publisher,year,intro,authorNote,toc,cover,source,excerpts:true,sourceLabel:'한국도서출판정보센터(KOBIC) · 출판사 제공',...reviewed,reviewed:Boolean(reviewed)},86400000);
}
export async function kyoboBook(q){
 const item=await kyoboBasic(q);if(!item||kyVerifiedExtras[item.isbn])return item;
 try{const detail=await kyoboDetail(item.id,item.isbn);return detail?Object.fromEntries(Object.entries({...item,...Object.fromEntries(Object.entries(detail).filter(([,v])=>v!==undefined&&v!==null&&v!==''))})):item}catch{return item}
}
