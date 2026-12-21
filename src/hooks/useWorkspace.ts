import { useMemo, useState } from "react";
import type { Conversation, SectionId } from "../types.ts";
import type { EngineOutput } from "../engine/contracts.ts";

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

export function useWorkspace() {
  const [section, setSection] = useState<SectionId>("conversation");
  const [current, setCurrent] = useState<Conversation>(emptyConversation);
  const [history, setHistory] = useState<Conversation[]>([]);
  const [draft, setDraft] = useState("");
  const [navOpen, setNavOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);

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
    setSendError(null);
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
    setSendError(null);
    setSection("conversation");
    setNavOpen(false);
  }

  async function sendMessage(content: string) {
    const trimmed = content.trim();
    if (!trimmed || sending) return;

    const conversationId = current.id;
    const userMessage = {
      id: createId(),
      role: "user" as const,
      content: trimmed,
      createdAt: Date.now(),
    };
    const context = current.messages.slice(-20).map(({ role, content }) => ({
      role,
      content,
    }));

    setSending(true);
    setSendError(null);
    setCurrent((prev) => ({
      ...prev,
      title: prev.messages.length === 0 ? titleFrom(trimmed) : prev.title,
      updatedAt: userMessage.createdAt,
      messages: [...prev.messages, userMessage],
    }));
    setDraft("");
    setSection("conversation");

    try {
      const result = await fetch("/api/engine", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          conversationId,
          message: trimmed,
          context,
        }),
      });
      const output = (await result.json()) as EngineOutput;

      if (!result.ok || output.status === "failed") {
        const message =
          output.status === "failed"
            ? output.error.message
            : "Mybuddy could not complete the request. Please try again.";
        throw new Error(message);
      }

      if (output.response) {
        setCurrent((prev) => {
          if (prev.id !== conversationId) return prev;
          return {
            ...prev,
            updatedAt: Date.now(),
            messages: [
              ...prev.messages,
              {
                id: createId(),
                role: "assistant",
                content: output.response.text,
                createdAt: Date.now(),
              },
            ],
          };
        });
      }
    } catch (error) {
      setSendError(
        error instanceof Error
          ? error.message
          : "Mybuddy could not connect to the reasoning engine. Try again.",
      );
    } finally {
      setSending(false);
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
    navOpen,
    sending,
    sendError,
    openNav,
    closeNav,
    openSection,
    startNewConversation,
    openConversation,
    sendMessage,
    applyPrompt,
  };
}
