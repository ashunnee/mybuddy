import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  MAX_CONTEXT_INPUT_CHARACTERS,
  MAX_CONTEXT_MESSAGES,
  MAX_ENGINE_REQUEST_BYTES,
  MAX_ENGINE_MESSAGE_LENGTH,
} from "../engine/contracts.ts";
import type {
  EngineInput,
  EngineOutput,
  MybuddyResponse,
} from "../engine/contracts.ts";
import type {
  ChatMessage,
  Conversation,
  DecisionDraft,
  DecisionRecord,
  DecisionUpdate,
  FounderMemory,
  ProjectRecord,
  SectionId,
  TaskRecord,
} from "../types.ts";
import {
  ActionPlanError,
  createActionPlan,
  transitionActionPlan,
} from "../engine/workflows/actionPlan.ts";
import {
  createWorkspaceRecordId,
  deleteWorkspaceRecord,
  listWorkspaceRecords,
  saveWorkspaceRecords,
} from "../lib/workspaceStore.ts";
import { buildFounderContext } from "../lib/workspaceContext.ts";

function emptyConversation(ownerId: string): Conversation {
  const now = Date.now();
  return {
    id: createWorkspaceRecordId(),
    ownerId,
    kind: "conversation",
    title: "New conversation",
    messages: [],
    createdAt: now,
    updatedAt: now,
  };
}

function titleFrom(content: string): string {
  const line = content.trim().split("\n")[0] ?? "New conversation";
  if (line.length <= 64) return line;
  return `${line.slice(0, 61).trimEnd()}…`;
}

function recentConversationContext(messages: readonly ChatMessage[]) {
  const selected: { role: "user" | "assistant"; content: string }[] = [];
  let characters = 0;
  for (const message of messages.slice(-MAX_CONTEXT_MESSAGES).reverse()) {
    const content = message.content.slice(-MAX_ENGINE_MESSAGE_LENGTH);
    if (characters + content.length > MAX_CONTEXT_INPUT_CHARACTERS) break;
    selected.push({ role: message.role, content });
    characters += content.length;
  }
  return selected.reverse();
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
  const body = JSON.stringify(input);
  if (new TextEncoder().encode(body).byteLength > MAX_ENGINE_REQUEST_BYTES) {
    throw new Error(
      "The message and selected context exceed the local engine request limit. Shorten the message or remove some workspace context.",
    );
  }

  let response: Response;
  try {
    response = await fetch("/api/engine", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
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

export function useWorkspace(ownerId: string | null) {
  const activeOwnerId = useRef(ownerId);
  useLayoutEffect(() => {
    activeOwnerId.current = ownerId;
  }, [ownerId]);
  const [section, setSection] = useState<SectionId>("conversation");
  const [current, setCurrent] = useState<Conversation | null>(null);
  const [history, setHistory] = useState<Conversation[]>([]);
  const [memories, setMemories] = useState<FounderMemory[]>([]);
  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [tasks, setTasks] = useState<TaskRecord[]>([]);
  const [decisions, setDecisions] = useState<DecisionRecord[]>([]);
  const [draft, setDraft] = useState("");
  const [navOpen, setNavOpen] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [settledOwnerId, setSettledOwnerId] = useState<string | null>(null);
  const [readyOwnerId, setReadyOwnerId] = useState<string | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    if (ownerId) {
      Promise.all([
        listWorkspaceRecords<Conversation>(ownerId, "conversation"),
        listWorkspaceRecords<FounderMemory>(ownerId, "memory"),
        listWorkspaceRecords<ProjectRecord>(ownerId, "project"),
        listWorkspaceRecords<TaskRecord>(ownerId, "task"),
        listWorkspaceRecords<DecisionRecord>(ownerId, "decision"),
      ]).then(([savedConversations, savedMemories, savedProjects, savedTasks, savedDecisions]) => {
        if (!active) return;
        setHistory(savedConversations.sort((a, b) => b.updatedAt - a.updatedAt));
        setMemories(savedMemories.sort((a, b) => b.updatedAt - a.updatedAt));
        setProjects(savedProjects.sort((a, b) => b.updatedAt - a.updatedAt));
        setTasks(savedTasks.sort((a, b) => b.updatedAt - a.updatedAt));
        setDecisions(savedDecisions.sort((a, b) => b.updatedAt - a.updatedAt));
        setCurrent(emptyConversation(ownerId));
        setDraft("");
        setSection("conversation");
        setError("");
        setIsSending(false);
        setReadyOwnerId(ownerId);
      }).catch((loadError: unknown) => {
        if (!active) return;
        const detail = loadError instanceof Error
          ? loadError.message
          : "Unknown storage error.";
        setCurrent(emptyConversation(ownerId));
        setHistory([]);
        setMemories([]);
        setProjects([]);
        setTasks([]);
        setDecisions([]);
        setDraft("");
        setSection("conversation");
        setIsSending(false);
        setError(`Could not load this user's local workspace: ${detail}`);
        setReadyOwnerId(null);
      }).finally(() => {
        if (active) setSettledOwnerId(ownerId);
      });
    }

    return () => {
      active = false;
    };
  }, [ownerId]);

  const loading = Boolean(ownerId && settledOwnerId !== ownerId);
  const storageReady = Boolean(ownerId && readyOwnerId === ownerId);

  const conversations = useMemo(() => {
    const list =
      current && current.messages.length > 0
        ? [current, ...history.filter((item) => item.id !== current.id)]
        : [...history];
    return list.sort((a, b) => b.updatedAt - a.updatedAt);
  }, [current, history]);

  function reportStorageError(action: string, storageError: unknown) {
    if (ownerId && activeOwnerId.current !== ownerId) return;
    const detail = storageError instanceof Error
      ? storageError.message
      : "Unknown storage error.";
    setError(`${action}: ${detail}`);
  }

  function upsertConversation(conversation: Conversation) {
    if (activeOwnerId.current !== conversation.ownerId) return;
    setCurrent((previous) =>
      previous?.id === conversation.id ? conversation : previous,
    );
    setHistory((previous) => [
      conversation,
      ...previous.filter((item) => item.id !== conversation.id),
    ].sort((a, b) => b.updatedAt - a.updatedAt));
  }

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
    if (!ownerId) return;
    setCurrent(emptyConversation(ownerId));
    setDraft("");
    setSection("conversation");
    setNavOpen(false);
  }

  function openConversation(id: string) {
    if (id === current?.id) {
      setSection("conversation");
      setNavOpen(false);
      return;
    }
    const selected = history.find((item) => item.id === id);
    if (!selected) return;
    setCurrent(selected);
    setDraft("");
    setSection("conversation");
    setNavOpen(false);
  }

  async function removeConversation(id: string) {
    if (!ownerId) return;
    try {
      const deleted = await deleteWorkspaceRecord(ownerId, "conversation", id);
      if (activeOwnerId.current !== ownerId) return;
      if (!deleted) {
        setError("That conversation was not found in this user's workspace.");
        return;
      }
      setHistory((previous) => previous.filter((item) => item.id !== id));
      if (current?.id === id) {
        setCurrent(emptyConversation(ownerId));
        setDraft("");
        setSection("conversation");
      }
      setError("");
    } catch (storageError) {
      reportStorageError("Could not delete conversation", storageError);
    }
  }

  async function sendMessage(content: string) {
    const trimmed = content.trim();
    if (!trimmed || !ownerId || !current || isSending || !storageReady) return;

    const conversation = current;
    const now = Date.now();
    const userMessage: ChatMessage = {
      id: createWorkspaceRecordId(),
      role: "user",
      content: trimmed,
      createdAt: now,
    };
    const withUserMessage: Conversation = {
      ...conversation,
      title: conversation.messages.length === 0
        ? titleFrom(trimmed)
        : conversation.title,
      updatedAt: now,
      messages: [...conversation.messages, userMessage],
    };
    setCurrent(withUserMessage);
    setDraft("");
    setSection("conversation");
    setError("");
    setIsSending(true);

    try {
      await saveWorkspaceRecords(ownerId, [withUserMessage]);
      if (activeOwnerId.current !== ownerId) return;
      upsertConversation(withUserMessage);
    } catch (storageError) {
      setCurrent(conversation);
      reportStorageError("Could not save your message", storageError);
      setIsSending(false);
      return;
    }

    const context = buildFounderContext(memories, projects, tasks, decisions);
    let output: EngineOutput;
    try {
      output = await requestEngine({
        conversationId: conversation.id,
        message: trimmed,
        context: recentConversationContext(conversation.messages),
        founderContext: context,
      });
    } catch (engineError) {
      if (activeOwnerId.current !== ownerId) return;
      const assistantMessage: ChatMessage = {
        id: createWorkspaceRecordId(),
        role: "assistant",
        content: engineError instanceof Error
          ? engineError.message
          : "The engine failed with an unexpected error.",
        createdAt: Date.now(),
      };
      const updated: Conversation = {
        ...withUserMessage,
        updatedAt: assistantMessage.createdAt,
        messages: [...withUserMessage.messages, assistantMessage],
      };
      upsertConversation(updated);
      try {
        await saveWorkspaceRecords(ownerId, [updated]);
      } catch (storageError) {
        reportStorageError("Could not save the engine response", storageError);
      }
      if (activeOwnerId.current === ownerId) setIsSending(false);
      return;
    }

    if (activeOwnerId.current !== ownerId) return;
    const createdAt = Date.now();
    const assistantMessage: ChatMessage = output.status === "failed"
      ? {
          id: createWorkspaceRecordId(),
          role: "assistant",
          content: output.error.message,
          createdAt,
          error: output.error,
        }
      : {
          id: createWorkspaceRecordId(),
          role: "assistant",
          content: output.response.text,
          createdAt,
          response: output.response,
        };
    const updated: Conversation = {
      ...withUserMessage,
      updatedAt: createdAt,
      messages: [...withUserMessage.messages, assistantMessage],
    };
    const candidates = output.status === "failed"
      ? []
      : output.response.memoryCandidates
        .filter((candidate) =>
          !memories.some((memory) =>
            memory.category === candidate.category &&
            memory.content.toLowerCase() === candidate.content.toLowerCase(),
          ),
        )
        .map((candidate) => ({
          ...candidate,
          id: createWorkspaceRecordId(),
          ownerId,
          kind: "memory" as const,
          status: "suggested" as const,
          assertionType: "assistant_inference" as const,
          sourceConversationId: conversation.id,
          createdAt,
          updatedAt: createdAt,
        }));
    upsertConversation(updated);
    if (candidates.length > 0) {
      setMemories((previous) => [...candidates, ...previous]);
    }
    try {
      await saveWorkspaceRecords(ownerId, [updated, ...candidates]);
    } catch (storageError) {
      reportStorageError("Could not persist the engine response", storageError);
    } finally {
      if (activeOwnerId.current === ownerId) setIsSending(false);
    }
  }

  function applyPrompt(prompt: string) {
    setDraft(prompt);
    setSection("conversation");
    setNavOpen(false);
  }

  async function addMemory(
    category: FounderMemory["category"],
    content: string,
  ) {
    if (!ownerId || !content.trim()) return;
    if (content.trim().length > 500) {
      setError("Founder memories must be 500 characters or fewer.");
      return;
    }
    const now = Date.now();
    const memory: FounderMemory = {
      id: createWorkspaceRecordId(),
      ownerId,
      kind: "memory",
      category,
      content: content.trim(),
      evidenceQuote: content.trim(),
      status: "confirmed",
      assertionType: "founder_statement",
      createdAt: now,
      updatedAt: now,
    };
    try {
      await saveWorkspaceRecords(ownerId, [memory]);
      if (activeOwnerId.current !== ownerId) return;
      setMemories((previous) => [memory, ...previous]);
      setError("");
    } catch (storageError) {
      reportStorageError("Could not add founder memory", storageError);
    }
  }

  async function confirmMemory(id: string) {
    if (!ownerId) return;
    const memory = memories.find((item) => item.id === id);
    if (!memory) return;
    const updated: FounderMemory = {
      ...memory,
      status: "confirmed",
      assertionType: "founder_confirmed",
      updatedAt: Date.now(),
    };
    try {
      await saveWorkspaceRecords(ownerId, [updated]);
      if (activeOwnerId.current !== ownerId) return;
      setMemories((previous) =>
        previous.map((item) => item.id === id ? updated : item),
      );
      setError("");
    } catch (storageError) {
      reportStorageError("Could not confirm founder memory", storageError);
    }
  }

  async function updateMemory(
    id: string,
    category: FounderMemory["category"],
    content: string,
  ) {
    if (!ownerId || !content.trim()) return;
    if (content.trim().length > 500) {
      setError("Founder memories must be 500 characters or fewer.");
      return;
    }
    const memory = memories.find((item) => item.id === id);
    if (!memory) return;
    const updated: FounderMemory = {
      ...memory,
      category,
      content: content.trim(),
      status: "confirmed",
      assertionType: "founder_corrected",
      updatedAt: Date.now(),
    };
    try {
      await saveWorkspaceRecords(ownerId, [updated]);
      if (activeOwnerId.current !== ownerId) return;
      setMemories((previous) =>
        previous.map((item) => item.id === id ? updated : item),
      );
      setError("");
    } catch (storageError) {
      reportStorageError("Could not update founder memory", storageError);
    }
  }

  async function removeMemory(id: string) {
    if (!ownerId) return;
    try {
      const deleted = await deleteWorkspaceRecord(ownerId, "memory", id);
      if (activeOwnerId.current !== ownerId) return;
      if (!deleted) {
        setError("That memory was not found in this user's workspace.");
        return;
      }
      setMemories((previous) => previous.filter((item) => item.id !== id));
      setError("");
    } catch (storageError) {
      reportStorageError("Could not delete founder memory", storageError);
    }
  }

  async function addProject(name: string, summary: string) {
    if (!ownerId || !name.trim() || !summary.trim()) return;
    if (name.trim().length > 120 || summary.trim().length > 500) {
      setError("Project names are limited to 120 characters and objectives to 500.");
      return;
    }
    const now = Date.now();
    const project: ProjectRecord = {
      id: createWorkspaceRecordId(),
      ownerId,
      kind: "project",
      name: name.trim(),
      summary: summary.trim(),
      status: "active",
      createdAt: now,
      updatedAt: now,
    };
    try {
      await saveWorkspaceRecords(ownerId, [project]);
      if (activeOwnerId.current !== ownerId) return;
      setProjects((previous) => [project, ...previous]);
      setError("");
    } catch (storageError) {
      reportStorageError("Could not add project", storageError);
    }
  }

  async function updateProject(
    project: ProjectRecord,
    update: Pick<ProjectRecord, "name" | "summary" | "status">,
  ) {
    if (!ownerId || project.ownerId !== ownerId) return;
    if (!update.name.trim() || !update.summary.trim()) return;
    if (update.name.trim().length > 120 || update.summary.trim().length > 500) {
      setError("Project names are limited to 120 characters and objectives to 500.");
      return;
    }
    const updated = {
      ...project,
      name: update.name.trim(),
      summary: update.summary.trim(),
      status: update.status,
      updatedAt: Date.now(),
    };
    try {
      await saveWorkspaceRecords(ownerId, [updated]);
      if (activeOwnerId.current !== ownerId) return;
      setProjects((previous) =>
        previous.map((item) => item.id === updated.id ? updated : item),
      );
      setError("");
    } catch (storageError) {
      reportStorageError("Could not update project", storageError);
    }
  }

  async function removeProject(id: string) {
    if (!ownerId) return;
    try {
      const deleted = await deleteWorkspaceRecord(ownerId, "project", id);
      if (activeOwnerId.current !== ownerId) return;
      if (!deleted) {
        setError("That project was not found in this user's workspace.");
        return;
      }
      setProjects((previous) => previous.filter((item) => item.id !== id));
      setError("");
    } catch (storageError) {
      reportStorageError("Could not delete project", storageError);
    }
  }

  async function approveActionPlan(
    response: MybuddyResponse,
    sourceConversationId: string,
    sourceMessageId: string,
    sourceDecisionId?: string,
  ) {
    if (
      !ownerId ||
      response.nextActions.length === 0 ||
      tasks.some((task) => task.sourceMessageId === sourceMessageId)
    ) return;
    const newTasks = createActionPlan(
      ownerId,
      response.nextActions,
      sourceConversationId,
      createWorkspaceRecordId,
      Date.now(),
      {
        sourceMessageId,
        ...(sourceDecisionId ? { sourceDecisionId } : {}),
      },
    );
    try {
      await saveWorkspaceRecords(ownerId, newTasks);
      if (activeOwnerId.current !== ownerId) return;
      setTasks((previous) => [...newTasks, ...previous]);
      setError("");
    } catch (storageError) {
      reportStorageError("Could not create approved action plan", storageError);
    }
  }

  async function updateTaskStatus(
    id: string,
    status: "in_progress" | "completed",
  ) {
    if (!ownerId) return;
    let updatedTasks: TaskRecord[];
    try {
      updatedTasks = transitionActionPlan(tasks, id, status, Date.now());
    } catch (workflowError) {
      setError(workflowError instanceof ActionPlanError
        ? workflowError.message
        : "The action plan could not be updated.");
      return;
    }

    const changedTasks = updatedTasks.filter((item, index) => item !== tasks[index]);
    try {
      await saveWorkspaceRecords(ownerId, changedTasks);
      if (activeOwnerId.current !== ownerId) return;
      setTasks(updatedTasks);
      setError("");
    } catch (storageError) {
      reportStorageError("Could not update task progress", storageError);
    }
  }

  async function updateTaskDueAt(id: string, dueAt: string) {
    if (!ownerId) return;
    const task = tasks.find((item) => item.id === id);
    if (!task) return;
    const updated: TaskRecord = {
      ...task,
      ...(dueAt ? { dueAt } : {}),
      updatedAt: Date.now(),
    };
    if (!dueAt) delete updated.dueAt;
    try {
      await saveWorkspaceRecords(ownerId, [updated]);
      if (activeOwnerId.current !== ownerId) return;
      setTasks((previous) =>
        previous.map((item) => item.id === id ? updated : item),
      );
      setError("");
    } catch (storageError) {
      reportStorageError("Could not update task deadline", storageError);
    }
  }

  async function recordDecision(
    details: DecisionDraft,
    sourceConversationId: string,
    sourceMessageId: string,
    approvedActions: readonly string[],
  ) {
    if (
      !ownerId ||
      !details.problem.trim() ||
      !details.chosenOption.trim() ||
      !details.rationale.trim() ||
      !details.expectedOutcome.trim()
    ) {
      return;
    }
    if (
      details.problem.length > 300 ||
      details.chosenOption.length > 300 ||
      details.rationale.length > 1000 ||
      details.expectedOutcome.length > 300 ||
      details.alternatives.length > 8 ||
      details.alternatives.some((item) => item.length > 500)
    ) {
      setError("Decision details exceed the supported length limits.");
      return;
    }
    const now = Date.now();
    const decisionId = createWorkspaceRecordId();
    const newTasks = createActionPlan(
      ownerId,
      approvedActions,
      sourceConversationId,
      createWorkspaceRecordId,
      now,
      {
        sourceMessageId,
        sourceDecisionId: decisionId,
      },
    );
    const decision: DecisionRecord = {
      id: decisionId,
      ownerId,
      kind: "decision",
      problem: details.problem.trim(),
      chosenOption: details.chosenOption.trim(),
      rationale: details.rationale.trim(),
      alternatives: details.alternatives.map((item) => item.trim()).filter(Boolean),
      expectedOutcome: details.expectedOutcome.trim(),
      actualOutcome: "",
      status: "active",
      ...(details.reviewAt ? { reviewAt: details.reviewAt } : {}),
      sourceConversationId,
      taskIds: newTasks.map((task) => task.id),
      createdAt: now,
      updatedAt: now,
    };
    try {
      await saveWorkspaceRecords(ownerId, [decision, ...newTasks]);
      if (activeOwnerId.current !== ownerId) return;
      setDecisions((previous) => [decision, ...previous]);
      if (newTasks.length > 0) setTasks((previous) => [...newTasks, ...previous]);
      setError("");
    } catch (storageError) {
      reportStorageError("Could not save decision and action plan", storageError);
    }
  }

  async function updateDecision(
    decision: DecisionRecord,
    update: DecisionUpdate,
  ) {
    if (!ownerId || decision.ownerId !== ownerId) return;
    if (
      !update.problem.trim() ||
      !update.chosenOption.trim() ||
      !update.rationale.trim() ||
      !update.expectedOutcome.trim()
    ) {
      setError("Decision problem, choice, rationale, and expected outcome are required.");
      return;
    }
    if (
      update.problem.length > 300 ||
      update.chosenOption.length > 300 ||
      update.rationale.length > 1000 ||
      update.expectedOutcome.length > 300 ||
      update.actualOutcome.length > 1000 ||
      update.alternatives.length > 8 ||
      update.alternatives.some((item) => item.length > 500)
    ) {
      setError("Decision details exceed the supported length limits.");
      return;
    }
    if (update.status === "completed" && !update.actualOutcome.trim()) {
      setError("Record the actual outcome before marking a decision reviewed.");
      return;
    }
    const updated: DecisionRecord = {
      ...decision,
      ...update,
      problem: update.problem.trim(),
      chosenOption: update.chosenOption.trim(),
      rationale: update.rationale.trim(),
      alternatives: update.alternatives.map((item) => item.trim()).filter(Boolean),
      expectedOutcome: update.expectedOutcome.trim(),
      actualOutcome: update.actualOutcome.trim(),
      updatedAt: Date.now(),
    };
    if (!update.reviewAt) delete updated.reviewAt;
    try {
      await saveWorkspaceRecords(ownerId, [updated]);
      if (activeOwnerId.current !== ownerId) return;
      setDecisions((previous) =>
        previous.map((item) => item.id === updated.id ? updated : item),
      );
      setError("");
    } catch (storageError) {
      reportStorageError("Could not update decision outcome", storageError);
    }
  }

  async function removeDecision(id: string) {
    if (!ownerId) return;
    if (tasks.some((task) => task.sourceDecisionId === id)) {
      setError("Delete or reassign this decision's actions before deleting it.");
      return;
    }
    try {
      const deleted = await deleteWorkspaceRecord(ownerId, "decision", id);
      if (activeOwnerId.current !== ownerId) return;
      if (!deleted) {
        setError("That decision was not found in this user's workspace.");
        return;
      }
      setDecisions((previous) => previous.filter((item) => item.id !== id));
      setError("");
    } catch (storageError) {
      reportStorageError("Could not delete decision", storageError);
    }
  }

  return {
    section,
    current,
    conversations,
    memories,
    projects,
    tasks,
    decisions,
    draft,
    setDraft,
    navOpen,
    isSending,
    loading,
    storageReady,
    error,
    openNav,
    closeNav,
    openSection,
    startNewConversation,
    openConversation,
    removeConversation,
    sendMessage,
    applyPrompt,
    addMemory,
    confirmMemory,
    updateMemory,
    removeMemory,
    addProject,
    updateProject,
    removeProject,
    approveActionPlan,
    updateTaskStatus,
    updateTaskDueAt,
    recordDecision,
    updateDecision,
    removeDecision,
  };
}
