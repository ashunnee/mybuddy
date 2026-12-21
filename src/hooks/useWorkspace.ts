import { useMemo, useState } from "react";
import type { EngineInput, EngineOutput } from "../engine/contracts.ts";
import type { ChatMessage, Conversation, SectionId } from "../types.ts";

function createId(): string {
  return crypto.randomUUID();
}

function emptyConversation(): Conversation {
  return {
    id: createId(),
    title: "New conversation",
    messages: [],
    updatedAt: Date.now(),
  };
}

function titleFrom(content: string): string {
  const line = content.trim().split("\n")[0] ?? "New conversation";
  if (line.length <= 64) return line;
  return `${line.slice(0, 61).trimEnd()}…`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isEngineOutput(value: unknown): value is EngineOutput {
  if (!isRecord(value)) return false;
  if (value.status === "failed") {
    return (
      value.response === null &&
      isRecord(value.error) &&
      typeof value.error.code === "string" &&
      typeof value.error.message === "string"
    );
  }
  return (
    (value.status === "completed" || value.status === "needs_input") &&
    isRecord(value.response)
  );
}

async function requestEngine(input: EngineInput): Promise<EngineOutput> {
  let response: Response;
  try {
    response = await fetch("/api/engine", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
  } catch {
    throw new Error(
      "I couldn't reach the local Mybuddy engine. Check that the development server and Ollama are running.",
    );
  }

  let output: unknown;
  try {
    output = await response.json();
  } catch {
    throw new Error("The Mybuddy engine returned an unreadable response.");
  }
  if (!isEngineOutput(output)) {
    throw new Error("The Mybuddy engine returned an invalid response.");
  }
  return output;
}

export function useWorkspace() {
  const [section, setSection] = useState<SectionId>("conversation");
  const [current, setCurrent] = useState<Conversation>(emptyConversation);
  const [history, setHistory] = useState<Conversation[]>([]);
  const [draft, setDraft] = useState("");
  const [navOpen, setNavOpen] = useState(false);
  const [isSending, setIsSending] = useState(false);

  const conversations = useMemo(() => {
    const list =
      current.messages.length > 0 ? [current, ...history] : [...history];
    return list.sort((a, b) => b.updatedAt - a.updatedAt);
  }, [current, history]);

  function openNav() {
    setNavOpen(true);
  }

  function closeNav() {
    setNavOpen(false);
  }

  function openSection(next: Exclude<SectionId, "conversation">) {
    setSection(next);
    setNavOpen(false);
  }

  function startNewConversation() {
    setHistory((prev) => {
      if (current.messages.length === 0) return prev;
      return [current, ...prev.filter((item) => item.id !== current.id)];
    });
    setCurrent(emptyConversation());
    setDraft("");
    setSection("conversation");
    setNavOpen(false);
  }

  function openConversation(id: string) {
    if (id === current.id) {
      setSection("conversation");
      setNavOpen(false);
      return;
    }

    const selected = history.find((item) => item.id === id);
    if (!selected) return;

    setHistory((prev) => {
      const without = prev.filter((item) => item.id !== id);
      if (current.messages.length === 0) return without;
      return [current, ...without];
    });
    setCurrent(selected);
    setDraft("");
    setSection("conversation");
    setNavOpen(false);
  }

  async function sendMessage(content: string) {
    const trimmed = content.trim();
    if (!trimmed || isSending) return;

    const now = Date.now();
    const conversation = {
      ...current,
      title: current.messages.length === 0
        ? titleFrom(trimmed)
        : current.title,
      updatedAt: now,
      messages: [
        ...current.messages,
        {
          id: createId(),
          role: "user" as const,
          content: trimmed,
          createdAt: now,
        },
      ],
    };
    const conversationId = current.id;
    setCurrent(conversation);
    setIsSending(true);
    setDraft("");
    setSection("conversation");

    try {
      const output = await requestEngine({
        conversationId,
        message: trimmed,
        context: current.messages.map(({ role, content }) => ({ role, content })),
      });
      const assistantMessage: ChatMessage = output.status === "failed"
        ? {
            id: createId(),
            role: "assistant",
            content: output.error.message,
            createdAt: Date.now(),
            error: output.error,
          }
        : {
            id: createId(),
            role: "assistant",
            content: output.response.text,
            createdAt: Date.now(),
            response: output.response,
          };
      const update = (item: Conversation): Conversation => ({
        ...item,
        updatedAt: assistantMessage.createdAt,
        messages: [...item.messages, assistantMessage],
      });
      setCurrent((prev) => prev.id === conversationId ? update(prev) : prev);
      setHistory((prev) =>
        prev.map((item) => item.id === conversationId ? update(item) : item),
      );
    } catch (error) {
      const assistantMessage: ChatMessage = {
        id: createId(),
        role: "assistant",
        content: error instanceof Error
          ? error.message
          : "The Mybuddy engine could not complete the request.",
        createdAt: Date.now(),
      };
      const update = (item: Conversation): Conversation => ({
        ...item,
        updatedAt: assistantMessage.createdAt,
        messages: [...item.messages, assistantMessage],
      });
      setCurrent((prev) => prev.id === conversationId ? update(prev) : prev);
      setHistory((prev) =>
        prev.map((item) => item.id === conversationId ? update(item) : item),
      );
    } finally {
      setIsSending(false);
    }
  }

  function applyPrompt(prompt: string) {
    setDraft(prompt);
    setSection("conversation");
    setNavOpen(false);
  }

  return {
    section,
    current,
    conversations,
    draft,
    setDraft,
    isSending,
    navOpen,
    openNav,
    closeNav,
    openSection,
    startNewConversation,
    openConversation,
    sendMessage,
    applyPrompt,
  };
}
