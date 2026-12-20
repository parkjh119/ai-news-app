import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { UserButton } from "@clerk/nextjs";
import { auth } from "@clerk/nextjs/server";
import { and, desc, eq, isNotNull } from "drizzle-orm";

import { db } from "@/db";
import { articles, categories, userArticles } from "@/db/schema";
import { NewsBoard } from "./news-board";

export const metadata: Metadata = {
  title: "AI 뉴스 수집기",
};

export default function DashboardPage() {
  return (
    <>
      <header className="sticky top-0 z-10 border-b border-gray-200 bg-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <h1 className="text-lg font-bold text-gray-900">AI 뉴스 수집기</h1>
          <div className="flex items-center gap-3">
            {/* 수집 기능은 아직 구현 전이다. */}
            <button
              type="button"
              disabled
              title="준비 중"
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              뉴스 가져오기
            </button>
            <Suspense>
              <UserButton />
            </Suspense>
          </div>
        </div>
      </header>
      <main className="mx-auto mt-6 max-w-6xl px-4 pb-10 sm:px-6">
        <Suspense fallback={<Skeleton />}>
          <News />
        </Suspense>
      </main>
    </>
  );
}

async function News() {
  const { userId } = await auth();
  // "/"에서 로그인 모달을 띄운다.
  if (!userId) redirect("/");

  const [categoryRows, articleRows] = await Promise.all([
    db
      .select({ id: categories.id, name: categories.name })
      .from(categories)
      .where(eq(categories.userId, userId))
      .orderBy(desc(categories.createdAt), categories.name),
    // 기사는 공용이고, 카테고리 지정과 노션 저장 여부만 사용자별이다.
    db
      .select({
        id: articles.id,
        url: articles.url,
        source: articles.source,
        title: articles.titleKo,
        summary: articles.summaryKo,
        publishedAt: articles.publishedAt,
        categoryId: userArticles.categoryId,
        notionPageId: userArticles.notionPageId,
      })
      .from(articles)
      .leftJoin(
        userArticles,
        and(
          eq(userArticles.articleId, articles.id),
          eq(userArticles.userId, userId),
        ),
      )
      // 번역·요약이 끝난 기사만 보여준다.
      .where(and(isNotNull(articles.titleKo), isNotNull(articles.summaryKo)))
      .orderBy(desc(articles.publishedAt)),
  ]);

  return (
    <NewsBoard
      categories={categoryRows}
      articles={articleRows.map(({ notionPageId, ...article }) => ({
        ...article,
        saved: notionPageId !== null,
      }))}
    />
  );
}

function Skeleton() {
  return (
    <div
      aria-label="불러오는 중"
      className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3"
    >
      {Array.from({ length: 6 }, (_, i) => (
        <div
          key={i}
          className="h-64 animate-pulse rounded-xl border border-gray-200 bg-white"
        />
      ))}
    </div>
  );
}
