<h1 align="center">트윗 삭제 도구</h1>

<p align="center">
  <a href="README.md">English</a> · <a href="README.ja.md">日本語</a> · <strong>한국어</strong> · <a href="README.zh.md">简体中文</a> · <a href="https://tweet-cleaner.pages.dev/">웹사이트</a>
</p>

<p align="center">
  <a href="https://github.com/abshrimp/tweet-cleaner/blob/main/package.json"><img src="https://img.shields.io/github/package-json/v/abshrimp/tweet-cleaner" alt="Version"></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/abshrimp/tweet-cleaner" alt="License"></a>
  <a href="https://github.com/abshrimp/tweet-cleaner/actions/workflows/test.yml"><img src="https://github.com/abshrimp/tweet-cleaner/actions/workflows/test.yml/badge.svg?branch=main" alt="Test"></a>
  <img src="https://img.shields.io/badge/Languages-4-0078D4" alt="Languages">
</p>

X(구 Twitter)에서 자신의 게시물을 조건에 따라 필터링하고 검토한 뒤 일괄 삭제하거나 리포스트를 취소할 수 있는 비공식 브라우저 도구입니다. 북마클릿을 기본 방식으로 사용하며, 계정 연동이나 비밀번호 입력은 필요하지 않습니다.

<p align="center">
  <img src="assets/img/screenshot.webp" alt="트윗 삭제 도구 스크린샷" width="600">
</p>

## 기능

- 날짜, 본문, 게시물 유형, 반응 수, 미디어 등을 기준으로 게시물 필터링 및 제외
- 이미지 미리보기와 펼쳐진 링크를 포함한 게시물 목록 확인, 개별 선택 및 일괄 선택
- 공개 계정의 경우 FxTwitter를 통한 게시물 가져오기 지원
- 브라우저 내 게시물 저장 및 저장된 결과의 즉시 필터링
- 현재 로드된 X의 JavaScript에서 API 정의를 찾아 빌드별로 캐시
- 네 단계의 요청 간격, 삭제 작업 전 확인 및 오류 발생 시 중지
- 일본어, 영어, 한국어, 중국어(간체) 인터페이스 지원

## 사용 방법

1. [웹사이트](https://tweet-cleaner.pages.dev/)를 열고 사용 중인 기기에 맞게 북마클릿을 등록합니다.
2. 브라우저에서 X에 로그인하고 저장한 북마크를 실행합니다.
3. 이용 전 주의사항을 확인하고 게시물을 가져옵니다.
4. 필터를 설정하고 삭제할 게시물을 선택한 뒤 최종 확인 후 삭제합니다.

웹사이트 상단 또는 도구의 ‘설정 및 데이터’ 메뉴에서 표시 언어를 변경할 수 있습니다. 초기 언어는 브라우저의 언어 설정을 따릅니다.

## 제한 사항

이 프로젝트는 X의 공식 서비스가 아니며 X와 관련이 없습니다. 비공식 API, 브라우저 동작 또는 게시물 가져오기 범위에 변경이 있으면 이용이 어려워질 수 있습니다. 가져온 결과에 전체 게시물 기록이 포함된다는 보장은 없습니다. 삭제는 취소할 수 없으며, 계정 이용 제한을 피할 수 있다는 보장도 없습니다.

FxTwitter로 가져온 리포스트의 경우 리포스트 날짜를 알 수 없으면 원본 게시물의 날짜를 사용합니다. FxTwitter에서 HTTP 429가 발생하면 Retry-After에 따라 대기한 뒤 가져오기를 재개하며, 지정되지 않은 경우 10초부터 대기 시간을 지수적으로 늘립니다. 그 외의 네트워크 오류 또는 X API 요청 제한이 발생하면 작업을 중지하며 자동으로 재시도하지 않습니다.

인증 정보는 X에서만 처리됩니다. 공개 게시물 가져오기를 선택하면 공개 계정 ID와 사용자 이름이 배포 사이트 및 FxTwitter로 전송됩니다. 자세한 내용은 [개인정보 보호 안내(영어)](PRIVACY.en.md)를 참조하세요.

## 개발

Node.js 22 이상이 필요합니다. 빌드에 외부 npm 패키지는 필요하지 않습니다. OGP 이미지와 아이콘은 `assets/`에 저장되며 빌드 시 로컬에서 복사됩니다.

```sh
npm test
npm run build
```

빌드하면 `bookmarklet/`에 정적 웹사이트가, `extension/`에 Chromium 계열 브라우저용 확장 프로그램이 생성됩니다. 소스 파일은 `src/`, 빌드 스크립트는 `scripts/`, 테스트는 `tests/`에 있습니다.

브라우저 테스트에는 실제 X 계정이 아닌 모의 데이터를 사용합니다.

```sh
python -m pip install playwright==1.51.0
python -m playwright install chromium
python tests/browser_test.py
python tests/landing_test.py
python tests/bridge_browser_test.py
python tests/i18n_browser_test.py
python tests/image_loader_browser_test.py
```

## 배포

Cloudflare Pages의 Git 연동을 통해 웹사이트를 배포할 수 있습니다. 단축어와 소스 아카이브 URL은 각각 `SHORTCUT_URL`, `PAYLOAD_IMAGE_URL` 빌드 변수로 지정합니다. 광고를 비활성화하려면 `ADS_ENABLED=false`를 설정하세요(기본값은 활성화). 빌드 설정은 [배포 안내(영어)](DEPLOYMENT.en.md)를 참조하세요.

## 오류 신고

[GitHub Issues](https://github.com/abshrimp/tweet-cleaner/issues)에 브라우저 이름, 재현 절차, 오류 메시지를 작성해 주세요. 쿠키, 인증 헤더, 비공개 게시물 데이터는 첨부하지 마세요.

### 소스 이미지 아카이브

`npm run build`는 `artifacts/cleanup.png`도 생성하며, 배포용 사본인 `cleanup.png`와 매니페스트인 `payload.json`을 함께 출력합니다. gzip으로 압축한 UTF-8 소스를 길이 헤더와 SHA-256 무결성 검증 정보와 함께 무손실 RGB PNG에 저장합니다. 다음 명령으로 로컬에서 복원할 수 있습니다.

```sh
node scripts/image-archive.mjs decode artifacts/cleanup.png recovered.js
```

모든 북마클릿 등록 방식은 간결한 이미지 기반 로더를 사용합니다. 소스를 복원하고 등록 시 고정된 SHA-256을 검증한 뒤 일반 스크립트(classic script)로 실행합니다. 페이지에 사용 가능한 스크립트 nonce가 필요합니다. 페이로드 업데이트 후에는 북마클릿을 다시 등록해야 합니다. X의 CSP 또는 CORS로 로딩이 차단되면 확장 프로그램을 사용하세요. 이미지를 리사이즈하거나 다시 인코딩하지 마세요.

## 라이선스

이 프로젝트의 소스 코드는 [MIT License](LICENSE)에 따라 공개됩니다. 제3자의 상표 및 소재에 관한 권리는 각 권리자에게 있습니다.
