import { Suspense } from "react";
import { Show, UserButton } from "@clerk/nextjs";
import { SignInModal } from "@/components/sign-in-modal";

export default function Home() {
  return (
    <Suspense>
      <Show when="signed-out">
        <SignInModal />
      </Show>
      <Show when="signed-in">
        <main>
          <header className="flex items-center justify-between p-4">
            <h1 className="text-lg font-semibold">AI 뉴스 수집기</h1>
            <UserButton />
          </header>
        </main>
      </Show>
    </Suspense>
  );
}
