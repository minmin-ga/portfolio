# Minji Kim — Environment Designer Portfolio

- 사이트: https://minmin-ga.github.io/portfolio/
- 저장소: https://github.com/minmin-ga/portfolio

Google Forms로 작품을 등록하면 Google Sheets에 저장되고, Apps Script가 공개 작품만 GitHub에 발행해서 GitHub Pages 사이트에 자동으로 반영되는 포트폴리오 사이트입니다. HTML, CSS, Vanilla JavaScript, JSON만 사용하고 프레임워크는 쓰지 않았습니다.

```
Google Forms ─▶ 응답 시트(Sheets) + 업로드 이미지(Drive)
                  │  설문 제출 트리거 / 전체 동기화 메뉴
                  ▼
             Apps Script (scripts/Code.gs)
                  │  공개 작품만, 웹용 이미지 사본 + projects.json을 커밋 하나로
                  ▼
             GitHub 저장소 (main 브랜치) ─▶ GitHub Pages
```

---

## 1. 폴더 구조

```
portfolio/
├── index.html            메인: 대표작, 소개, 작품 목록(카테고리 필터), About, Contact
├── project.html          작품 상세: project.html?id=작품ID, 레이아웃 A/B/C
├── about.html            소개와 연락처
├── css/style.css         디자인 시스템(CSS 변수: 색, 서체, 크기, 여백)과 반응형 레이아웃
├── js/main.js            projects.json 읽어서 목록·상세 화면 생성, 인터랙션, 배경 셰이더
├── data/projects.json    공개 작품 데이터 (Apps Script가 갱신)
├── assets/
│   ├── site/hero.jpg     메인 첫 화면 이미지
│   └── projects/<작품ID>/ cover, thumb, detail-1~5 (웹 게시용 사본)
├── scripts/
│   ├── Code.gs           Google Apps Script (응답 시트에 연결)
│   └── test/code-gs.test.mjs  계정 없이 Code.gs 동작을 확인하는 테스트
├── docs/mobile/          모바일 화면 캡처
├── .nojekyll             GitHub Pages가 파일을 그대로 서비스하도록 설정
├── README.md
└── Dev_status.md         개발 이력과 검증 기록
```

모든 경로는 상대 경로라서 `https://아이디.github.io/저장소이름/` 아래에서 그대로 동작합니다.

## 2. 로컬에서 보기

`projects.json`을 `fetch`로 읽기 때문에 파일을 더블클릭(file://)하면 작품 목록이 나오지 않습니다. 저장소 폴더에서 간단한 서버를 켜고 봅니다.

```bash
python -m http.server 8000
# 브라우저에서 http://localhost:8000
```

## 3. GitHub 저장소 만들기와 Pages 배포

1. GitHub에 로그인하고 **New repository** → 이름 `portfolio` → **Public** → **Create repository**
2. 이 폴더의 파일을 올립니다 (GitHub Desktop의 Push, 또는 `git push`). `index.html`이 저장소 루트에 있어야 합니다.
3. 저장소 **Settings → Pages → Build and deployment → Deploy from a branch → `main` / `(root)` → Save**
4. 1~2분 뒤 `https://아이디.github.io/portfolio/` 에 접속해서 확인합니다.

## 4. GitHub 토큰 만들기

Apps Script가 저장소에 커밋하려면 토큰이 필요합니다. **이 저장소 하나, 파일 쓰기 권한만** 주는 토큰을 만듭니다.

1. GitHub 오른쪽 위 프로필 → **Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token**
2. Token name: `portfolio-apps-script`, **Expiration: 90일 등 만료일 지정**
3. Repository access: **Only select repositories → `portfolio`**
4. Permissions → Repository permissions → **Contents: Read and write** (나머지는 No access)
5. 생성된 토큰을 복사해서 바로 아래 5-3단계의 스크립트 속성에만 붙여넣습니다. 코드, 시트, 메모, 채팅 어디에도 적지 않습니다.
6. 만료되면 같은 방법으로 새로 만들고 스크립트 속성 값만 바꿉니다.

## 5. Google Forms · Sheets · Apps Script 연결

1. Google Sheets에서 **빈 스프레드시트**를 만듭니다 (예: `포트폴리오 작품 DB`).
2. **확장 프로그램 → Apps Script**를 열고 기본 코드를 지운 뒤 `scripts/Code.gs` 내용을 붙여넣고 저장합니다.
3. Apps Script 왼쪽 **프로젝트 설정(톱니바퀴) → 스크립트 속성 → 속성 추가**

   | 속성 | 값 | 필수 |
   |---|---|---|
   | `GITHUB_TOKEN` | 4단계에서 만든 토큰 | 필수 |
   | `GITHUB_OWNER` | `minmin-ga` | 필수 |
   | `GITHUB_REPO` | `portfolio` | 필수 |
   | `GITHUB_BRANCH` | `main` (생략하면 main) | 선택 |
   | `ALLOWED_EMAILS` | 등록을 허용할 Google 계정, 쉼표로 구분 (생략하면 스크립트 소유자 본인만) | 선택 |

4. 스프레드시트를 새로고침하면 상단에 **포트폴리오** 메뉴가 생깁니다. **1. 설문지 만들기**를 실행합니다.
   - 처음 실행할 때 권한 승인 창이 뜹니다. 설문지 만들기, 스프레드시트, Drive 파일 읽기, 외부 요청(GitHub API), 트리거 권한이 필요합니다.
   - `포트폴리오 작품 등록` 설문지가 만들어지고 이 스프레드시트에 응답 시트가 연결됩니다.
5. 알림에 나온 설문지 편집 주소로 들어가서 **파일 업로드 질문 2개를 직접 추가**합니다. Apps Script는 파일 업로드 질문을 만들 수 없어서 이 단계만 손으로 합니다. **질문 제목은 아래와 똑같이** 입력해야 합니다.

   | 질문 제목 | 설정 |
   |---|---|
   | `대표 이미지` | 파일 업로드, 특정 파일 형식: 이미지, 최대 파일 수 1, 필수 |
   | `상세 이미지` | 파일 업로드, 특정 파일 형식: 이미지, 최대 파일 수 5 |

   - 파일 업로드 질문이 있으면 응답자는 Google 계정 로그인이 필요합니다. 학교 계정이면 학교의 업로드 허용 정책을 먼저 확인합니다.
   - 응답 권한 제한: 설문지 링크를 다른 사람에게 공유하지 않습니다. 그래도 다른 계정이 제출하면 스크립트가 `ALLOWED_EMAILS`(기본: 본인)와 이메일을 비교해서 **발행하지 않고 거부**로 표시합니다.
   - 업로드 파일은 업로드한 사람의 Drive에 저장됩니다. 이미지는 1MB 안팎을 권장합니다.
6. 메뉴 **2. 트리거 설치**: 설문 제출 시 자동 발행(설치형 양식 제출 트리거)과 시트 수정 기록(설치형 수정 트리거)을 만듭니다.
7. 메뉴 **3. 기존 작품 가져오기**: 지금 사이트에 있는 작품 4개를 응답 시트에 행으로 추가합니다. 이미지는 저장소 경로로 기록되어 다시 올리지 않습니다. **이 단계 전에는 동기화가 실행되지 않도록 막혀 있습니다** (사이트 작품이 지워지는 것을 방지).
8. 메뉴 **전체 동기화 (발행)**: 처음에는 `바뀐 내용이 없어 발행하지 않았습니다`가 나오면 정상입니다.

## 6. 작품 등록 · 수정 · 비공개 · 삭제

| 하고 싶은 것 | 방법 |
|---|---|
| 새 작품 등록 | 설문지 제출 → 자동 발행 → 1~2분 뒤 사이트 반영 |
| 내용 수정 | 응답 시트에서 칸을 고침 (발행 상태가 `수정됨 — 전체 동기화 필요`로 바뀜) → 메뉴 **전체 동기화** |
| 사이트에서 내리기 | `공개 여부`를 `비공개`로 바꾸고 전체 동기화. JSON과 저장소 이미지에서 빠짐 |
| 완전히 삭제 | 응답 시트에서 행 삭제 → 전체 동기화 |
| 순서 바꾸기 | 응답 시트의 행 순서가 사이트 순서. 행을 옮기고 전체 동기화 |

- 시트의 `ID`, `등록 시간`, `수정 시간`, `발행 상태` 열은 스크립트가 관리합니다. `ID`는 작품 주소(`project.html?id=`)와 이미지 폴더 이름이라 바꾸지 않습니다.
- 설문지 질문 제목을 바꾸면 응답 시트에 새 열이 생겨서 값을 못 읽습니다. 제목은 그대로 둡니다.
- GitHub Pages는 커밋 후 다시 배포하는 시간이 있어서 바로 반영되지 않을 수 있습니다.

### 질문별 입력 규칙과 사이트 표시 위치

| 질문 | 입력 규칙 | 사이트에서 |
|---|---|---|
| 작품 제목 * | | 목록 제목, 상세 페이지 큰 제목 |
| 부제목 | 한 줄 | 목록 설명, 상세 첫 화면 문장 |
| 카테고리 * | 같은 글자끼리 묶임 | 목록 Type, 카테고리 필터 버튼 |
| 제작 연도 * | 숫자 4자리 | Year |
| 프로젝트 소개 * | | 상세 Brief 첫 문단 |
| 디자인 콘셉트 | | Brief 두 번째 문단 |
| 제작 과정 | 한 줄에 하나씩 `제목: 내용` | 제작 노트 (Composition, Lighting 등) |
| 제작 도구 | 쉼표로 구분 | Tools |
| 역할 / 기간 / 엔진 | | Role / Duration / Engine |
| 추가 정보 | 한 줄에 하나씩 `항목: 값` | 작업 정보 표. **첫 줄은 메인 목록에도 표시** (예: `Scale: 6.4 km²`) |
| 대표 이미지 * | 이미지 1장 | 첫 화면, 목록 이미지, 썸네일 |
| 대표 이미지 설명 | 장면 설명 | 이미지 대체 텍스트 |
| 상세 이미지 | 최대 5장 | 레이아웃에 따라 배치 |
| 이미지 캡션 | 상세 이미지 순서대로 한 줄에 하나, 비울 줄은 `-` | 이미지 설명 |
| 외부 링크 | `https://`로 시작 | 작업 정보 표의 Link |
| 레이아웃 | A / B / C | 아래 표 |
| 작품 유형, Vimeo 영상 주소, 영상 비율, 영상 설명 | 아래 Vimeo 항목 | Video 섹션 |
| 공개 여부 | 공개 / 비공개 | 비공개는 발행 안 함 |

빈 항목은 사이트에 표시하지 않습니다.

### 레이아웃

| 레이아웃 | 구성 | 상세 이미지 순서 |
|---|---|---|
| **C — 프로젝트 설명형** (기본) | Brief → Breakdown(클레이 비교 슬라이더, 와이어프레임, 제작 노트) → Details | 1번 클레이 렌더, 2번 와이어프레임, 3~5번 디테일 컷 |
| **A — 비주얼 갤러리** | Brief → 모든 이미지를 크게 나열 → 제작 노트 | 자유 |
| **B — 에디토리얼** | Brief → 이미지와 캡션을 좌우로 번갈아 배치 → 제작 노트 | 자유 |

공통: 이미지 클릭 시 크게 보기, 지연 로딩, 이전·다음 작품 이동(하단 바, 키보드 ←→).

## 7. Vimeo 영상

영상 원본은 GitHub에 올리지 않고 Vimeo에 올린 뒤 주소만 등록합니다.

1. Vimeo에 영상 업로드 → 공개 범위와 **외부 사이트 임베드 허용** 확인 → 공유 메뉴에서 주소 복사
2. 설문지에서 `작품 유형`을 `동영상` 또는 `이미지 + 동영상`, `Vimeo 영상 주소`에 `https://vimeo.com/123456789` 형식 주소 입력, `영상 비율`(16:9, 9:16, 1:1) 선택. 대표 이미지는 목록 썸네일로 쓰입니다.
3. 스크립트는 Vimeo 공식 주소와 숫자 영상 ID만 받아서 `https://player.vimeo.com/video/ID` 주소로 바꿔 저장합니다. 비공개 링크의 해시(`vimeo.com/ID/해시`)는 유지합니다. iframe 코드를 직접 입력받지 않고, 주소가 올바르지 않으면 영상 없이 이미지 작품으로 발행하고 발행 상태에 알려줍니다.
4. 자동재생은 하지 않습니다. 배포된 사이트에서 재생, 전체화면, 모바일 비율을 확인합니다.

## 8. 데이터 형식 (data/projects.json)

공개 작품만 배열로 들어갑니다.

```json
{
  "id": "colossus-vale",
  "title": "Colossus Vale",
  "subtitle": "한 줄 소개",
  "category": "Open World Vista",
  "year": 2026,
  "description": "Brief 첫 문단",
  "concept": "Brief 두 번째 문단",
  "process": [{ "title": "Composition", "text": "..." }],
  "tools": ["Houdini", "Gaea"],
  "role": "Solo — layout, modeling, lighting",
  "duration": "9 weeks",
  "engine": "Unreal Engine 5",
  "facts": [{ "label": "Scale", "value": "6.4 km²" }],
  "cover": { "src": "assets/projects/colossus-vale/cover.jpg", "alt": "장면 설명" },
  "thumb": "assets/projects/colossus-vale/thumb.jpg",
  "images": [{ "src": "assets/projects/colossus-vale/detail-1.jpg", "caption": "클레이 렌더" }],
  "link": "",
  "layout": "C",
  "mediaType": "image",
  "vimeoUrl": "",
  "videoRatio": "16:9",
  "videoDescription": "",
  "visibility": "public",
  "createdAt": "2026-12-21T00:00:00+09:00",
  "updatedAt": "2026-12-21T00:00:00+09:00"
}
```

## 9. 자동 발행이 하는 일 (Code.gs)

- **설문 제출 시**(설치형 양식 제출 트리거) 그리고 **전체 동기화 메뉴**에서 같은 동기화를 실행합니다.
- 행마다 바뀌지 않는 `ID`와 등록·수정 시간을 기록합니다.
- Drive 원본을 확인합니다: 접근 가능 여부, 이미지 형식, 20MB 이하.
- 웹 게시용 사본을 만듭니다: 대표·상세 이미지는 가로 2400px, 썸네일은 240px. Drive 원본은 바꾸지 않습니다.
- 이미 올라간 것과 내용이 같은 이미지는 다시 받거나 올리지 않습니다 (git blob 해시 비교, 중복 방지).
- `projects.json`, 새 이미지, 지워야 할 이미지를 **커밋 하나**로 발행합니다. 중간에 실패하면 브랜치를 옮기지 않으므로 **사이트는 이전 상태 그대로** 유지됩니다.
- 이미 발행된 작품의 행을 잘못 고쳐 오류가 나면 그 작품은 **이전 버전을 유지**합니다.
- 공개 작품이 0개가 되는 발행은 막습니다. 의도한 경우에만 스크립트 속성 `ALLOW_EMPTY`를 `true`로 둡니다.
- 동시에 두 번 실행되지 않게 잠금(LockService)을 겁니다.
- 결과는 응답 시트의 `발행 상태` 열과 `발행 로그` 시트에 남습니다.

| 발행 상태 | 뜻 |
|---|---|
| `발행됨` | 사이트에 올라감. 뒤에 `(확인: ...)`이 있으면 일부 항목(영상, 링크 등)을 빼고 올림 |
| `비공개` | 공개 여부가 비공개라 올리지 않음 |
| `거부: 허용되지 않은 응답자` | 허용되지 않은 계정이 제출함 |
| `오류: ...` | 필수 항목 누락, 이미지 문제 등으로 올리지 않음 |
| `오류 (이전 버전 유지): ...` | 고친 내용에 문제가 있어서 이전에 발행된 내용을 유지 |
| `수정됨 — 전체 동기화 필요` | 시트에서 고쳤고 아직 발행 전 |

## 10. 보안과 주의 사항

- GitHub 토큰은 Apps Script **스크립트 속성에만** 저장합니다. 이 저장소, 코드, 시트에는 토큰이 없습니다. 권한은 이 저장소의 Contents 쓰기만, 만료일을 둡니다.
- 비공개 작품과 개인 정보는 공개 데이터(`projects.json`)와 이미지 폴더에 넣지 않습니다. 설문 응답 이메일도 발행하지 않습니다.
- **공개 저장소에 한 번 올라간 파일은 삭제해도 Git 이력에 남습니다.** 공개하면 안 되는 이미지는 처음부터 비공개로 등록합니다.
- 사이트는 데이터를 `textContent` 등 안전한 DOM API로만 화면에 넣습니다. 이미지 경로는 `assets/projects/` 안의 파일만, 외부 링크는 http/https만, 영상은 Vimeo 플레이어 주소만 허용합니다.

## 11. 문제 해결

| 증상 | 확인할 것 |
|---|---|
| 메뉴가 안 보임 | 스프레드시트 새로고침, Apps Script 저장 여부 |
| `스크립트 속성 ... 설정하세요` | 5-3단계 속성 이름 철자 |
| `GitHub ... 401` / `403` | 토큰 만료, 저장소 선택, Contents 권한 |
| `GitHub ... 404` | `GITHUB_OWNER`, `GITHUB_REPO`, `GITHUB_BRANCH` 값 |
| `GitHub PATCH ... 422` | 발행 도중 다른 커밋이 들어옴. 전체 동기화를 다시 실행 |
| `웹용 사본을 아직 만들 수 없음` | 방금 올린 큰 이미지는 Drive 처리에 몇 분 걸림. 잠시 뒤 전체 동기화 |
| 사이트에 반영이 안 됨 | 저장소 Actions 탭의 pages 배포 완료 여부, 브라우저 새로고침 |
| 로컬에서 작품 목록이 비어 있음 | file://로 열었는지 확인, 2번의 로컬 서버로 보기 |

## 12. 테스트

Google·GitHub 계정 없이 `Code.gs`의 동기화 로직을 확인하는 테스트가 있습니다. 시트, Drive, GitHub API를 메모리 안의 가짜 객체로 바꿔서 실제 코드를 실행합니다.

```bash
node scripts/test/code-gs.test.mjs .
```

확인하는 것: 기존 작품 가져오기 후 동기화 시 사이트가 바뀌지 않음, 설문 제출 시 JSON과 이미지 5장이 커밋 하나로 발행됨, 같은 이미지 재업로드 없음, 시트 수정 반영, 비공개 전환 시 이미지 삭제, 허용되지 않은 응답자 거부, 잘못된 Vimeo·링크 처리, 오류 시 이전 버전 유지, GitHub 실패 시 사이트 유지, 빈 사이트 발행 방지. 결과와 실제 계정에서 확인하지 못한 부분은 `Dev_status.md`에 정리했습니다.
