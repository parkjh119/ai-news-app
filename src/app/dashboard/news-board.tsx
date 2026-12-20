"use client";

import { useState } from "react";

type Category = { id: string; name: string };

type Article = {
  id: string;
  url: string;
  source: "techcrunch" | "theverge";
  title: string | null;
  summary: string | null;
  publishedAt: Date;
  categoryId: string | null;
  saved: boolean;
};

const SOURCE_NAMES = { techcrunch: "TechCrunch", theverge: "The Verge" };

// 서버와 브라우저의 결과가 같도록 시간대를 고정한다.
const dateFormat = new Intl.DateTimeFormat("ko-KR", {
  timeZone: "Asia/Seoul",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const ALL = "all";
const UNCATEGORIZED = "none";

const focusRing =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600";

export function NewsBoard({
  categories,
  articles,
}: {
  categories: Category[];
  articles: Article[];
}) {
  const [selected, setSelected] = useState(ALL);

  const names = new Map(categories.map((c) => [c.id, c.name]));
  const filters = [
    { id: ALL, name: "전체" },
    ...categories,
    ...(articles.some((a) => a.categoryId === null)
      ? [{ id: UNCATEGORIZED, name: "미분류" }]
      : []),
  ];
  const visible = articles.filter(
    (a) => selected === ALL || (a.categoryId ?? UNCATEGORIZED) === selected,
  );

  return (
    <>
      <nav aria-label="카테고리" className="flex flex-wrap items-center gap-2">
        {filters.map((filter) => (
          <button
            key={filter.id}
            type="button"
            aria-pressed={selected === filter.id}
            onClick={() => setSelected(filter.id)}
            className={`cursor-pointer rounded-full border px-4 py-1.5 text-sm font-medium ${focusRing} ${
              selected === filter.id
                ? "border-gray-900 bg-gray-900 text-white"
                : "border-gray-200 bg-white text-gray-700 hover:bg-gray-100"
            }`}
          >
            {filter.name}
          </button>
        ))}
        {/* 카테고리 관리 기능은 아직 구현 전이다. */}
        <button
          type="button"
          disabled
          title="준비 중"
          className="rounded-full border border-dashed border-gray-300 px-4 py-1.5 text-sm font-medium text-gray-500 disabled:cursor-not-allowed disabled:opacity-50"
        >
          + 카테고리 추가
        </button>
      </nav>

      {visible.length === 0 ? (
        <p className="mt-6 py-16 text-center text-sm text-gray-500">
          {articles.length === 0
            ? "아직 가져온 뉴스가 없습니다."
            : "이 카테고리의 뉴스가 없습니다."}
        </p>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {visible.map((article) => (
            <NewsCard
              key={article.id}
              article={article}
              category={names.get(article.categoryId ?? "") ?? "미분류"}
            />
          ))}
        </div>
      )}
    </>
  );
}

function NewsCard({
  article,
  category,
}: {
  article: Article;
  category: string;
}) {
  return (
    <article className="flex flex-col rounded-xl border border-gray-200 bg-white p-5 shadow-sm transition-shadow hover:shadow-md">
      <div className="flex flex-wrap items-center gap-2 text-xs text-gray-500">
        <span className="rounded-full bg-indigo-50 px-2 py-0.5 font-medium text-indigo-700">
          {category}
        </span>
        <span>{SOURCE_NAMES[article.source]}</span>
        <time dateTime={article.publishedAt.toISOString()}>
          {dateFormat.format(article.publishedAt)}
        </time>
      </div>
      <h2 className="mt-3 line-clamp-2 text-lg font-semibold leading-snug text-gray-900">
        {article.title}
      </h2>
      <p className="mt-2 line-clamp-4 text-[15px] leading-7 text-gray-700">
        {article.summary}
      </p>
      <div className="mt-auto flex items-center justify-between pt-4">
        <a
          href={article.url}
          target="_blank"
          rel="noopener noreferrer"
          className={`text-sm font-medium text-gray-500 hover:text-gray-900 ${focusRing}`}
        >
          원문 보기 ↗
        </a>
        {article.saved ? (
          <span className="rounded-lg bg-emerald-50 px-3 py-1.5 text-sm font-medium text-emerald-700">
            저장됨 ✓
          </span>
        ) : (
          // 노션 저장 기능은 아직 구현 전이다.
          <button
            type="button"
            disabled
            title="준비 중"
            className="rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-sm font-medium text-gray-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Notion 저장
          </button>
        )}
      </div>
    </article>
  );
}
