"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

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
  savable: boolean;
};

type SaveState =
  | "unsaved"
  | "saving"
  | "saveError"
  | "saved"
  | "deleting"
  | "deleteError";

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

const PAGE_SIZE = 9;

// 현재 페이지 주변만 보여주고 나머지는 말줄임(null)으로 줄인다. 예: 1 … 4 5 6 … 12
function pageItems(current: number, total: number): (number | null)[] {
  const pages = new Set(
    [1, total, current - 1, current, current + 1].filter(
      (p) => p >= 1 && p <= total,
    ),
  );
  const sorted = [...pages].sort((a, b) => a - b);
  const items: (number | null)[] = [];
  sorted.forEach((p, i) => {
    if (i > 0 && p - sorted[i - 1] > 1) items.push(null);
    items.push(p);
  });
  return items;
}

// 카테고리마다 고정된 색을 준다. (ID 해시로 고르므로 추가·삭제해도 색이 바뀌지 않는다)
const PALETTE = [
  { dot: "bg-sky-500", badge: "bg-sky-50 text-sky-700" },
  { dot: "bg-violet-500", badge: "bg-violet-50 text-violet-700" },
  { dot: "bg-amber-500", badge: "bg-amber-50 text-amber-700" },
  { dot: "bg-rose-500", badge: "bg-rose-50 text-rose-700" },
  { dot: "bg-teal-500", badge: "bg-teal-50 text-teal-700" },
  { dot: "bg-fuchsia-500", badge: "bg-fuchsia-50 text-fuchsia-700" },
  { dot: "bg-orange-500", badge: "bg-orange-50 text-orange-700" },
  { dot: "bg-lime-600", badge: "bg-lime-50 text-lime-700" },
];
const NEUTRAL = { dot: "bg-gray-400", badge: "bg-gray-100 text-gray-600" };

function colorOf(id: string | null) {
  if (!id) return NEUTRAL;
  let hash = 0;
  for (const ch of id) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return PALETTE[hash % PALETTE.length];
}

const focusRing =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600";

// 뉴스 삭제(X 버튼) 진행 상태
type RemoveState = "removing" | "removeError" | "removed";

export function NewsBoard({
  categories,
  articles: allArticles,
}: {
  categories: Category[];
  articles: Article[];
}) {
  const router = useRouter();
  const [selected, setSelected] = useState(ALL);
  const [requestedPage, setRequestedPage] = useState(1);
  // 입력 중인 값(keyword)과 [검색]·Enter로 확정한 검색어(query)를 나눈다.
  const [keyword, setKeyword] = useState("");
  const [query, setQuery] = useState("");
  // 필터나 페이지를 바꿔도 저장 상태가 남도록 카드가 아닌 여기에 둔다.
  const [saveStates, setSaveStates] = useState<Record<string, SaveState>>({});

  const [removeStates, setRemoveStates] = useState<Record<string, RemoveState>>({});
  // 삭제한 기사는 새로고침 없이 바로 목록에서 뺀다.
  const articles = allArticles.filter((a) => removeStates[a.id] !== "removed");

  async function removeArticle(id: string) {
    const setState = (state: RemoveState) =>
      setRemoveStates((states) => ({ ...states, [id]: state }));

    setState("removing");
    try {
      const res = await fetch(`/api/news/${id}`, { method: "DELETE" });
      setState(res.ok ? "removed" : "removeError");
      // 상단의 뉴스 총 개수 배지를 다시 계산한다.
      if (res.ok) router.refresh();
    } catch {
      setState("removeError");
    }
  }

  // 저장되지 않은 기사는 저장하고, 저장된 기사는 노션에서 삭제한다.
  async function toggleSave(id: string, saved: boolean) {
    const setState = (state: SaveState) =>
      setSaveStates((states) => ({ ...states, [id]: state }));
    const failed = saved ? "deleteError" : "saveError";

    setState(saved ? "deleting" : "saving");
    try {
      const res = await fetch(`/api/news/${id}/save`, {
        method: saved ? "DELETE" : "POST",
      });
      setState(res.ok ? (saved ? "unsaved" : "saved") : failed);
    } catch {
      setState(failed);
    }
  }

  const names = new Map(categories.map((c) => [c.id, c.name]));
  // 제목이나 요약에 검색어가 들어 있는 기사만 남긴다. (영문 대소문자는 무시)
  const needle = query.toLowerCase();
  const matched = articles.filter((a) =>
    [a.title, a.summary].some((text) => text?.toLowerCase().includes(needle)),
  );
  const countOf = (id: string) =>
    id === ALL
      ? matched.length
      : matched.filter((a) => (a.categoryId ?? UNCATEGORIZED) === id).length;

  function search(next: string) {
    setQuery(next.trim());
    setRequestedPage(1);
  }

  // 기사가 0건인 카테고리는 숨긴다. '전체'와 선택 중인 카테고리는 남겨 둔다.
  const filters = [
    { id: ALL, name: "전체", dot: null as string | null },
    ...categories.map((c) => ({ ...c, dot: colorOf(c.id).dot })),
    { id: UNCATEGORIZED, name: "미분류", dot: NEUTRAL.dot },
  ].filter((f) => f.id === ALL || f.id === selected || countOf(f.id) > 0);
  const visible = matched.filter(
    (a) => selected === ALL || (a.categoryId ?? UNCATEGORIZED) === selected,
  );

  // 기사가 줄어든 경우(새로고침, 카테고리 변경 등)에도 범위를 벗어나지 않게 한다.
  const totalPages = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));
  const page = Math.min(requestedPage, totalPages);
  const pageArticles = visible.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  function goToPage(next: number) {
    setRequestedPage(next);
    window.scrollTo({ top: 0 });
  }

  return (
    <>
      {/* 검색창은 카테고리 줄의 오른쪽 끝에 두고, 좁은 화면에서는 아래로 내린다. */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
        <nav aria-label="카테고리" className="flex flex-1 flex-wrap items-center gap-2.5">
          {filters.map((filter) => {
            const active = selected === filter.id;
            return (
              <button
                key={filter.id}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  setSelected(filter.id);
                  setRequestedPage(1);
                }}
                className={`inline-flex cursor-pointer items-center gap-2 rounded-full border py-1.5 pr-2 pl-3.5 text-sm font-medium transition active:scale-95 ${focusRing} ${
                  active
                    ? "border-gray-900 bg-gray-900 text-white shadow-sm"
                    : "border-gray-200 bg-white text-gray-700 shadow-sm hover:-translate-y-px hover:border-gray-300 hover:shadow"
                }`}
              >
                {filter.dot && (
                  <span
                    aria-hidden
                    className={`size-2 rounded-full ${filter.dot} ${active ? "ring-2 ring-white/40" : ""}`}
                  />
                )}
                {filter.name}
                <span
                  className={`min-w-6 rounded-full px-1.5 py-0.5 text-center text-xs tabular-nums ${
                    active ? "bg-white/20 text-white" : "bg-gray-100 text-gray-600"
                  }`}
                >
                  {countOf(filter.id)}
                </span>
              </button>
            );
          })}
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

        <form
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            search(keyword);
          }}
          className="flex w-full items-center gap-1 rounded-full border border-gray-200 bg-white p-1 shadow-sm focus-within:border-indigo-400 focus-within:ring-2 focus-within:ring-indigo-100 sm:ml-auto sm:w-72"
        >
          <input
            type="search"
            value={keyword}
            onChange={(e) => {
              setKeyword(e.target.value);
              // 검색어를 모두 지우면 바로 전체 목록으로 돌아간다.
              if (e.target.value === "") search("");
            }}
            aria-label="뉴스 검색어"
            placeholder="제목·요약에서 검색"
            className={`min-w-0 flex-1 rounded-full bg-transparent px-3 py-1 text-sm text-gray-900 ${focusRing}`}
          />
          <button
            type="submit"
            className={`cursor-pointer rounded-full bg-gray-900 px-4 py-1.5 text-sm font-medium text-white transition hover:bg-gray-700 active:scale-95 ${focusRing}`}
          >
            검색
          </button>
        </form>
      </div>
      <p aria-live="polite" className="mt-2 text-right text-xs text-gray-500">
        {query && `'${query}' 검색 결과 ${visible.length}건`}
      </p>

      {visible.length === 0 ? (
        <p className="mt-6 py-16 text-center text-sm text-gray-500">
          {articles.length === 0
            ? "아직 가져온 뉴스가 없습니다."
            : query
              ? "검색 결과가 없습니다."
              : "이 카테고리의 뉴스가 없습니다."}
        </p>
      ) : (
        <>
          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {pageArticles.map((article) => (
              <NewsCard
                key={article.id}
                article={article}
                category={names.get(article.categoryId ?? "") ?? "미분류"}
                color={colorOf(article.categoryId).badge}
                saveState={
                  saveStates[article.id] ??
                  (article.saved ? "saved" : "unsaved")
                }
                onToggleSave={(saved) => toggleSave(article.id, saved)}
                removeState={removeStates[article.id]}
                onRemove={() => removeArticle(article.id)}
              />
            ))}
          </div>
          {totalPages > 1 && (
            <Pagination
              page={page}
              totalPages={totalPages}
              onChange={goToPage}
            />
          )}
        </>
      )}
    </>
  );
}

function Pagination({
  page,
  totalPages,
  onChange,
}: {
  page: number;
  totalPages: number;
  onChange: (page: number) => void;
}) {
  const base = `h-9 rounded-full border px-3.5 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-50 ${focusRing}`;
  const idle = "cursor-pointer border-gray-200 bg-white text-gray-700 shadow-sm transition hover:border-gray-300 hover:bg-gray-50 active:scale-95";

  return (
    <nav
      aria-label="페이지"
      className="mt-8 flex flex-wrap items-center justify-center gap-2"
    >
      <button
        type="button"
        disabled={page === 1}
        onClick={() => onChange(page - 1)}
        className={`${base} ${idle}`}
      >
        이전
      </button>
      {pageItems(page, totalPages).map((item, i) =>
        item === null ? (
          <span key={`gap-${i}`} aria-hidden className="px-1 text-gray-500">
            …
          </span>
        ) : (
          <button
            key={item}
            type="button"
            aria-label={`${item}페이지`}
            aria-current={item === page ? "page" : undefined}
            onClick={() => onChange(item)}
            className={`${base} min-w-9 ${
              item === page
                ? "border-gray-900 bg-gray-900 text-white"
                : idle
            }`}
          >
            {item}
          </button>
        ),
      )}
      <button
        type="button"
        disabled={page === totalPages}
        onClick={() => onChange(page + 1)}
        className={`${base} ${idle}`}
      >
        다음
      </button>
    </nav>
  );
}

function NewsCard({
  article,
  category,
  color,
  saveState,
  onToggleSave,
  removeState,
  onRemove,
}: {
  article: Article;
  category: string;
  color: string;
  saveState: SaveState;
  onToggleSave: (saved: boolean) => void;
  removeState?: RemoveState;
  onRemove: () => void;
}) {
  const saved = ["saved", "deleting", "deleteError"].includes(saveState);
  return (
    <article className="flex flex-col rounded-xl border border-gray-200 bg-white p-5 shadow-sm transition-shadow hover:shadow-md">
      <div className="flex items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 text-xs text-gray-500">
          <span className={`rounded-full px-2 py-0.5 font-medium ${color}`}>
            {category}
          </span>
          <span>{SOURCE_NAMES[article.source]}</span>
          <time dateTime={article.publishedAt.toISOString()}>
            {dateFormat.format(article.publishedAt)}
          </time>
        </div>
        <button
          type="button"
          onClick={onRemove}
          // 노션 저장·저장 취소 중에는 삭제하지 않는다.
          disabled={
            removeState === "removing" ||
            saveState === "saving" ||
            saveState === "deleting"
          }
          aria-label={`뉴스 삭제: ${article.title}`}
          title="뉴스 삭제"
          className={`-mt-2 -mr-2 flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-gray-400 transition hover:bg-red-50 hover:text-red-700 disabled:cursor-not-allowed disabled:opacity-50 ${focusRing}`}
        >
          <span aria-hidden>✕</span>
        </button>
      </div>
      <h2 className="mt-3 line-clamp-2 text-lg font-semibold leading-snug text-gray-900">
        {article.title}
      </h2>
      <p className="mt-2 line-clamp-4 text-[15px] leading-7 text-gray-700">
        {article.summary}
      </p>
      <p role="status" className="mt-auto pt-2 text-xs text-red-700">
        {saveState === "saveError" &&
          "노션에 저장하지 못했습니다. 다시 시도해 주세요."}
        {saveState === "deleteError" &&
          "노션에서 삭제하지 못했습니다. 다시 시도해 주세요."}
        {removeState === "removeError" &&
          " 뉴스를 삭제하지 못했습니다. 다시 시도해 주세요."}
      </p>
      <div className="flex items-center justify-between border-t border-gray-100 pt-3">
        <a
          href={article.url}
          target="_blank"
          rel="noopener noreferrer"
          className={`-ml-3 rounded-full px-3 py-1.5 text-sm font-medium text-gray-500 transition hover:bg-gray-100 hover:text-gray-900 ${focusRing}`}
        >
          원문 보기 ↗
        </a>
        {saved ? (
          <button
            type="button"
            onClick={() => onToggleSave(true)}
            disabled={saveState === "deleting"}
            title="다시 누르면 노션에서 삭제합니다."
            className={`cursor-pointer rounded-full border border-emerald-200 bg-emerald-50 px-4 py-1.5 text-sm font-medium text-emerald-700 transition hover:bg-emerald-100 active:scale-95 disabled:cursor-not-allowed disabled:opacity-50 ${focusRing}`}
          >
            {saveState === "deleting" ? "삭제 중…" : "저장됨 ✓"}
          </button>
        ) : (
          <button
            type="button"
            onClick={() => onToggleSave(false)}
            disabled={!article.savable || saveState === "saving"}
            title={
              article.savable
                ? undefined
                : "번역·분류가 끝나면 저장할 수 있습니다."
            }
            className={`cursor-pointer rounded-full border border-gray-200 bg-white px-4 py-1.5 text-sm font-medium text-gray-700 shadow-sm transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 active:scale-95 disabled:cursor-not-allowed disabled:opacity-50 ${focusRing}`}
          >
            {saveState === "saving" ? "저장 중…" : "뉴스 저장"}
          </button>
        )}
      </div>
    </article>
  );
}
