import {
  foreignKey,
  index,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";

// userId는 모두 Clerk 사용자 ID다.
// 사용자별 테이블의 쿼리는 반드시 userId로 범위를 제한한다.

const createdAt = () =>
  timestamp("created_at", { withTimezone: true }).notNull().defaultNow();

export const newsSource = pgEnum("news_source", ["techcrunch", "theverge"]);

// 공용: 모든 사용자가 공유하는 기사와 번역·요약
export const articles = pgTable(
  "articles",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    url: text("url").notNull().unique(),
    source: newsSource("source").notNull(),
    originalTitle: text("original_title").notNull(),
    author: text("author"), // 원문 작성자. RSS에 없으면 null
    rssContent: text("rss_content").notNull(),
    // 번역·요약 전이거나 실패하면 null. 다음 수집 때 다시 시도한다.
    titleKo: text("title_ko"),
    summaryKo: text("summary_ko"),
    publishedAt: timestamp("published_at", { withTimezone: true }).notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("articles_published_at_idx").on(t.publishedAt.desc())],
);

export const categories = pgTable(
  "categories",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id").notNull(),
    name: text("name").notNull(),
    description: text("description").notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    unique("categories_user_name_unique").on(t.userId, t.name),
    // user_articles의 복합 외래 키가 참조한다.
    unique("categories_user_id_unique").on(t.userId, t.id),
  ],
);

export const userArticles = pgTable(
  "user_articles",
  {
    userId: text("user_id").notNull(),
    articleId: uuid("article_id")
      .notNull()
      .references(() => articles.id, { onDelete: "cascade" }),
    categoryId: uuid("category_id"), // null = 미분류
    notionPageId: text("notion_page_id"), // null = 노션에 저장 안 함
    createdAt: createdAt(),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.articleId] }),
    // 다른 사용자의 카테고리는 지정할 수 없다.
    // 마이그레이션 SQL은 ON DELETE SET NULL ("category_id")로 직접 고쳤다.
    // (Drizzle이 컬럼 지정을 지원하지 않는다. 이 키를 바꾸면 다시 고쳐야 한다.)
    foreignKey({
      name: "user_articles_category_fk",
      columns: [t.userId, t.categoryId],
      foreignColumns: [categories.userId, categories.id],
    }).onDelete("set null"),
    index("user_articles_user_category_idx").on(t.userId, t.categoryId),
  ],
);

export const notionConnections = pgTable("notion_connections", {
  userId: text("user_id").primaryKey(),
  encryptedTokens: text("encrypted_tokens").notNull(),
  databaseId: text("database_id"), // 첫 저장 전에는 null
  createdAt: createdAt(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

export const userStates = pgTable("user_states", {
  userId: text("user_id").primaryKey(),
  // 기본 카테고리는 한 번만 만든다. (모두 삭제해도 다시 만들지 않는다)
  categoriesSeededAt: timestamp("categories_seeded_at", { withTimezone: true }),
  // '뉴스 가져오기' 재실행 대기시간 계산용
  lastFetchedAt: timestamp("last_fetched_at", { withTimezone: true }),
});
