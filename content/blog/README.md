# Research Notes 작성 및 게시 가이드

이 디렉토리(`content/blog/`)에 폴더를 만들고 `index.md`와 이미지 파일들을 함께 넣으면, 별도의 React/TypeScript 코드 수정 없이 홈페이지 **Notes (`Research Notes`)** 탭에 자동으로 글이 등록됩니다.

---

## 1. 새 글 올리는 방법 (3단계)

1. **폴더 복사 및 이름 지정**
   - `_template` 폴더(빈 기본 양식) 또는 `_samples/` 아래 유형별 샘플 폴더를 `content/blog/YYYY-MM-DD-영문슬러그` 형태로 복사해 이름을 바꿉니다.
   - 예시: `content/blog/2026-12-15-mmwave-penetration/`
   - (`_` 또는 `.`으로 시작하는 폴더는 로컬 개발 서버와 실제 배포 모두에서 홈페이지에 노출되지 않습니다.)

### 참고용 샘플 Markdown (`_samples/`)
- `_template/index.md`: 가장 간결한 기본 작성 템플릿
- `_samples/01-experiment-and-figures/index.md`: 실험 데이터 표(Booktabs) + 수식(KaTeX) + 2열 전·후 비교 이미지(`blog-grid-2`) + 코드 블록 종합 샘플
- `_samples/02-system-and-code/index.md`: 시스템/동기화 트러블슈팅 + 단일 Figure + 코드 블록 샘플
- `_samples/03-short-field-note/index.md`: 이미지 없이 텍스트만으로 구성한 짧은 실험 체크리스트 샘플

2. **`index.md` 및 실험 사진 배치**
   - 글에 들어갈 사진·GIF·짧은 영상(`mp4`/`webm`)을 **같은 폴더 안**에 넣고 `![](./파일명.png)` 형태로 바로 참조합니다.
   - `authors`에 연구실 구성원의 영문 이름(`Seungeun Kang`), 한글 이름(`강성은`), 또는 `src/data/people.ts`의 `id`를 적으면 자동으로 프로필 사진·직함·프로필 링크가 연동됩니다.

3. **로컬 미리보기 및 배포**
   - `draft: true` 상태로 두면 로컬 `npm run dev`에서만 보이고 실제 배포(`npm run build`)에서는 자동으로 제외됩니다.
   - 폼 검수가 끝나면 `draft: false`(또는 `draft` 줄 삭제)로 바꾼 뒤 아래 명령으로 빌드 이상 유무를 확인하고 `git push` 합니다:
     ```bash
     git pull origin main
     npm run build
     ```

---

## 2. Frontmatter 필드 요약

```yaml
---
title: "What Breaks When Collecting Through-Wall mmWave Datasets"
date: "2026.12.15"              # YYYY.MM.DD 또는 YYYY-MM-DD
authors:
  - "Seungeun Kang"
  - "Jae-Ho Choi"
summary: "목록 화면과 링크 공유 미리보기에 표시될 1~2문장 영문 요약 (생략 시 본문 첫 문단 자동 추출)"
thumbnail: "./main-figure.png"  # 선택사항. 목록 우측 Figure 및 링크 공유 미리보기(카톡/슬랙 OG 호환을 위해 PNG/JPG/WebP 권장)
slug: "custom-url-slug"         # 선택사항. 생략 시 폴더명에서 앞 날짜를 뺀 이름 사용
draft: false                    # true면 로컬(npm run dev)에서만 미리보기 노출, 배포 빌드에서는 자동 제외
---
```

---

## 3. 자주 쓰는 본문 포맷 팁

### 전·후 비교 이미지 2열 배치
```html
<div class="blog-grid-2">
  <figure>
    <img src="./before.png" alt="변경 전 스펙트럼" />
    <figcaption>(a) 변경 전 (0° 수직 배치)</figcaption>
  </figure>
  <figure>
    <img src="./after.png" alt="변경 후 스펙트럼" />
    <figcaption>(b) 변경 후 (15° 틸팅 배치)</figcaption>
  </figure>
</div>
```

### 수식 (LaTeX / KaTeX)
- 인라인 수식: `$\theta = 15^\circ$`, `$|\mathbf{H}(f)|_2^2$`
- 블록 수식:
  ```markdown
  $$
  r = \frac{c \cdot f_b}{2 S}
  $$
  ```
