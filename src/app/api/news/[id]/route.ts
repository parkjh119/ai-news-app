import { auth } from "@clerk/nextjs/server";
import { eq } from "drizzle-orm";
import { z } from "zod";

import { db } from "@/db";
import { articles } from "@/db/schema";

// 뉴스 삭제: 기사는 공용이므로 모든 사용자의 목록에서 사라진다.
// user_articles 행은 외래 키(cascade)로 함께 삭제되고, 노션 페이지는 남는다.
export async function DELETE(
  _request: Request,
  { params }: RouteContext<"/api/news/[id]">,
) {
  const { userId } = await auth();
  if (!userId) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  if (!z.uuid().safeParse(id).success) {
    return Response.json({ error: "not_found" }, { status: 404 });
  }

  try {
    // 이미 삭제된 기사도 성공으로 처리한다.
    await db.delete(articles).where(eq(articles.id, id));
    return Response.json({ deleted: true });
  } catch (error) {
    console.error("뉴스 삭제 실패", id, error);
    return Response.json({ error: "delete_failed" }, { status: 500 });
  }
}
