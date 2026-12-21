import type { TaskRecord } from "../../types.ts";

export class ActionPlanError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ActionPlanError";
  }
}

export function createActionPlan(
  ownerId: string,
  actions: readonly string[],
  sourceConversationId: string,
  createId: () => string,
  now: number,
  options: {
    sourceMessageId?: string;
    sourceDecisionId?: string;
  } = {},
): TaskRecord[] {
  if (!ownerId || !sourceConversationId) {
    throw new ActionPlanError("An owner and source conversation are required.");
  }
  const cleanedActions = actions
    .map((action) => action.trim())
    .filter(Boolean)
    .slice(0, 5);
  let previousId: string | undefined;

  return cleanedActions.map((title) => {
    const id = createId();
    const task: TaskRecord = {
      id,
      ownerId,
      kind: "task",
      title,
      status: previousId ? "blocked" : "ready",
      dependencyIds: previousId ? [previousId] : [],
      sourceConversationId,
      ...(options.sourceMessageId ? { sourceMessageId: options.sourceMessageId } : {}),
      ...(options.sourceDecisionId ? { sourceDecisionId: options.sourceDecisionId } : {}),
      createdAt: now,
      updatedAt: now,
    };
    previousId = id;
    return task;
  });
}

export function transitionActionPlan(
  tasks: readonly TaskRecord[],
  taskId: string,
  nextStatus: "in_progress" | "completed",
  now: number,
): TaskRecord[] {
  const task = tasks.find((item) => item.id === taskId);
  if (!task) throw new ActionPlanError("Task not found in this workspace.");
  if (task.status === "completed") {
    throw new ActionPlanError("Completed tasks cannot be changed.");
  }
  if (nextStatus === "completed" && task.status !== "in_progress") {
    throw new ActionPlanError("Start a task before marking it complete.");
  }
  const prerequisitesComplete = task.dependencyIds.every((dependencyId) =>
    tasks.some((dependency) =>
      dependency.id === dependencyId && dependency.status === "completed",
    ),
  );
  if (!prerequisitesComplete) {
    throw new ActionPlanError("Complete prerequisite actions before progressing this task.");
  }

  const updated = tasks.map((candidate) =>
    candidate.id === taskId
      ? { ...candidate, status: nextStatus, updatedAt: now }
      : candidate,
  );
  if (nextStatus !== "completed") return updated;

  const completedIds = new Set([
    ...tasks.filter((item) => item.status === "completed").map((item) => item.id),
    taskId,
  ]);
  return updated.map((candidate) => {
    if (
      candidate.status !== "blocked" ||
      !candidate.dependencyIds.includes(taskId) ||
      !candidate.dependencyIds.every((dependencyId) => completedIds.has(dependencyId))
    ) {
      return candidate;
    }
    return { ...candidate, status: "ready", updatedAt: now };
  });
}
