import { auth } from "@clerk/nextjs/server";
import { eq, isNull, lt, or } from "drizzle-orm";

import { db } from "@/db";
import { userStates } from "@/db/schema";
import { ingestNews } from "@/lib/rss/ingest";
import { COOLDOWN_MS } from "@/lib/rss/sources";

export async function POST() {
  // 로그인하지 않은 요청은 proxy.ts에서 이미 401로 막지만, 한 번 더 확인한다.
  const { userId } = await auth();
  if (!userId) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const now = new Date();
  const cutoff = new Date(now.getTime() - COOLDOWN_MS);

  // 대기시간 확인과 시각 갱신을 SQL 한 번으로 처리해 동시 요청이 겹쳐도 한 번만 통과한다.
  const claimed = await db
    .insert(userStates)
    .values({ userId, lastFetchedAt: now })
    .onConflictDoUpdate({
      target: userStates.userId,
      set: { lastFetchedAt: now },
      setWhere: or(
        isNull(userStates.lastFetchedAt),
        lt(userStates.lastFetchedAt, cutoff),
      ),
    })
    .returning({ userId: userStates.userId });

  if (claimed.length === 0) {
    const [state] = await db
      .select({ lastFetchedAt: userStates.lastFetchedAt })
      .from(userStates)
      .where(eq(userStates.userId, userId));
    const last = state?.lastFetchedAt?.getTime() ?? now.getTime();
    const retryAfterSec = Math.max(
      1,
      Math.ceil((last + COOLDOWN_MS - now.getTime()) / 1000),
    );
    return Response.json(
      { error: "cooldown", retryAfterSec },
      { status: 429, headers: { "Retry-After": String(retryAfterSec) } },
    );
  }

  try {
    const result = await ingestNews();

    // 모든 출처가 실패했다면 대기시간을 되돌려 바로 다시 시도할 수 있게 한다.
    if (result.fetched === 0 && result.failedSources.length > 0) {
      await db
        .update(userStates)
        .set({ lastFetchedAt: null })
        .where(eq(userStates.userId, userId));
      return Response.json(
        { error: "source_failed", ...result },
        { status: 502 },
      );
    }

    return Response.json(result);
  } catch (error) {
    console.error("뉴스 수집 실패", error);
    await db
      .update(userStates)
      .set({ lastFetchedAt: null })
      .where(eq(userStates.userId, userId));
    return Response.json({ error: "internal" }, { status: 500 });
  }
}
