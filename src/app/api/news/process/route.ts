import { auth } from "@clerk/nextjs/server";

import { processPending } from "@/lib/news/process";

// 번역·분류를 몇 건씩 나눠 처리한다. 클라이언트가 remaining이 0이 될 때까지 반복 호출한다.
export const maxDuration = 60;

export async function POST() {
  const { userId } = await auth();
  if (!userId) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    return Response.json(await processPending(userId));
  } catch (error) {
    console.error("뉴스 처리 실패", error);
    return Response.json({ error: "internal" }, { status: 500 });
  }
}
