"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import { COOLDOWN_MS } from "@/lib/rss/sources";

const SOURCE_NAMES: Record<string, string> = {
  techcrunch: "TechCrunch",
  theverge: "The Verge",
};

type Notice = { kind: "ok" | "error"; text: string };

export function FetchNewsButton() {
  const router = useRouter();
  const [fetching, setFetching] = useState(false);
  const [refreshing, startRefresh] = useTransition();
  const [waitSec, setWaitSec] = useState(0);
  const [notice, setNotice] = useState<Notice | null>(null);

  // 재실행 대기시간을 1초마다 줄인다.
  useEffect(() => {
    if (waitSec <= 0) return;
    const timer = setTimeout(() => setWaitSec((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [waitSec]);

  async function fetchNews() {
    setFetching(true);
    setNotice(null);
    try {
      const res = await fetch("/api/news/fetch", { method: "POST" });
      const data = await res.json().catch(() => ({}));

      if (res.status === 429) {
        setWaitSec(data.retryAfterSec ?? COOLDOWN_MS / 1000);
        return;
      }
      if (!res.ok) {
        setNotice({
          kind: "error",
          text:
            res.status === 502
              ? "뉴스 출처에 연결하지 못했습니다. 잠시 후 다시 시도해 주세요."
              : "뉴스를 가져오지 못했습니다. 잠시 후 다시 시도해 주세요.",
        });
        return;
      }

      const failed: string[] = data.failedSources ?? [];
      setWaitSec(COOLDOWN_MS / 1000);

      // 번역·요약·분류를 몇 건씩 나눠 반복 처리한다. 진행이 없으면 멈춘다.
      let remaining = 1;
      let processFailed = false;
      while (remaining > 0) {
        setNotice({ kind: "ok", text: "번역·요약·분류 중…" });
        const pr = await fetch("/api/news/process", { method: "POST" });
        if (!pr.ok) {
          processFailed = true;
          break;
        }
        const p = await pr.json();
        remaining = p.remaining;
        startRefresh(() => router.refresh());
        if (p.translated + p.classified === 0) {
          processFailed = remaining > 0;
          break;
        }
      }

      setNotice({
        kind: failed.length > 0 || processFailed ? "error" : "ok",
        text:
          `새 기사 ${data.inserted}건을 저장했습니다.` +
          (data.skipped > 0 ? ` (이미 있는 기사 ${data.skipped}건 제외)` : "") +
          (failed.length > 0
            ? ` ${failed.map((s) => SOURCE_NAMES[s] ?? s).join(", ")}은(는) 가져오지 못했습니다.`
            : "") +
          (processFailed
            ? " 일부 기사의 번역·분류가 끝나지 않았습니다. 다음에 가져올 때 다시 시도합니다."
            : ""),
      });
      startRefresh(() => router.refresh());
    } catch {
      setNotice({
        kind: "error",
        text: "네트워크 오류로 뉴스를 가져오지 못했습니다.",
      });
    } finally {
      setFetching(false);
    }
  }

  const busy = fetching || refreshing;
  const label = fetching
    ? "가져오는 중…"
    : waitSec > 0
      ? `${waitSec}초 후 다시 가능`
      : "뉴스 가져오기";

  return (
    <div className="flex items-center gap-3">
      <p
        role="status"
        className={`line-clamp-2 max-w-40 text-xs sm:max-w-md sm:text-sm ${
          notice?.kind === "error" ? "text-red-700" : "text-gray-600"
        }`}
      >
        {notice?.text}
      </p>
      <button
        type="button"
        onClick={fetchNews}
        disabled={busy || waitSec > 0}
        className="inline-flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-full bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-indigo-700 hover:shadow-md active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:opacity-50"
      >
        <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={`size-4 ${busy ? "animate-spin" : ""}`}><path d="M21 12a9 9 0 1 1-2.64-6.36" /><path d="M21 3v6h-6" /></svg>
        {label}
      </button>
    </div>
  );
}
