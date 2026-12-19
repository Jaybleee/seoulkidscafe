# 동네책찾기 (GitHub Pages)
- /books/ (책 찾기)와 /books/library/ (나의 도서관). 두 HTML은 node books/build.mjs로 생성합니다. 생성 파일과 src 모두 Git에서 관리합니다.
- /week/와 도서관 3곳을 공용 slug로 연결합니다. 다음 도서관 추가 시 bridge.mjs와 week/library-bridge.mjs에 같은 slug / ID를 써야 합니다. URL에 가족 초대 토큰이나 개인 정보를 전달하지 않습니다.
- 현재 대출·교보 도서 정보는 기존 Cloudflare Site의 공개 도서 조회 API를 유지합니다. 브라우저는 쿠키 없이 조회합니다. 해당 Worker에는 이 GitHub 호스트에 대한 두 조회 경로의 CORS만 추가하며 API 키를 GitHub에 넣지 않습니다. 기존 화면과 데이터는 이 배포로 삭제하지 않습니다.
- 나의 도서관은 해당 브라우저의 로컬 저장소만 사용합니다. 기존 사이트에서 기록 내보내기 후 새 사이트에서 가져오면 브라우저에 있는 기록을 합칠 수 있습니다. 파일 서버 업로드 및 자동 동기화는 없습니다.
- 검증: node books/build.mjs && node --test books/*.test.mjs week/*.test.mjs
