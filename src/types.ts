import type { EngineError, MybuddyResponse } from "./engine/contracts.ts";

export type SectionId =
  | "conversation"
  | "conversations"
  | "business"
  | "research"
  | "projects"
  | "tasks"
  | "settings";

export type IconName =
  | "plus"
  | "messages"
  | "briefcase"
  | "search"
  | "folder"
  | "check"
  | "settings"
  | "menu"
  | "close"
  | "send";

export type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: number;
  response?: MybuddyResponse;
  error?: EngineError;
};

export type Conversation = {
  id: string;
  title: string;
  messages: ChatMessage[];
  updatedAt: number;
};
