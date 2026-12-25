import { and, asc, count, desc, eq, isNotNull, isNull, notExists } from "drizzle-orm";

import { db } from "@/db";
import { articles, categories, userArticles, userStates } from "@/db/schema";
import { classifyArticles } from "@/lib/claude/classify";
import { translateAndSummarize } from "@/lib/claude/translate-summarize";

// 한 번의 처리 호출(서버리스 실행 시간 제한 안)에서 번역할 기사 수와 분류할 기사 수
export const TRANSLATE_BATCH = 4;
export const CLASSIFY_BATCH = 20;

// PRD §4.4 기본 카테고리
const DEFAULT_CATEGORIES = [
  ["모델·연구", "새 AI 모델 발표, 성능 평가, 연구 논문과 기술 동향"],
  ["제품·서비스", "AI 제품·앱·기능 출시와 업데이트, 사용 사례"],
  ["기업·투자", "기업 인수합병, 투자 유치, 실적, 인사와 경영 소식"],
  ["정책·규제", "AI 관련 법·규제, 정부 정책, 소송, 안전·윤리 논의"],
  ["인프라·반도체", "AI 칩, 데이터센터, 클라우드, 전력 등 인프라"],
  ["기타", "위 카테고리에 들어가지 않는 AI 관련 소식"],
] as const;

// 기본 카테고리는 사용자당 한 번만 만든다. (모두 삭제해도 다시 만들지 않는다)
async function ensureDefaultCategories(userId: string) {
  const claimed = await db
    .insert(userStates)
    .values({ userId, categoriesSeededAt: new Date() })
    .onConflictDoUpdate({
      target: userStates.userId,
      set: { categoriesSeededAt: new Date() },
      setWhere: isNull(userStates.categoriesSeededAt),
    })
    .returning({ userId: userStates.userId });
  if (claimed.length === 0) return;

  await db
    .insert(categories)
    .values(
      DEFAULT_CATEGORIES.map(([name, description]) => ({
        userId,
        name,
        description,
      })),
    )
    .onConflictDoNothing();
}

export type ProcessResult = {
  translated: number;
  translateFailed: number;
  classified: number;
  classifyFailed: boolean;
  remaining: number; // 아직 번역되지 않았거나 분류되지 않은 기사 수
};

// 이 사용자에게 아직 분류 기록이 없고, 번역이 끝난 기사
function unclassifiedFilter(userId: string) {
  return and(
    isNotNull(articles.titleKo),
    isNotNull(articles.summaryKo),
    notExists(
      db
        .select({ one: userArticles.articleId })
        .from(userArticles)
        .where(
          and(
            eq(userArticles.articleId, articles.id),
            eq(userArticles.userId, userId),
          ),
        ),
    ),
  );
}

export async function processPending(userId: string): Promise<ProcessResult> {
  await ensureDefaultCategories(userId);

  // ① 번역·요약 (공용): 최신 기사부터. 실패한 기사는 null로 남아 다음에 다시 시도된다.
  const pending = await db
    .select({
      id: articles.id,
      originalTitle: articles.originalTitle,
      rssContent: articles.rssContent,
    })
    .from(articles)
    .where(isNull(articles.titleKo))
    .orderBy(desc(articles.publishedAt))
    .limit(TRANSLATE_BATCH);

  const settled = await Promise.allSettled(
    pending.map(async (a) => {
      const t = await translateAndSummarize(a);
      await db
        .update(articles)
        .set(t)
        .where(and(eq(articles.id, a.id), isNull(articles.titleKo)));
    }),
  );
  const translated = settled.filter((r) => r.status === "fulfilled").length;
  settled.forEach((r, i) => {
    if (r.status === "rejected") {
      console.error("번역·요약 실패", pending[i].id, r.reason);
    }
  });

  // ② 분류 (사용자별): 요청한 사용자의 카테고리만 사용한다.
  let classified = 0;
  let classifyFailed = false;
  const userCategories = await db
    .select({
      id: categories.id,
      name: categories.name,
      description: categories.description,
    })
    .from(categories)
    .where(eq(categories.userId, userId))
    .orderBy(asc(categories.createdAt));

  if (userCategories.length > 0) {
    const targets = await db
      .select({
        id: articles.id,
        titleKo: articles.titleKo,
        summaryKo: articles.summaryKo,
      })
      .from(articles)
      .where(unclassifiedFilter(userId))
      .orderBy(desc(articles.publishedAt))
      .limit(CLASSIFY_BATCH);

    if (targets.length > 0) {
      try {
        const result = await classifyArticles(
          targets.map((t) => ({
            id: t.id,
            titleKo: t.titleKo!,
            summaryKo: t.summaryKo!,
          })),
          userCategories,
        );
        if (result.size > 0) {
          await db
            .insert(userArticles)
            .values(
              [...result].map(([articleId, categoryId]) => ({
                userId,
                articleId,
                categoryId,
              })),
            )
            .onConflictDoNothing();
          classified = result.size;
        }
      } catch (error) {
        console.error("분류 실패", error);
        classifyFailed = true;
      }
    }
  }

  // 남은 건수: 번역 대기 + (카테고리가 있을 때) 분류 대기
  const [{ n: untranslated }] = await db
    .select({ n: count() })
    .from(articles)
    .where(isNull(articles.titleKo));
  const [{ n: unclassified }] =
    userCategories.length > 0
      ? await db
          .select({ n: count() })
          .from(articles)
          .where(unclassifiedFilter(userId))
      : [{ n: 0 }];

  return {
    translated,
    translateFailed: settled.length - translated,
    classified,
    classifyFailed,
    remaining: untranslated + unclassified,
  };
}
