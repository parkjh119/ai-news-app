import { db } from "@/db";
import { articles } from "@/db/schema";
import { fetchFeed, type FeedArticle } from "./fetch-feed";
import { MAX_PER_SOURCE, SOURCES } from "./sources";

// 최신순으로 정렬하고 URL 중복을 제거한 뒤 limit건까지 자른다.
export function selectRecent(
  items: FeedArticle[],
  limit = MAX_PER_SOURCE,
): FeedArticle[] {
  const seen = new Set<string>();

  return items
    .sort((a, b) => b.publishedAt.getTime() - a.publishedAt.getTime())
    .filter((a) => {
      if (seen.has(a.url)) return false;
      seen.add(a.url);
      return true;
    })
    .slice(0, limit);
}

export type IngestResult = {
  fetched: number; // 저장을 시도한 기사 수
  inserted: number; // 새로 저장된 기사 수
  skipped: number; // 이미 저장되어 있어 건너뛴 기사 수 (URL 중복)
  failedSources: string[];
};

export async function ingestNews(): Promise<IngestResult> {
  const settled = await Promise.allSettled(
    SOURCES.map(async ({ source, feedUrl }) =>
      selectRecent(await fetchFeed(source, feedUrl)),
    ),
  );

  const failedSources: string[] = [];
  const items: FeedArticle[] = [];
  settled.forEach((r, i) => {
    if (r.status === "fulfilled") items.push(...r.value);
    else failedSources.push(SOURCES[i].source);
  });

  if (items.length === 0) {
    return { fetched: 0, inserted: 0, skipped: 0, failedSources };
  }

  // url은 unique이므로 이미 저장된 기사는 무시한다. (번역·요약 컬럼은 null로 둔다.)
  const inserted = await db
    .insert(articles)
    .values(items)
    .onConflictDoNothing({ target: articles.url })
    .returning({ id: articles.id });

  return {
    fetched: items.length,
    inserted: inserted.length,
    skipped: items.length - inserted.length,
    failedSources,
  };
}
