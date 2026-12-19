# 모바일 개발판 · /week/

기존 운영 /explore/와 main은 이 브랜치에서 건드리지 않습니다. 롤백 기준은 backup/pre-mobile-redesign-20261219 (6114e33). Python 정적 서버를 저장소 루트에서 시작하고 /week/로 접속합니다.

- 기존 data/kids_cafes.json, libraries.json, museums.json을 직접 읽습니다. 기존 seoulKidsMapFavorites와 동일한 ID/키를 사용하며, GitHub Pages의 같은 오리진에서 기존 즐겨찾기가 보입니다. 다른 오리진의 시연에서는 동기화하지 않습니다.
- 동작영어마루도서관: 동작문화재단 공식 시설 안내, 동작구통합도서관 문화프로그램, 공식 네이버 블로그·인스타그램·카카오톡. 앱 내 행사는 확인 시점 스냅샷이며, 종료 후 첫 화면에서 빠지고 최신 접수 상태는 공식 링크에서 확인합니다. 자동 수집·푸시·계정·예약 자동화는 이 단계에 포함되지 않습니다.
- 건물 좌표는 주소 위치(출입구 아님)이며, 분류·시설 데이터는 기존 저장소 자료를 사용합니다.
- 카카오맵 내장 지도를 켜려면 [카카오 지도 Web API 가이드](https://apis.map.kakao.com/web/guide/)에 따라 앱에서 지도 사용을 활성화하고 JavaScript SDK 허용 도메인에 https://jaybleee.github.io 를 등록한 뒤 config.mjs의 KAKAO_JS_KEY에 브라우저 공개용 JavaScript 키를 넣습니다. REST 키, 관리자 키, 서비스 비밀번호는 사용하지 마세요. 키가 없거나 SDK 로드가 실패하면 기존과 같은 Leaflet/OpenStreetMap을 표시합니다. 개별 장소에서 카카오맵과 네이버지도 열기는 키가 없어도 가능합니다. 실제 유효한 키·등록 도메인 조합의 내장 카카오맵은 키 제공 전 미검증입니다.
- 테스트: node --test week/model.test.mjs
