# 모바일 개발판 · /week/

기존 운영 /explore/와 main은 이 브랜치에서 건드리지 않습니다. 롤백 기준은 backup/pre-mobile-redesign-20261219 (6114e33). Python 정적 서버를 저장소 루트에서 시작하고 /week/로 접속합니다.

- 기존 data/kids_cafes.json, libraries.json, museums.json을 직접 읽습니다. 기존 seoulKidsMapFavorites와 동일한 ID/키를 사용하며, GitHub Pages의 같은 오리진에서 기존 즐겨찾기가 보입니다. 다른 오리진의 시연에서는 동기화하지 않습니다.
- 동작영어마루도서관: 동작문화재단 공식 시설 안내, 동작구통합도서관 문화프로그램, 공식 네이버 블로그·인스타그램·카카오톡. 앱 내 행사는 확인 시점 스냅샷이며, 종료 후 첫 화면에서 빠지고 최신 접수 상태는 공식 링크에서 확인합니다. 자동 수집·푸시·계정·예약 자동화는 이 단계에 포함되지 않습니다.
- 건물 좌표는 주소 위치(출입구 아님)이며, 분류·시설 데이터는 기존 저장소 자료를 사용합니다.
- 내장 지도는 [NAVER Maps JavaScript API v3](https://navermaps.github.io/maps.js.ncp/docs/tutorial-2-Getting-Started.html)만 사용합니다. NAVER Cloud Platform Console → Maps → Application에서 **Dynamic Map**을 선택하고, 웹 서비스 URL을 `https://jaybleee.github.io`로 등록합니다(`/seoulkidscafe/week/` 경로 미포함). 발급 후 `config.mjs`의 `NAVER_MAP_CLIENT_ID`에 공개용 브라우저 Client ID만 입력하세요. Client Secret과 기타 비밀 키는 코드·GitHub·채팅에 넣지 않습니다. 인증이나 네트워크가 실패하거나 설정이 비어 있으면 지도 없이 검색·필터·저장과 장소별 네이버지도 링크를 사용할 수 있습니다. 별도 미리보기 도메인은 NCP에 추가 등록하기 전 내장 지도에서 인증되지 않을 수 있습니다.
- 테스트: node --test week/*.test.mjs
