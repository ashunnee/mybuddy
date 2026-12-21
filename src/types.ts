import type {
  EngineError,
  MemoryCategory,
  MybuddyResponse,
} from "./engine/contracts.ts";

export type SectionId =
  | "conversation"
  | "conversations"
  | "business"
  | "research"
  | "projects"
  | "tasks"
  | "decisions"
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

export type WorkspaceRecordKind =
  | "conversation"
  | "memory"
  | "project"
  | "task"
  | "decision"
  | "workflow";

export type WorkspaceRecord = {
  id: string;
  ownerId: string;
  kind: WorkspaceRecordKind;
  createdAt: number;
  updatedAt: number;
};

export type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: number;
  response?: MybuddyResponse;
  error?: EngineError;
};

export type Conversation = WorkspaceRecord & {
  kind: "conversation";
  title: string;
  messages: ChatMessage[];
};

export type FounderMemory = WorkspaceRecord & {
  kind: "memory";
  category: MemoryCategory;
  content: string;
  evidenceQuote: string;
  status: "suggested" | "confirmed";
  assertionType:
    | "founder_statement"
    | "assistant_inference"
    | "founder_confirmed"
    | "founder_corrected";
  sourceConversationId?: string;
};

export type ProjectRecord = WorkspaceRecord & {
  kind: "project";
  name: string;
  summary: string;
  status: "active" | "paused" | "completed";
};

export type TaskRecord = WorkspaceRecord & {
  kind: "task";
  title: string;
  status: "ready" | "in_progress" | "blocked" | "completed";
  dependencyIds: string[];
  dueAt?: string;
  sourceConversationId?: string;
  sourceMessageId?: string;
  sourceDecisionId?: string;
};

export type DecisionRecord = WorkspaceRecord & {
  kind: "decision";
  problem: string;
  chosenOption: string;
  rationale: string;
  alternatives: string[];
  expectedOutcome: string;
  actualOutcome: string;
  status: "active" | "reconsider" | "completed";
  reviewAt?: string;
  sourceConversationId: string;
  taskIds: string[];
};

export type DecisionDraft = Pick<
  DecisionRecord,
  | "problem"
  | "chosenOption"
  | "rationale"
  | "alternatives"
  | "expectedOutcome"
  | "reviewAt"
>;

export type DecisionUpdate = Pick<
  DecisionRecord,
  | "problem"
  | "chosenOption"
  | "rationale"
  | "alternatives"
  | "expectedOutcome"
  | "actualOutcome"
  | "status"
  | "reviewAt"
>;
