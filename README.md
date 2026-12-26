# AI 뉴스 수집기

해외 AI 뉴스를 버튼 한 번으로 RSS에서 가져와, Claude가 한국어로 번역·요약·분류하고 카드로 보여주는 웹 앱입니다. 남겨두고 싶은 뉴스는 노션 데이터베이스에 저장할 수 있습니다.

## 기능

| 기능 | 상태 |
|---|---|
| Clerk 로그인 (비로그인 API 요청은 401) | 구현 |
| RSS 뉴스 가져오기 (TechCrunch AI, The Verge AI), 원문 URL로 중복 제거 | 구현 |
| Claude 한국어 번역·요약·분류 | 구현 |
| 카테고리 필터, 페이지 나누기 | 구현 |
| 노션 데이터베이스에 뉴스 저장 | 구현 (공용 토큰 방식) |
| 카테고리 추가·수정·삭제, 다시 분류 | 예정 |
| 사용자별 노션 OAuth 연결 | 예정 |

전체 요구사항은 [`PRD.md`](PRD.md), 화면 기준은 [`ui.md`](ui.md)에 있습니다.

## 기술 구성

- Next.js 16 (App Router), React 19, TypeScript
- Tailwind CSS 4
- Clerk (로그인)
- Neon Postgres, Drizzle ORM
- Claude API (`claude-opus-5-5`, effort `low`)
- 노션 API, `rss-parser`, `zod`

## 시작하기

### 준비물

- Node.js 20.9 이상
- [Clerk](https://dashboard.clerk.com) 애플리케이션
- [Neon](https://console.neon.tech) 데이터베이스
- [Anthropic API](https://console.anthropic.com) 키
- 노션 [내부 통합](https://www.notion.so/my-integrations)과 저장할 데이터베이스

### 1. 설치

```bash
git clone https://github.com/parkjh119/ai-news-app.git
cd ai-news-app
npm install
```

### 2. 환경 변수

프로젝트 루트에 `.env.local` 파일을 만듭니다. 이 파일은 저장소에 커밋하지 않습니다.

```bash
# Clerk
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=
CLERK_SECRET_KEY=

# Neon Postgres
DATABASE_URL=

# Anthropic API
ANTHROPIC_API_KEY=

# 노션 내부 통합 토큰과 저장할 데이터베이스 ID
NOTION_API_KEY=
NOTION_DATABASE_ID=
```

### 3. 노션 데이터베이스

아래 속성을 가진 데이터베이스를 만들고, 데이터베이스의 '연결' 메뉴에서 통합을 추가합니다. 속성 이름과 유형이 같아야 합니다.

| 속성 | 유형 |
|---|---|
| 제목 | 제목 |
| 요약 | 텍스트 |
| 출처 | URL |
| 카테고리 | 선택 |
| 날짜 | 날짜 |

`NOTION_DATABASE_ID`는 데이터베이스 URL에 있는 32자리 ID입니다.

### 4. DB 테이블 만들기

```bash
npm run db:migrate
```

### 5. 실행

```bash
npm run dev
```

[http://localhost:3000](http://localhost:3000)에서 로그인한 뒤 [http://localhost:3000/dashboard](http://localhost:3000/dashboard)로 이동합니다.

## 사용법

1. **뉴스 가져오기**를 누릅니다. 출처당 최신 기사를 최대 10건 가져와 번역·요약·분류합니다. 다시 누르려면 10초를 기다려야 합니다.
2. 카테고리 버튼으로 골라 봅니다. 기본 카테고리는 모델·연구, 제품·서비스, 기업·투자, 정책·규제, 인프라·반도체, 기타입니다.
3. 카드의 **뉴스 저장**을 누르면 노션에 저장되고 버튼이 **저장됨**으로 바뀝니다. 같은 원문 URL은 다시 만들지 않습니다.
4. **저장됨**을 다시 누르면 노션 페이지를 휴지통으로 보냅니다.

## 명령어

| 명령어 | 설명 |
|---|---|
| `npm run dev` | 개발 서버 |
| `npm run build` | 프로덕션 빌드 |
| `npm run start` | 프로덕션 실행 |
| `npm run lint` | ESLint |
| `npm run db:generate` | 스키마 변경으로 마이그레이션 생성 |
| `npm run db:migrate` | 마이그레이션 적용 |

## 프로젝트 구조

```
src/
├── app/
│   ├── api/news/        # 수집(fetch), 처리(process), 노션 저장([id]/save)
│   ├── dashboard/       # 뉴스 카드 화면
│   └── page.tsx         # 로그인 화면
├── components/          # 로그인 모달
├── db/                  # Drizzle 스키마와 연결
├── lib/
│   ├── claude/          # 번역·요약·분류
│   ├── news/            # 처리 파이프라인
│   ├── notion/          # 노션 저장
│   └── rss/             # RSS 수집
└── proxy.ts             # API 인증
drizzle/                 # DB 마이그레이션
```

## 주의사항

- **노션 저장은 공용 토큰을 씁니다.** 로그인한 사용자 누구나 `NOTION_DATABASE_ID`의 데이터베이스에 저장하게 됩니다. 다른 사람에게 공개하기 전에 사용자별 노션 연결로 바꿔야 합니다.
- 번역·요약·분류는 Claude API 비용이 발생합니다.
- RSS에 담긴 내용만 사용하며 기사 원문 페이지는 수집하지 않습니다.
