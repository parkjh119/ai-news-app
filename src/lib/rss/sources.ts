import type { articles } from "@/db/schema";

export type NewsSource = (typeof articles.$inferInsert)["source"];

export const SOURCES: { source: NewsSource; feedUrl: string }[] = [
  {
    source: "techcrunch",
    feedUrl: "https://techcrunch.com/category/artificial-intelligence/feed/",
  },
  {
    source: "theverge",
    feedUrl:
      "https://www.theverge.com/rss/ai-artificial-intelligence/index.xml",
  },
];

// 출처당 최대 수집 건수 (PRD §4.2). 기간 제한은 두지 않고 피드의 최신 기사부터 가져온다.
export const MAX_PER_SOURCE = 10;

// 사용자별 '뉴스 가져오기' 재실행 대기시간
export const COOLDOWN_MS = 10 * 1000;
