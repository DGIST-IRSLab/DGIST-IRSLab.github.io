# DGIST IRS Lab 홈페이지 Tech Blog 기능 설계서

- **작성일**: 2026-12-15
- **대상 저장소**: `DGIST-IRSLab/DGIST-IRSLab.github.io` (React 19 + TypeScript + Vite 8, GitHub Pages 배포)

---

## 1. 배경 및 목적 (Intent & Why)

연구실의 최종 논문(`Publications`)에는 정제된 성공 결과만 실리지만, 실제 데이터셋 구축이나 RF/레이더 실험 과정에서 겪는 **기술적 고민과 시행착오**(예: 장애물 재질별 투과·감쇠 특성 차이, 다중 반사나 동기화 문제로 막혔던 실험을 셋업·파라미터 변경으로 해결한 과정 등)는 논문에 충분히 남지 않는다.

이 **Tech Blog(`Blog`)**는 연구실 구성원들이 실험·연구 중 얻은 생생한 기술 노하우와 트러블슈팅 기록을 외부 연구자·지원자 및 구성원들과 공유하기 위한 공간이다.

운영 워크플로우는 다음과 같이 역할이 나뉜다:
1. **내용 작성자(연구실 구성원)**: 실험 내용·수치·사진을 마크다운 초안과 이미지 파일로 작성해 전달한다.
2. **편집·게시 담당자(관리자)**: 전달받은 마크다운과 사진의 폼(메타데이터·표·그림 배치)을 다듬어 레포지토리에 `git push`하여 게시한다.

---

## 2. 목표, 비목표, 안티골 (Goals, Non-Goals, Anti-Goals)

### Goals (목표)
1. **코드 수정 없는 폴더 단위 게시**: `content/blog/<폴더명>/` 아래에 `index.md`와 실험 이미지들을 함께 넣고 `git push`하면, React/TypeScript 코드를 한 줄도 수정하지 않아도 블로그 목록과 본문이 자동 생성되어야 한다.
2. **실험·트러블슈팅 기록에 필요한 표현력 지원**:
   - 일반 마크다운 및 GFM 표(재질·파라미터 비교표)
   - LaTeX 수식(`$...$`, `$$...$$` — 빌드 타임 KaTeX 변환)
   - 코드 블록 구문 강조 및 코드 복사 기능
   - 같은 폴더 내 상대경로 이미지(`![](./setup.png)`)·GIF·짧은 영상(`mp4`/`webm`) 자동 연결, 2열 나란히 비교 배치, 클릭 시 원본 확대 모달(Lightbox)
3. **기존 홈페이지 디자인 시스템과의 완전한 일체감**: 현재 고도로 다듬어진 `HomePage`(`News`), `PublicationsPage`(`PublicationItem`), `JoinUsPage`의 CSS 변수·타이포그래피·호버 인터랙션을 그대로 계승한다.
4. **외부 링크 공유 및 로컬 검수 편의성**:
   - 로컬 `npm run dev`에서 마크다운 수정 시 즉시 화면에 반영(HMR/자동 리로드)되어 폼을 보며 다듬을 수 있어야 한다.
   - 개별 글 공유 URL(`https://dgist-irslab.github.io/blog/<slug>` 및 `/#blog/<slug>`)을 지원하고, 빌드 시 글별 정적 HTML과 Open Graph 메타태그(`og:title`, `og:description`, `og:image`)를 생성해 슬랙·카카오톡·링크드인 공유 미리보기를 지원한다.

### Non-Goals (이번 범위에서 제외)
- 웹 기반 관리자 CMS 에디터, 로그인/권한 시스템, 별도 백엔드 DB
- 댓글 시스템(추후 필요 시 Giscus 등으로 별도 확장 가능)
- 태그/카테고리 다중 필터 바 및 복잡한 전문 검색 UI (초기 글 수에 맞춰 `News` 섹션처럼 깔끔한 최신순 목록 유지)

### Anti-Goals (절대 피해야 할 요소 — "AI틱한" 블로그 클리셰 배제)
기존 홈페이지는 초기에 AI 생성 특유의 장식적 UI에서 출발해 불필요한 요소를 걷어내는 방향으로 세심하게 다듬어진 상태다. 따라서 다음 요소들은 **명시적으로 금지**한다:
- 알록달록한 카테고리/태그 알약 배지(`Dataset`, `RF Hardware` 칩 박스 등)
- 본문 상단 `Contents` 요약 박스, 파란 배경 콜아웃 박스, 우측 고정 `ON THIS PAGE` 목차 박스
- 동그란 작성자 아바타 아이콘, `5 min read` 읽기 예상 시간, 상단 서브타이틀 설명 문구
- 본문 하단 회색 작성자 프로필 카드 박스, SNS 공유 아이콘 버튼 모음
- 줄무늬(zebra) 배경이나 굵은 격자선이 쳐진 투박한 표 디자인

---

## 3. 제약 사항 (Constraints)

1. **공동 공유 저장소 규칙 (`GEMINI.md`)**:
   - 작업 전 항상 `git pull origin main`으로 최신 상태를 동기화한다.
   - 커밋 전 반드시 `npm run build`(`tsc -b && vite build`)를 통과해야 한다.
2. **GitHub Pages 정적 호스팅 및 Base Path 호환**:
   - 서버 사이드 런타임이 없으므로 모든 마크다운 파싱과 에셋 처리는 Vite 빌드 타임에 완료되어야 한다.
   - `vite.config.ts`의 `getBasePath()` 및 `src/utils/asset.ts`의 `assetUrl()` 규칙을 준수해 루트(`/`) 및 서브경로 배포 환경 모두에서 이미지·링크가 깨지지 않아야 한다.
3. **헤더 메뉴 폭 및 반응형 안전성**:
   - 현재 `Header.tsx`에 7개 메뉴(`Home`, `Research`, `P.I`, `Members`, `Publications`, `Gallery`, `Join Us`)가 있으며 `860px`에서 모바일 드로어로 전환된다. `Blog` 탭 추가 시 8개 메뉴가 되므로 태블릿/작은 노트북 폭에서 메뉴 줄바꿈이나 로고 침범이 발생하지 않도록 브레이크포인트와 간격을 함께 조정해야 한다.
4. **라이트 / 다크 테마 완벽 대응**:
   - `src/styles/theme.css`의 `[data-theme='light']` 및 `[data-theme='dark']` 토큰만 사용하여 본문, 표, 수식, 코드 블록, 이미지 프레임이 두 테마 모두에서 자연스럽게 표시되어야 한다.

---

## 4. 검토한 구현 접근법 및 선택 결과 (Approaches)

| 접근법 | 동작 방식 | 트레이드오프 | 채택 여부 |
|---|---|---|---|
| **1. Vite 빌드 타임 마크다운 변환 + 폴더 자동 수집** | `content/blog/<폴더>/index.md`와 이미지를 함께 두면 Vite 플러그인이 빌드 시 HTML·수식·코드·상대경로 에셋·글별 OG HTML을 생성 | 초기 Vite 플러그인 구성이 필요하지만, 편집자가 사진과 `.md`를 한 폴더로 관리하기 가장 편하고 클라이언트 번들이 가벼우며 공유 미리보기까지 해결됨 | **채택 (사용자 선택)** |
| **2. 브라우저 런타임 렌더링 (`public/` + `react-markdown`)** | 브라우저가 `.md` 원문을 `fetch`하여 클라이언트에서 파싱 | 초기 세팅은 단순하나 파서·수식·하이라이터 번들이 무겁고, 해시 라우팅 한계로 글별 링크 공유 미리보기(OG 태그) 불가 | 미채택 |
| **3. 별도 정적 블로그 프레임워크(`/blog`) 분리** | Astro/Quartz 등으로 `/blog`만 별도 빌드해 병합 | 블로그 기능은 풍부하나 기존 홈페이지 헤더/푸터·다크모드·`people.ts` 데이터를 이중 유지보수해야 함 | 미채택 |

---

## 5. 확정된 사용자 결정 사항 (User Decisions)

1. **게시 및 편집 워크플로우**: 연구원이 작성한 내용을 관리자가 폼에 맞춰 다듬어 `.md` 파일(+ 사진 폴더)로 Git 레포에 push하는 방식(접근법 1)으로 진행한다.
2. **시각 디자인 및 레이아웃**:
   - 장식적 박스/배지를 모두 배제하고 현재 홈페이지(`News`, `Publications`, `Join Us`)의 정제된 학술 에디토리얼 톤에 맞춘다.
   - **목록 화면**: 좌측 날짜 컬럼 + 중앙 제목·요약·작성자 + 우측 선택형 `16:10` 대표 Figure 슬롯(대표 이미지가 없는 글은 슬롯 자동 생략) 구조와 기존 행 호버 부상(`translateY(-3px)` + 그림자) 인터랙션을 적용한다.
   - **본문 화면**: `← Blog` 복귀 링크, 제목, `날짜 · 작성자` 한 줄과 하단 구분선 아래에 본문·학술형 표(Booktabs 스타일)·클릭 확대 Figure·수식·코드 블록만 깔끔하게 배치한다.
   - 실제 구현된 화면을 로컬에서 직접 확인하며 세부 톤을 최종 판단하기로 함.

---

## 6. 세부 아키텍처 및 설계자 결정 사항 (Technical Spec & Designer Calls)

아래 항목들은 사용자 요구사항과 기존 코드베이스 컨벤션에 맞춰 확정된 엔지니어링 결정(*설계자 결정*)이다.

### 6.1 콘텐츠 폴더 구조 및 초안(Draft) 지원 (*설계자 결정*)
```text
content/
  blog/
    README.md                                 # 초안 작성자 및 폼 편집자용 한글 가이드
    _template/                                # '_'로 시작하는 폴더는 빌드/목록에서 항상 제외
      index.md
    2026-12-15-mmwave-penetration-sample/     # 로컬 확인용 샘플 글 (draft: true 설정)
      index.md
```
- **자동 탐색 규칙**: `content/blog/*/index.md`를 자동 스캔한다. 폴더명이 `_` 또는 `.`으로 시작하면 무시한다.
- **`draft: true` 동작**:
  - `npm run dev`(로컬 개발 서버)에서는 `draft: true` 글도 목록과 본문에 표시되어(제목 옆 조용한 `[Draft]` 텍스트 표기), 편집자가 실제 홈페이지 환경에서 디자인과 폼을 바로 눈으로 확인하고 다듬을 수 있다.
  - `npm run build`(실제 배포 빌드)에서는 `draft: true` 글이 목록·번들·정적 HTML·사이트맵에서 완전히 제외되어, 가짜 샘플 글이 실서버에 노출되지 않는다. (글이 0개일 때는 목록에 조용한 안내 문구 1줄만 표시)

### 6.2 Frontmatter 스키마 및 `people.ts` 저자 매칭 (*설계자 결정*)
```yaml
---
title: "mmWave 데이터셋 수집기: 재질별 투과 특성과 실험 셋업 개선"
date: "2026.12.15"              # "YYYY.MM.DD" 또는 "YYYY-MM-DD" 허용 → 화면에는 "YYYY.MM.DD"로 통일 표시
authors:                        # 문자열 또는 배열 허용 (people.ts의 id, 영문 이름, 한글 이름과 매칭)
  - "Seungeun Kim"
summary: "유리·합판·금속 차폐 환경에서 수신 신호 감쇠 원인을 측정하고..." # 선택. 생략 시 본문 첫 문단 텍스트에서 자동 추출(160자 이내)
thumbnail: "./setup-after.png"  # 선택. 지정 시 목록 우측 Figure 슬롯 및 OG 이미지로 사용
slug: "mmwave-penetration"      # 선택. 생략 시 폴더명에서 앞 날짜 접두사(YYYY-MM-DD-)를 뺀 값을 기본 slug로 사용 (중복 시 전체 폴더명)
draft: false                    # 선택. 기본값 false
---
```
- **저자 표시 규칙**: `src/data/people.ts`의 전체 구성원(`professor`, `members`, `alumni` 등)과 `id` / `name` / `nameKr`을 대소문자 무관하게 대조한다. 매칭된 연구실 구성원은 `PublicationItem`과 동일하게 정식 영문 이름(`person.name`)을 볼드(`font-weight: 600~700`)로 렌더링하고, 외부인 등 미매칭 이름은 입력 문자열 그대로 일반 굵기로 표시한다.

### 6.3 Vite 빌드 타임 마크다운 & 상대경로 에셋 플러그인 (`vite.config.ts`) (*설계자 결정*)
- 기존 `galleryManifestPlugin()` 옆에 `blogPlugin()`(별도 모듈 `scripts/vite-plugin-blog.ts`로 분리해 `vite.config.ts` 비대화 방지)을 추가한다.
- **마크다운 변환 파이프라인**:
  - `gray-matter`: YAML frontmatter 파싱
  - `unified` + `remark-parse` + `remark-gfm`(표, 취소선, 작업 목록) + `remark-math` + `remark-rehype`(`allowDangerousHtml: true`로 2열 Figure 그리드용 `<div class="blog-figure-grid">` 등 편집자용 레이아웃 HTML 허용) + `rehype-raw` + `rehype-katex`(수식 빌드 타임 렌더링) + `shiki` 또는 `@shikijs/rehype`(라이트 `github-light` / 다크 `github-dark` CSS 변수 기반 듀얼 테마 구문 강조 — 클라이언트 JS 런타임 비용 0) + `rehype-stringify`
- **같은 폴더 내 상대경로 미디어 처리 (`./img.png`, `./clip.mp4`)**:
  - 본문 내 `<img>`, `<video>`, `<source>`의 상대경로 `src` 및 frontmatter `thumbnail`을 플러그인이 해석한다.
  - 개발 서버(`configureServer`): 미들웨어로 `content/blog/<folder>/<asset>` 파일을 직접 스트리밍 서빙하고, `content/blog/**` 내 `.md` 또는 이미지 파일 추가·수정·삭제 시 가상 모듈 무효화 및 HMR 리로드를 트리거한다.
  - 프로덕션 빌드: 참조된 미디어 파일만 해시 또는 슬러그 경로(`assets/blog/<slug>/<filename>`)로 빌드 산출물에 포함시키고 Vite `base` 경로를 반영한 URL로 치환한다.
- **가상 모듈 분리 (번들 최적화)**:
  - `virtual:blog-manifest`: 목록 렌더링에 필요한 경량 메타데이터 배열만 export (최신 날짜 내림차순 정렬).
  - `virtual:blog-posts`: `{ [slug]: () => Promise<BlogPostModule> }` 형태의 동적 import 코드 스플리팅(또는 글별 가상 모듈 동적 로드)으로 구성하여, 글이 수십 개 쌓여도 메인 번들 크기가 늘어나지 않고 클릭한 글의 본문만 로드되게 한다.

### 6.4 라우팅, 딥링크 및 공유 미리보기(OG HTML) (*설계자 결정*)
- **내부 라우팅 (`AppShell.tsx`, `App.tsx`)**:
  - 상단 메뉴 ID: `'blog'`, 메뉴 라벨: `'Blog'` (`Publications`와 `Gallery` 사이에 배치).
  - URL 지원:
    1. 해시 경로: `#blog` (목록), `#blog/<slug>` (개별 글 본문)
    2. 클린 경로 진입 호환: 사용자가 외부 공유 링크 `https://dgist-irslab.github.io/blog/<slug>`(또는 `/blog`)로 직접 접속했을 때도 `AppShell` 초기 상태에서 `window.location.pathname`의 `/blog/<slug>`를 인식해 즉시 해당 글을 렌더링한다.
- **정적 OG HTML 생성 & `public/404.html` 보강**:
  - `vite build` 완료 시(`closeBundle`), 발행된(`draft !== true`) 각 글에 대해 `dist/blog/<slug>/index.html`(및 `dist/blog/index.html`)을 생성한다. 이 HTML은 빌드된 `dist/index.html`을 기반으로 `<title>`, `<meta name="description">`, `og:title`, `og:description`, `og:url`, `og:image`(썸네일 존재 시 절대 URL, 미존재 시 기본 로고)만 해당 글 정보로 교체한다.
  - `public/404.html`의 `knownPages`에 `'blog'`를 추가하고 `/blog/<slug>` 경로를 `#blog/<slug>`로 리다이렉트하도록 보강해 어떤 경로로든 404 없이 열리게 한다.

### 6.5 UI 컴포넌트 및 스타일 세부 규격 (*설계자 결정*)
- **`Header.tsx` 반응형 조정**:
  - 메뉴가 8개(`Home`, `Research`, `P.I`, `Members`, `Publications`, `Blog`, `Gallery`, `Join Us`)가 되므로 데스크톱 네비게이션 전환 기준을 `860px` → `960px`로 상향하고, `960px~1100px` 구간에서 `.desktop-nav-link` 좌우 패딩을 `0.6rem`으로 유연하게 줄여 한 줄에 여유 있게 들어오도록 한다.
- **`BlogPage.tsx` (목록 페이지)**:
  - 상단 `<h1 className="h1-title">Blog</h1>` 단독 헤더.
  - 행 스타일: `HomePage.tsx`의 `.news-item-row`와 `PublicationItem.tsx`의 `.publication-entry`를 결합한 3열(`104px minmax(0, 1fr) clamp(160px, 18vw, 200px)`) 또는 2열(`.no-figure`: `104px minmax(0, 1fr)`) 그리드, 모바일(`<640px`)에서는 단일 컬럼 스택.
- **`BlogPostPage.tsx` (본문 읽기 페이지)**:
  - `.container` 내부에 가독성 폭(`max-width: 760px`) 정렬(기존 페이지들의 좌측 컨테이너 정렬 흐름과 일치시키되 필요 시 중앙/좌측 밸런스 유지 — `JoinUsPage`와 동일하게 `.container` 내 좌측 기준 `max-width: 780px` 흐름 또는 깔끔한 본문 폭 사용).
  - 본문 내 이미지 클릭 시 이벤트 위임(Event Delegation)으로 `PublicationItem`과 동일한 풀스크린 포털 이미지 확대 모달을 띄운다.
  - 코드 블록 우측 상단에 조용한 텍스트 버튼(`Copy` → 클릭 시 `Copied`)을 이벤트 위임으로 연결한다.
  - KaTeX 스타일시트(`katex/dist/katex.min.css`)를 블로그 본문 컴포넌트에서 로드하고 긴 수식은 `overflow-x: auto`로 모바일 잘림을 방지한다.

---

## 7. 구현 담당자에게 위임된 세부 사항 (Left to the Builder)

- `unified`/`remark`/`rehype` 관련 npm 패키지 버전 호환성(ESM-only 패키지와 Vite 8 / TypeScript 6 `tsconfig.node.json` 호환) 조합 선택
- 본문 요약(`summary`) 미입력 시 마크다운 태그/수식을 제거하고 플레인 텍스트 140~160자를 추출하는 헬퍼 구현 디테일
- 이미지 2장 나란히 배치용 마크다운 작성 편의 문법(예: 연속 이미지 또는 간단한 `<div class="blog-grid-2">` 클래스)을 `_template/index.md`와 `content/blog/README.md`에 예시와 함께 문서화하는 세부 구성
