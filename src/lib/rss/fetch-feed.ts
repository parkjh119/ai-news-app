import Parser from "rss-parser";

import type { NewsSource } from "./sources";

export type FeedArticle = {
  url: string;
  source: NewsSource;
  originalTitle: string;
  author: string | null;
  rssContent: string;
  publishedAt: Date;
};

const parser = new Parser({
  timeout: 10_000,
  headers: { "User-Agent": "ai-news-reader/0.1" },
});

// 같은 기사가 쿼리스트링(utm 등)이나 해시만 달라 중복 저장되지 않도록
// 중복 판단용 URL에서 이 둘을 제거한다.
export function normalizeUrl(raw: string): string | null {
  try {
    const url = new URL(raw.trim());
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    url.search = "";
    url.hash = "";
    return url.toString();
  } catch {
    return null;
  }
}

function stripHtml(html: string): string {
  return html
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

// 피드 하나를 읽어 정규화한다. 네트워크·파싱 오류는 호출한 쪽에서 처리한다.
// 필수 값(URL, 제목, 게시일)이 없거나 올바르지 않은 항목은 건너뛴다.
export async function fetchFeed(
  source: NewsSource,
  feedUrl: string,
): Promise<FeedArticle[]> {
  const feed = await parser.parseURL(feedUrl);
  const result: FeedArticle[] = [];

  for (const item of feed.items) {
    const url = item.link ? normalizeUrl(item.link) : null;
    const title = item.title?.trim();
    const publishedAt = new Date(item.isoDate ?? item.pubDate ?? "");
    if (!url || !title || Number.isNaN(publishedAt.getTime())) continue;

    const text = item.contentSnippet?.trim() || stripHtml(item.content ?? "");

    result.push({
      url,
      source,
      originalTitle: title,
      author: (item.creator ?? item.author)?.trim() || null,
      rssContent: text,
      publishedAt,
    });
  }

  return result;
}
