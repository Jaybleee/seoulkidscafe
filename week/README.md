# 모바일 개발판 · /week/

기존 운영 /explore/와 main은 이 브랜치에서 건드리지 않습니다. 롤백 기준은 backup/pre-mobile-redesign-20261219 (6114e33). Python 정적 서버를 저장소 루트에서 시작하고 /week/로 접속합니다.

- 기존 data/kids_cafes.json, libraries.json, museums.json을 직접 읽습니다. 기존 seoulKidsMapFavorites와 동일한 ID/키를 사용하며, GitHub Pages의 같은 오리진에서 기존 즐겨찾기가 보입니다. 다른 오리진의 시연에서는 동기화하지 않습니다.
- 동작영어마루도서관: 동작문화재단 공식 시설 안내, 동작구통합도서관 문화프로그램, 공식 네이버 블로그·인스타그램·카카오톡. 앱 내 행사는 확인 시점 스냅샷이며, 종료 후 첫 화면에서 빠지고 최신 접수 상태는 공식 링크에서 확인합니다. 자동 수집·푸시·계정·예약 자동화는 이 단계에 포함되지 않습니다.
- 건물 좌표는 주소 위치(출입구 아님)이며, 분류·시설 데이터는 기존 저장소 자료를 사용합니다.
- 내장 지도는 [NAVER Maps JavaScript API v3](https://navermaps.github.io/maps.js.ncp/docs/tutorial-2-Getting-Started.html)만 사용합니다. NAVER Cloud Platform Console → Maps → Application에서 **Dynamic Map**을 선택하고, 웹 서비스 URL을 `https://jaybleee.github.io`로 등록합니다(`/seoulkidscafe/week/` 경로 미포함). 발급 후 `config.mjs`의 `NAVER_MAP_CLIENT_ID`에 공개용 브라우저 Client ID만 입력하세요. Client Secret과 기타 비밀 키는 코드·GitHub·채팅에 넣지 않습니다. 인증이나 네트워크가 실패하거나 설정이 비어 있으면 지도 없이 검색·필터·저장과 장소별 네이버지도 링크를 사용할 수 있습니다. 별도 미리보기 도메인은 NCP에 추가 등록하기 전 내장 지도에서 인증되지 않을 수 있습니다.
- 테스트: node --test week/*.test.mjs

### 프로그램 피드

- 공식 공개 [서울형 키즈카페 프로그램 예약](https://umppa.seoul.go.kr/icare/user/kidsCafeProgrm/BD_selectKidsCafeProgrmList.do)과 [동작구 통합도서관 문화프로그램](https://lib.dongjak.go.kr/dj/module/teach/index.do?menu_idx=32)을 읽습니다. 일반 카페 회차는 행사로 취급하지 않습니다. 정해진 시각이 없는 공지에 임의 시각을 표시하지 않습니다.
- 키즈카페는 최근 700개 공지를 살펴보고 종료한 행사를 숨깁니다. 정확하게 매칭되지 않는 기관은 장소 이름과 원문을 ‘전체’에서만 보여 줍니다. [서울문화포털](https://culture.seoul.go.kr/culture/culture/cultureEvent/list.do?menuNo=200110)도 45일치 행사 공지를 검색하고, 장소명이 명확히 일치하는 다른 도서관·박물관을 연결합니다. 개별 기관 공지, 이미지에만 있는 행사 등의 누락이 있을 수 있습니다. 지원하지 않는 장소에는 공식 안내를 표시합니다.
- `python3 -B week/collect_programs.py` 로 스냅샷을 생성합니다. 자동 갱신을 연결할 경우 `program-feed` 브랜치의 JSON만 갱신합니다. Pages 전체를 다시 배포하거나 API 키/로그인 정보를 쓰지 않습니다. 오류가 난 출처는 마지막 정상 데이터를 유지합니다. 브라우저에서 원격 스냅샷을 못 읽으면 배포에 포함된 스냅샷으로 표시합니다.

### 동작구와 인접 지역 확대

- 지역 모아보기: 동작·영등포·관악·서초·용산. 구별 공식 도서관 일정, 서울형 키즈카페 전용 프로그램 및 지점 공지, 네이버의 공식 공개 RSS를 하루 두 번(한국시간 09:17 / 18:17 기준, GitHub 실행 대기 가능) 확인합니다.
- 일시를 확인한 건만 일정으로 분리하고, 글 제목·게시일·출처만 검증된 회차는 ‘공식 공지 원문’으로 제공합니다. 공개 자동 조회가 확인되지 않은 기관 인스타그램은 공식 링크로 연결합니다. 포스터 전용 일정은 별도 검증 후 보완합니다.
- 한국시간으로 검증하며 최근 공지 위주로 적정 요청량만 사용합니다. 그 이유로 모든 공지나 신청 가능 상태를 보증할 수 없습니다. GitHub Actions는 공개 데이터 브랜치의 JSON만 갱신합니다.
