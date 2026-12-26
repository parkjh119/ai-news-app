// 서버에서만 import한다.
// NOTION_API_KEY(내부 통합 토큰)로 NOTION_DATABASE_ID의 데이터베이스에 기사를 저장한다.
// 데이터베이스 속성: 제목(title), 요약(text), 출처(url), 카테고리(select), 날짜(date)

const API = "https://api.notion.com/v1";
const NOTION_VERSION = "2025-09-03";
const TEXT_LIMIT = 2000; // 노션 text 객체 하나의 최대 길이

export type NotionArticle = {
  url: string;
  title: string;
  summary: string;
  category: string | null; // null = 미분류
  publishedAt: Date;
};

class NotionError extends Error {
  status: number;

  constructor(status: number, detail: string) {
    super(`노션 API 오류 ${status}: ${detail}`);
    this.status = status;
  }
}

async function notion<T>(
  path: string,
  body?: unknown,
  method = body ? "POST" : "GET",
): Promise<T> {
  const token = process.env.NOTION_API_KEY;
  if (!token) throw new Error("NOTION_API_KEY가 설정되지 않았습니다.");

  const res = await fetch(`${API}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      "Notion-Version": NOTION_VERSION,
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) {
    throw new NotionError(res.status, await res.text());
  }
  return res.json() as Promise<T>;
}

async function findDataSourceId() {
  const databaseId = process.env.NOTION_DATABASE_ID;
  if (!databaseId) throw new Error("NOTION_DATABASE_ID가 설정되지 않았습니다.");

  const database = await notion<{ data_sources: { id: string }[] }>(
    `/databases/${databaseId}`,
  );
  return database.data_sources[0].id;
}

const text = (content: string) => [
  { text: { content: content.slice(0, TEXT_LIMIT) } },
];

// 날짜는 카드 표시와 같도록 서울 시간 기준으로 넣는다. (en-CA = YYYY-MM-DD)
const dateFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Seoul",
});

async function findOrCreatePage(article: NotionArticle) {
  const dataSourceId = await findDataSourceId();

  // 같은 원문 URL의 페이지가 있으면 다시 만들지 않는다.
  const found = await notion<{ results: { id: string }[] }>(
    `/data_sources/${dataSourceId}/query`,
    { filter: { property: "출처", url: { equals: article.url } }, page_size: 1 },
  );
  if (found.results.length > 0) return found.results[0].id;

  const page = await notion<{ id: string }>("/pages", {
    parent: { type: "data_source_id", data_source_id: dataSourceId },
    properties: {
      제목: { title: text(article.title) },
      요약: { rich_text: text(article.summary) },
      출처: { url: article.url },
      날짜: { date: { start: dateFormat.format(article.publishedAt) } },
      // select 옵션 이름에는 쉼표를 쓸 수 없다. 옵션이 없으면 노션이 새로 만든다.
      ...(article.category && {
        카테고리: { select: { name: article.category.replaceAll(",", " ") } },
      }),
    },
  });
  return page.id;
}

// 동시에 들어온 같은 기사의 저장 요청은 하나로 합친다. (서버 인스턴스 안에서만)
const inFlight = new Map<string, Promise<string>>();

export function saveArticleToNotion(article: NotionArticle) {
  let pending = inFlight.get(article.url);
  if (!pending) {
    pending = findOrCreatePage(article).finally(() =>
      inFlight.delete(article.url),
    );
    inFlight.set(article.url, pending);
  }
  return pending;
}

// 페이지를 휴지통으로 보낸다. 노션에서 이미 지운 페이지면 그대로 성공으로 본다.
export async function trashNotionPage(pageId: string) {
  try {
    await notion(`/pages/${pageId}`, { in_trash: true }, "PATCH");
  } catch (error) {
    if (!(error instanceof NotionError)) throw error;
    if (error.status === 404) return;

    const page = await notion<{ in_trash: boolean }>(`/pages/${pageId}`);
    if (!page.in_trash) throw error;
  }
}
