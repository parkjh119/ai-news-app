# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## 현재 상태

초기 스캐폴드 단계다. `src/app/`에는 기본 레이아웃, "Hello world" 페이지, `globals.css`만 있다. `PRD.md`(한국어)에 적힌 기능은 모두 **계획일 뿐 구현되지 않았다**. 계획한 스택의 의존성(Clerk, Neon + Drizzle, Anthropic SDK, MCP SDK, rss-parser, zod)은 이미 `package.json`에 있지만 아직 이를 사용하는 코드는 없다. 의도는 `PRD.md`를 기준으로 삼되, 기능이 있다고 가정하기 전에 코드를 먼저 확인한다.

## 명령어

- `npm run dev` — 개발 서버 (http://localhost:3000)
- `npm run build` / `npm run start` — 프로덕션 빌드 / 실행
- `npm run lint` — ESLint (flat config, `eslint.config.mjs`)
- 테스트 러너는 설정되어 있지 않다.

## 커스텀 명령

- `/news-workflow <브랜치-이름>` — 새 기능 브랜치 생성부터 main 병합까지의 개발 흐름. 정의 파일은 `.claude/commands/news-workflow.md`다.
  1. 현재 브랜치와 작업 트리를 확인하고, main이 아니면 경고한다.
  2. 브랜치를 만든다. 이름을 생략하면 기능 설명을 받아 영어 소문자·하이픈 이름을 제안하고 확인받는다.
  3. 기술 스택과 컨벤션을 안내하고, "완료" 또는 "done" 입력을 기다린다.
  4. 변경 파일을 보여 주고 한국어 커밋 메시지를 제안해, 확인받은 뒤 커밋하고 main에 `--no-ff`로 병합한다.
  5. 브랜치명, 변경 파일, 커밋 메시지, 병합 시각, 다음 추천 작업을 요약한다.

## Next.js 버전 주의사항

Next.js 16.5.1과 React 19를 쓰며, 예전 Next.js와 다르다. `AGENTS.md`는 Next.js 코드를 작성하기 전에 `node_modules/next/dist/docs/`의 관련 가이드를 읽도록 요구한다. `next.config.ts`에는 `cacheComponents`와 `partialPrefetching`이 켜져 있고, Tailwind 4는 PostCSS가 아닌 Turbopack 규칙으로 연결되어 있다. 레이아웃은 전역 `LayoutProps<"/">` 타입을 쓴다. 경로 별칭은 `@/*` → `src/*`이다.

## UI 가이드

화면이나 컴포넌트를 만들거나 고치기 전에 [`ui.md`](ui.md)를 읽고 따른다. 색·글자·간격 등 Tailwind 클래스 기준, 대시보드 배치, 상태별 화면, 접근성 기준이 정리되어 있다. 기능 요구사항은 `PRD.md`가 기준이다.

## 계획된 아키텍처 (PRD.md 기준)

AI 뉴스 카드 앱이다. 사용자가 '뉴스 가져오기'를 누르면 서버가 RSS 피드 두 개(TechCrunch AI, The Verge AI)를 읽어 원문 URL로 중복을 제거하고, 새 기사를 Claude로 한국어 번역·요약·분류한다. 결과는 카드로 보여주고, 사용자는 카드를 자기 노션에 저장할 수 있다.

여러 파일에 걸치는 설계 포인트:

- **공용 vs 사용자별 데이터.** `articles`(번역·요약)는 모든 사용자가 공유한다. `categories`, `user_articles`(카테고리 지정과 노션 페이지 ID), `notion_connections`는 사용자별이다. 사용자별 테이블의 모든 쿼리는 Clerk 사용자 ID로 범위를 제한해야 하며, 다른 사용자의 데이터가 보이면 안 된다.
- **인증.** Clerk가 모든 화면과 API 라우트를 보호한다.
- **Claude 호출.** 모델은 `claude-opus-5-5`, effort `low`다(대안인 Haiku 5.5는 아직 미정). 출력은 structured outputs(`client.messages.parse()` + zod)로 받는다. 분류 결과는 요청한 사용자 본인의 카테고리 중 하나로만 제한해야 한다.
- **수집 제한.** 버튼을 눌렀을 때만 수집하며 cron은 쓰지 않는다. 출처당 1회 최대 10건, 사용자별 재실행 대기시간을 두고, 서버리스 실행 시간 제한을 넘지 않도록 기사를 몇 건씩 나눠 처리한다. 실패한 기사는 다음 수집 때 다시 시도한다. RSS 내용만 쓰고 기사 원문 페이지는 수집하지 않는다.
- **노션.** 서버가 MCP 클라이언트로서 `https://mcp.notion.com/mcp`에 접속해 사용자별 OAuth 토큰(암호화 저장)으로 도구를 직접 호출한다. 저장 과정에는 LLM을 쓰지 않는다. 첫 저장 때 'AI 뉴스' 데이터베이스를 만들고 이후에는 같은 곳에 추가한다. 저장된 페이지 ID로 중복 저장을 막아 멱등하게 동작해야 한다.
- **카테고리.** 기사 하나에 카테고리는 1개다. 카테고리를 삭제하면 해당 기사는 '미분류'가 된다. 카테고리를 수정한 뒤에는 '다시 분류' 동작으로 기존 기사에 반영한다. 가입 시 기본 카테고리 6개가 만들어진다(PRD §4.4).
- **비밀 정보.** API 키와 토큰은 서버에서만 사용한다.
