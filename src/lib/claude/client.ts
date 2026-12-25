import Anthropic from "@anthropic-ai/sdk";

// 서버에서만 import한다. (ANTHROPIC_API_KEY는 클라이언트에 노출하면 안 된다.)
export const anthropic = new Anthropic();

// 모델은 이 상수 한 곳에서 바꾼다. (PRD §6.1: Opus 5.5 + effort low, 대안 Haiku 5.5)
export const MODEL = "claude-opus-5-5";
export const EFFORT = "low" as const;
