# UI 가이드: AI 뉴스 수집기

이 문서는 화면의 모양과 동작 기준이다. 기능 요구사항은 `PRD.md`를 따른다. 스타일은 Tailwind CSS 4 유틸리티 클래스로 작성한다.

## 1. 원칙

- **읽기가 먼저다.** 장식보다 제목과 요약이 잘 읽히는 것을 우선한다.
- **색은 아낀다.** 무채색을 바탕으로 하고, 강조색(indigo)은 주요 동작에만 쓴다. 카테고리 구분용 색(§2 카테고리 색)만 예외다.
- **여백으로 구분한다.** 선과 그림자는 옅게 쓴다.
- **라이트 모드만 지원한다.** `dark:` 클래스는 쓰지 않는다.

앱 이름은 화면과 문서 제목 모두 **AI 뉴스 수집기**로 쓴다.

## 2. 디자인 토큰

### 색

| 용도 | 클래스 |
|---|---|
| 페이지 배경 | `bg-gray-50` |
| 카드·헤더 배경 | `bg-white` |
| 테두리 | `border-gray-200` |
| 제목 | `text-gray-900` |
| 본문(요약) | `text-gray-700` |
| 보조 정보(출처, 날짜) | `text-gray-500` |
| 강조 | `bg-indigo-600`, hover `bg-indigo-700`, `text-indigo-700` |
| 성공(저장됨) | `text-emerald-700`, `bg-emerald-50` |
| 오류 | `text-red-700`, `bg-red-50` |

### 카테고리 색

카테고리를 한눈에 구분하도록 카테고리마다 고정된 색을 준다. 카테고리 버튼의 색 점과 카드의 카테고리 배지에만 쓴다.

| 순서 | 점 | 배지 |
|---|---|---|
| 1 | `bg-sky-500` | `bg-sky-50 text-sky-700` |
| 2 | `bg-violet-500` | `bg-violet-50 text-violet-700` |
| 3 | `bg-amber-500` | `bg-amber-50 text-amber-700` |
| 4 | `bg-rose-500` | `bg-rose-50 text-rose-700` |
| 5 | `bg-teal-500` | `bg-teal-50 text-teal-700` |
| 6 | `bg-fuchsia-500` | `bg-fuchsia-50 text-fuchsia-700` |
| 7 | `bg-orange-500` | `bg-orange-50 text-orange-700` |
| 8 | `bg-lime-600` | `bg-lime-50 text-lime-700` |
| 미분류 | `bg-gray-400` | `bg-gray-100 text-gray-600` |

- 색은 **카테고리 ID의 해시**로 고른다. 카테고리를 추가·삭제해도 다른 카테고리의 색이 바뀌지 않는다.
- '전체'에는 색 점이 없다.
- 색만으로 구분하지 않는다. 항상 이름을 함께 표시한다.

### 글자

기본 시스템 글꼴(`font-sans`)을 쓴다. 한글이 단어 중간에서 끊기지 않도록 `body`에 `break-keep`을 준다.

| 요소 | 클래스 |
|---|---|
| 앱 이름 | `text-lg font-bold` |
| 카드 제목 | `text-lg font-semibold leading-snug` |
| 카드 요약 | `text-[15px] leading-7` |
| 버튼·카테고리 | `text-sm font-medium` |
| 보조 정보 | `text-xs` |

### 모양과 간격

- 모서리: 카드 `rounded-xl`, 버튼·카테고리·검색창 `rounded-full`, 대화상자의 버튼·입력란 `rounded-lg`
- 그림자: 카드 `shadow-sm`, hover `shadow-md`
- 간격: 카드 안쪽 `p-5`, 카드 사이 `gap-4`, 영역 사이 `mt-6`
- 본문 최대 너비: `max-w-6xl mx-auto px-4 sm:px-6`

## 3. 대시보드 (메인 화면)

로그인한 사용자의 첫 화면이다. 위에서부터 헤더, 카테고리 바(오른쪽 끝에 검색창), 뉴스 카드 목록 순서다.

```
┌──────────────────────────────────────────────────────────┐
│ AI 뉴스 수집기 (총 20개의 뉴스)  [뉴스 가져오기]  (프로필) │  헤더
├──────────────────────────────────────────────────────────┤
│ (전체) (모델·연구) (제품·서비스) … (미분류) (+ 카테고리 추가) │  카테고리 바
│                                                          │
│ ┌──────────────┐  ┌──────────────┐  ┌──────────────┐     │
│ │ 카테고리 · 출처│  │              │  │              │     │  카드 목록
│ │ 제목          │  │              │  │              │     │
│ │ 요약          │  │              │  │              │     │
│ │ 원문  [저장]  │  │              │  │              │     │
│ └──────────────┘  └──────────────┘  └──────────────┘     │
└──────────────────────────────────────────────────────────┘
```

### 3.1 헤더

- 왼쪽: 앱 이름과 그 우측의 뉴스 총 개수 배지("총 N개의 뉴스", DB의 전체 기사 수). 좁은 화면에서는 배지를 앱 이름 아래에 둔다. 오른쪽: '뉴스 가져오기' 버튼과 Clerk `<UserButton />`.
- 클래스: `sticky top-0 z-10 border-b border-gray-200 bg-white`, 내부는 `flex h-16 items-center justify-between`

### 3.2 카테고리 바

카드 목록 바로 위에 둔다. 누르면 해당 카테고리의 기사만 보여준다.

- 순서: **전체 → 사용자 카테고리(최신순) → 미분류 → + 카테고리 추가**
- '전체'가 기본 선택이며, 한 번에 하나만 선택한다.
- 기사가 0건인 카테고리('미분류' 포함)는 숨긴다. 검색 중에는 검색 결과 기준이다. '전체'와 선택 중인 카테고리는 0건이어도 남긴다.
- '+ 카테고리 추가'는 **항상 목록의 맨 끝**에 둔다. 필터가 아니라 동작이므로 점선 테두리로 구분한다.
- 카테고리가 많으면 줄을 바꾼다(`flex flex-wrap gap-2`). 가로 스크롤은 쓰지 않는다.

```tsx
<nav aria-label="카테고리" className="flex flex-wrap items-center gap-2.5">
  {/* 선택됨 */}
  <button aria-pressed="true" className="inline-flex items-center gap-2 rounded-full border border-gray-900 bg-gray-900 py-1.5 pr-2 pl-3.5 text-sm font-medium text-white shadow-sm">
    <span aria-hidden className="size-2 rounded-full bg-sky-500 ring-2 ring-white/40" />
    모델·연구
    <span className="min-w-6 rounded-full bg-white/20 px-1.5 py-0.5 text-center text-xs tabular-nums text-white">12</span>
  </button>
  {/* 선택 안 됨 */}
  <button aria-pressed="false" className="inline-flex items-center gap-2 rounded-full border border-gray-200 bg-white py-1.5 pr-2 pl-3.5 text-sm font-medium text-gray-700 hover:border-gray-300 hover:bg-gray-50">
    <span aria-hidden className="size-2 rounded-full bg-violet-500" />
    제품·서비스
    <span className="min-w-6 rounded-full bg-gray-100 px-1.5 py-0.5 text-center text-xs tabular-nums text-gray-600">8</span>
  </button>
  {/* 추가 */}
  <button className="rounded-full border border-dashed border-gray-300 px-4 py-1.5 text-sm font-medium text-gray-500 hover:border-indigo-400 hover:text-indigo-700">
    + 카테고리 추가
  </button>
</nav>
```

- 각 버튼은 **색 점 + 이름 + 기사 수**로 이루어진다. 기사 수는 현재 가져온 기사 기준이며, 검색 중에는 검색 결과 기준이다.
- 선택된 버튼은 진한 배경(`bg-gray-900`)에 흰 글씨로 채우고 `shadow-sm`을 준다. 선택 안 된 버튼은 흰 배경에 옅은 테두리다.
- 색 점은 §2 카테고리 색을 따른다. '전체'는 점이 없고, '미분류'는 회색 점이다.

### 3.3 검색창

카테고리 바와 같은 줄의 오른쪽 끝에 둔다(`sm:w-72`). 좁은 화면에서는 카테고리 바 아래에 전체 너비로 둔다. 입력란과 '검색' 버튼(`bg-gray-900`)을 하나의 `rounded-full` 테두리 안에 둔다.

- '검색' 버튼을 누르거나 Enter를 치면 검색한다. 입력하는 동안에는 검색하지 않는다.
- 제목과 요약에서 찾으며 영문 대소문자는 구분하지 않는다. 선택한 카테고리와 함께 적용한다.
- 검색 중에는 "'검색어' 검색 결과 N건"을 표시하고, 결과가 없으면 "검색 결과가 없습니다."를 보여준다.
- 입력란을 비우면 전체 목록으로 돌아간다.

### 3.4 뉴스 카드 목록

- 그리드: `grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3`
- 정렬: 게시일 최신순

### 3.5 뉴스 카드

위에서부터 다음 순서로 배치한다.

1. 카테고리 배지(카테고리 색, §2), 출처, 게시일. 오른쪽 상단에 뉴스 삭제 버튼(✕, hover `bg-red-50 text-red-700`). 누르면 확인 없이 DB에서 삭제한다.
2. 한국어 제목 (최대 2줄, `line-clamp-2`)
3. 한국어 요약 (최대 4줄, `line-clamp-4`)
4. 하단: '원문 보기' 링크(왼쪽), '뉴스 저장' 버튼(오른쪽)

```tsx
<article className="flex flex-col rounded-xl border border-gray-200 bg-white p-5 shadow-sm transition-shadow hover:shadow-md">
  <div className="flex items-center gap-2 text-xs text-gray-500">
    <span className="rounded-full bg-sky-50 px-2 py-0.5 font-medium text-sky-700">모델·연구</span>
    <span>TechCrunch</span>
    <time dateTime="2026-12-20">2026.12.20</time>
  </div>
  <h2 className="mt-3 line-clamp-2 text-lg font-semibold leading-snug text-gray-900">한국어 제목</h2>
  <p className="mt-2 line-clamp-4 text-[15px] leading-7 text-gray-700">한국어 요약</p>
  <div className="mt-auto flex items-center justify-between pt-4">
    <a href={url} target="_blank" rel="noopener noreferrer" className="text-sm font-medium text-gray-500 hover:text-gray-900">
      원문 보기 ↗
    </a>
    <button className="rounded-lg border border-gray-200 px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-100">
      뉴스 저장
    </button>
  </div>
</article>
```

`mt-auto`로 요약 길이가 달라도 하단 버튼의 높이를 맞춘다.

## 4. 버튼

| 종류 | 용도 | 클래스 |
|---|---|---|
| 주요 | 뉴스 가져오기, 대화상자의 저장 | `rounded-full bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-indigo-700` (새로고침 아이콘, 진행 중 `animate-spin`) |
| 보조 | 뉴스 저장, 취소, 다시 분류 | `rounded-full border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-gray-700 shadow-sm hover:bg-gray-50` |
| 위험 | 카테고리 삭제 | `rounded-lg px-4 py-2 text-sm font-medium text-red-700 hover:bg-red-50` |

카드 안의 버튼은 `px-4 py-1.5`로 작게 쓰고, '뉴스 저장'은 hover 때 옅은 indigo로 바꾼다. 누르면 살짝 줄어든다(`transition active:scale-95`).

모든 버튼과 링크에 공통으로 적용한다.

- 키보드 초점: `focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600`
- 비활성: `disabled:cursor-not-allowed disabled:opacity-50`
- 커서: `cursor-pointer` (Tailwind 4는 버튼에 기본으로 주지 않는다)

## 5. 카테고리 관리

- '+ 카테고리 추가'를 누르면 대화상자를 연다. 입력 항목은 **이름**과 **설명(분류 기준)**이며 둘 다 필수다.
- 같은 이름이 있으면 입력란 아래에 오류를 표시한다.
- 수정·삭제: 사용자 카테고리를 선택하면 카테고리 바 아래에 '수정', '삭제' 버튼을 보여준다. '전체'와 '미분류'에는 없다.
- 삭제 전에는 "이 카테고리의 기사는 '미분류'가 됩니다."를 확인받는다.
- 추가·수정 후에는 '다시 분류' 버튼을 안내한다.
- 대화상자: `<dialog>`를 사용한다. `m-auto w-full max-w-md rounded-xl p-6 shadow-xl backdrop:bg-black/40`
- 입력란: `w-full rounded-lg border border-gray-300 px-3 py-2 text-sm`

## 6. 상태별 화면

| 상태 | 표시 |
|---|---|
| 처음 로딩 | 카드 모양 스켈레톤 6개 (`animate-pulse`) |
| 기사 없음 | "아직 가져온 뉴스가 없습니다." + '뉴스 가져오기' 버튼 |
| 선택한 카테고리에 기사 없음 | "이 카테고리의 뉴스가 없습니다." |
| 가져오는 중 | 버튼 비활성화, "가져오는 중… (3/20)"처럼 진행 상황 표시. 기존 카드는 유지 |
| 재실행 대기 중 | 버튼 비활성화, 남은 시간 표시 |
| 가져오기 실패 | 카테고리 바 위에 오류 배너. 실패한 기사는 다음에 다시 시도한다고 안내 |
| 노션 저장 중 | 해당 카드의 버튼만 "저장 중…" |
| 노션 저장됨 | "저장됨 ✓" (`bg-emerald-50 text-emerald-700`), 다시 누르면 노션에서 삭제 |
| 노션 삭제 중 | 해당 카드의 버튼만 "삭제 중…" |
| 노션 미연결 | 버튼을 '노션 연결'로 표시 |
| 노션 연결 만료 | 버튼을 '다시 연결'로 표시 |

## 7. 접근성

- 카테고리 선택 상태는 `aria-pressed`로 알린다. 색에만 의존하지 않는다. 카테고리 색은 보조 수단이며 이름을 항상 함께 표시한다.
- 진행 상황과 결과 메시지는 `aria-live="polite"` 영역에 표시한다.
- 새 창으로 여는 링크에는 `rel="noopener noreferrer"`를 붙인다.
