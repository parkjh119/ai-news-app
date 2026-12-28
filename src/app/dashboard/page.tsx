import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { UserButton } from "@clerk/nextjs";
import { auth } from "@clerk/nextjs/server";
import { and, count, desc, eq } from "drizzle-orm";

import { db } from "@/db";
import { articles, categories, userArticles } from "@/db/schema";
import { FetchNewsButton } from "./fetch-news-button";
import { NewsBoard } from "./news-board";

// 번역 전 기사는 RSS 원문 요약을 임시로 보여준다. (카드 4줄에 맞는 길이)
const SUMMARY_PREVIEW_LENGTH = 300;

function previewSummary(text: string) {
  return text.length > SUMMARY_PREVIEW_LENGTH
    ? `${text.slice(0, SUMMARY_PREVIEW_LENGTH).trimEnd()}…`
    : text;
}

export const metadata: Metadata = {
  title: "AI 뉴스 수집기",
};

export default function DashboardPage() {
  return (
    <>
      <header className="sticky top-0 z-10 border-b border-gray-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          {/* 좁은 화면에서는 버튼과 겹치지 않도록 배지를 제목 아래에 둔다. */}
          <div className="flex flex-col items-start sm:flex-row sm:items-center sm:gap-3">
            <h1 className="text-lg font-bold text-gray-900">AI 뉴스 수집기</h1>
            <Suspense
              fallback={
                <div className="h-6 w-24 animate-pulse rounded-full bg-gray-200" />
              }
            >
              <NewsCount />
            </Suspense>
          </div>
          <div className="flex items-center gap-3">
            <FetchNewsButton />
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

// 수집된 뉴스 총 개수. 카테고리·검색 조건과 상관없이 DB의 전체 기사를 센다.
async function NewsCount() {
  const { userId } = await auth();
  if (!userId) return null;

  const [{ total }] = await db.select({ total: count() }).from(articles);

  return (
    <p className="whitespace-nowrap rounded-full bg-gray-100 px-3 py-1 text-xs font-medium text-gray-600">
      <span className="tabular-nums">총 {total}개의 뉴스</span>
    </p>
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
        titleKo: articles.titleKo,
        originalTitle: articles.originalTitle,
        summaryKo: articles.summaryKo,
        rssContent: articles.rssContent,
        publishedAt: articles.publishedAt,
        categoryId: userArticles.categoryId,
        notionPageId: userArticles.notionPageId,
        assignedUserId: userArticles.userId,
      })
      .from(articles)
      .leftJoin(
        userArticles,
        and(
          eq(userArticles.articleId, articles.id),
          eq(userArticles.userId, userId),
        ),
      )
      .orderBy(desc(articles.publishedAt)),
  ]);

  return (
    <NewsBoard
      categories={categoryRows}
      articles={articleRows.map(
        ({
          titleKo,
          originalTitle,
          summaryKo,
          rssContent,
          notionPageId,
          assignedUserId,
          ...article
        }) => ({
          ...article,
          // Claude 번역·요약을 붙이기 전까지는 원문 제목과 RSS 요약으로 대체한다.
          title: titleKo ?? originalTitle,
          summary: summaryKo ?? previewSummary(rssContent),
          saved: notionPageId !== null,
          // 번역과 분류가 끝나야 노션에 저장할 수 있다.
          savable:
            titleKo !== null && summaryKo !== null && assignedUserId !== null,
        }),
      )}
    />
  );
}

// 뉴스 카드와 같은 배치의 자리표시자를 6개 보여준다.
function Skeleton() {
  return (
    <div
      role="status"
      className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3"
    >
      <span className="sr-only">뉴스를 불러오는 중입니다.</span>
      {Array.from({ length: 6 }, (_, i) => (
        <SkeletonCard key={i} />
      ))}
    </div>
  );
}

function SkeletonCard() {
  return (
    <div
      aria-hidden
      className="animate-pulse rounded-xl border border-gray-200 bg-white p-5 shadow-sm"
    >
      {/* 카테고리 배지, 출처, 게시일 */}
      <div className="flex items-center gap-2">
        <div className="h-5 w-16 rounded-full bg-gray-200" />
        <div className="h-3 w-20 rounded bg-gray-100" />
        <div className="h-3 w-16 rounded bg-gray-100" />
      </div>
      {/* 제목 2줄 */}
      <div className="mt-4 space-y-2">
        <div className="h-5 w-full rounded bg-gray-200" />
        <div className="h-5 w-2/3 rounded bg-gray-200" />
      </div>
      {/* 요약 4줄 */}
      <div className="mt-4 space-y-3">
        <div className="h-4 w-full rounded bg-gray-100" />
        <div className="h-4 w-full rounded bg-gray-100" />
        <div className="h-4 w-5/6 rounded bg-gray-100" />
        <div className="h-4 w-1/2 rounded bg-gray-100" />
      </div>
      {/* 원문 보기, 뉴스 저장 */}
      <div className="mt-6 flex items-center justify-between border-t border-gray-100 pt-3">
        <div className="h-4 w-16 rounded bg-gray-100" />
        <div className="h-8 w-24 rounded-full bg-gray-200" />
      </div>
    </div>
  );
}
