import { useMemo, useState } from "react";
import type { Conversation, SectionId } from "../types.ts";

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

  function sendMessage(content: string) {
    const trimmed = content.trim();
    if (!trimmed) return;

    const now = Date.now();
    setCurrent((prev) => ({
      ...prev,
      title: prev.messages.length === 0 ? titleFrom(trimmed) : prev.title,
      updatedAt: now,
      messages: [
        ...prev.messages,
        { id: createId(), content: trimmed, createdAt: now },
      ],
    }));
    setDraft("");
    setSection("conversation");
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
    openNav,
    closeNav,
    openSection,
    startNewConversation,
    openConversation,
    sendMessage,
    applyPrompt,
  };
}
