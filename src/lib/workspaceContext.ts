import type { FounderContext } from "../engine/contracts.ts";
import { MAX_FOUNDER_CONTEXT_CHARACTERS } from "../engine/contracts.ts";
import type {
  DecisionRecord,
  FounderMemory,
  ProjectRecord,
  TaskRecord,
} from "../types.ts";

export function buildFounderContext(
  memories: readonly FounderMemory[],
  projects: readonly ProjectRecord[],
  tasks: readonly TaskRecord[],
  decisions: readonly DecisionRecord[],
): FounderContext {
  let characters = 0;
  function selectWithinBudget<T>(
    items: readonly T[],
    maxItems: number,
    budget: number,
    textFor: (item: T) => readonly string[],
  ): T[] {
    let used = 0;
    const selected: T[] = [];
    for (const item of items) {
      if (selected.length === maxItems) break;
      const length = textFor(item).reduce((total, text) => total + text.length, 0);
      if (
        used + length > budget ||
        characters + length > MAX_FOUNDER_CONTEXT_CHARACTERS
      ) {
        continue;
      }
      selected.push(item);
      used += length;
      characters += length;
    }
    return selected;
  }

  return {
    memories: selectWithinBudget(
      memories.filter((memory) => memory.status === "confirmed"),
      30,
      3000,
      (memory) => [memory.content],
    ).map(({ category, content }) => ({ category, content })),
    projects: selectWithinBudget(
      projects.filter((project) => project.status !== "completed"),
      20,
      1500,
      (project) => [project.name, project.summary],
    ).map(({ name, summary, status }) => ({ name, summary, status })),
    tasks: selectWithinBudget(
      tasks.filter((task) => task.status !== "completed"),
      30,
      1000,
      (task) => [task.title],
    ).map(({ title, status, dueAt }) => ({
      title,
      status: status === "completed" ? "ready" : status,
      ...(dueAt ? { dueAt } : {}),
    })),
    decisions: selectWithinBudget(
      decisions,
      20,
      2500,
      (decision) => [
        decision.problem,
        decision.chosenOption,
        decision.rationale,
        decision.expectedOutcome,
        ...(decision.actualOutcome.trim() ? [decision.actualOutcome] : []),
      ],
    ).map((decision) => ({
      problem: decision.problem,
      chosenOption: decision.chosenOption,
      rationale: decision.rationale,
      status: decision.status,
      expectedOutcome: decision.expectedOutcome,
      ...(decision.actualOutcome.trim()
        ? { actualOutcome: decision.actualOutcome }
        : {}),
    })),
  };
}
