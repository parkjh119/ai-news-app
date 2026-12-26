import { auth } from "@clerk/nextjs/server";
import { and, eq, ne } from "drizzle-orm";
import { z } from "zod";

import { db } from "@/db";
import { articles, categories, userArticles } from "@/db/schema";
import { saveArticleToNotion, trashNotionPage } from "@/lib/notion/save-article";

export const maxDuration = 60;

export async function POST(
  _request: Request,
  { params }: RouteContext<"/api/news/[id]/save">,
) {
  const { userId } = await auth();
  if (!userId) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  if (!z.uuid().safeParse(id).success) {
    return Response.json({ error: "not_found" }, { status: 404 });
  }

  const ownRow = and(
    eq(userArticles.userId, userId),
    eq(userArticles.articleId, id),
  );

  try {
    // 번역과 분류가 끝난 기사(이 사용자의 user_articles 행이 있는 기사)만 저장한다.
    // 여기서 행을 새로 만들면 그 기사는 분류 대상에서 빠지게 된다.
    const [row] = await db
      .select({
        url: articles.url,
        title: articles.titleKo,
        summary: articles.summaryKo,
        publishedAt: articles.publishedAt,
        category: categories.name,
        notionPageId: userArticles.notionPageId,
      })
      .from(userArticles)
      .innerJoin(articles, eq(articles.id, userArticles.articleId))
      .leftJoin(
        categories,
        and(
          eq(categories.id, userArticles.categoryId),
          eq(categories.userId, userId),
        ),
      )
      .where(ownRow);

    if (!row || row.title === null || row.summary === null) {
      return Response.json({ error: "not_ready" }, { status: 409 });
    }
    if (row.notionPageId !== null) {
      return Response.json({ saved: true });
    }

    const notionPageId = await saveArticleToNotion({
      url: row.url,
      title: row.title,
      summary: row.summary,
      category: row.category,
      publishedAt: row.publishedAt,
    });
    await db.update(userArticles).set({ notionPageId }).where(ownRow);

    return Response.json({ saved: true });
  } catch (error) {
    console.error("노션 저장 실패", id, error);
    return Response.json({ error: "save_failed" }, { status: 500 });
  }
}

// 저장 취소: 노션 페이지를 휴지통으로 보내고 저장 기록을 지운다.
export async function DELETE(
  _request: Request,
  { params }: RouteContext<"/api/news/[id]/save">,
) {
  const { userId } = await auth();
  if (!userId) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  if (!z.uuid().safeParse(id).success) {
    return Response.json({ error: "not_found" }, { status: 404 });
  }

  const ownRow = and(
    eq(userArticles.userId, userId),
    eq(userArticles.articleId, id),
  );

  try {
    const [row] = await db
      .select({ notionPageId: userArticles.notionPageId })
      .from(userArticles)
      .where(ownRow);

    if (row?.notionPageId) {
      // 같은 페이지를 저장한 다른 사용자가 있으면 내 저장 기록만 지운다.
      const others = await db
        .select({ articleId: userArticles.articleId })
        .from(userArticles)
        .where(
          and(
            eq(userArticles.notionPageId, row.notionPageId),
            ne(userArticles.userId, userId),
          ),
        )
        .limit(1);
      if (others.length === 0) await trashNotionPage(row.notionPageId);

      await db.update(userArticles).set({ notionPageId: null }).where(ownRow);
    }

    return Response.json({ saved: false });
  } catch (error) {
    console.error("노션 삭제 실패", id, error);
    return Response.json({ error: "delete_failed" }, { status: 500 });
  }
}
