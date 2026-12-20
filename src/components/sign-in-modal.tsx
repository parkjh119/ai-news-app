"use client";

import { useEffect, useRef } from "react";
import { SignInButton, useClerk } from "@clerk/nextjs";

// 로그아웃 상태로 접속하면 로그인 모달을 자동으로 띄운다.
// 모달을 닫아도 버튼으로 다시 열 수 있다.
export function SignInModal() {
  const clerk = useClerk();
  const opened = useRef(false);

  useEffect(() => {
    if (clerk.loaded && !opened.current) {
      opened.current = true;
      clerk.openSignIn({});
    }
  }, [clerk, clerk.loaded]);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4">
      <h1 className="text-2xl font-semibold">AI 뉴스 수집기</h1>
      <p className="text-sm text-gray-500">계속하려면 로그인하세요.</p>
      <SignInButton mode="modal">
        <button className="rounded-md bg-black px-4 py-2 text-white">
          로그인
        </button>
      </SignInButton>
    </div>
  );
}
