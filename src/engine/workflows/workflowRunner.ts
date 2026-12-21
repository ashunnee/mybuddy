export type WorkflowValue = string | number | boolean;
export type WorkflowNumber = number | { from: string };

export type WorkflowCondition = {
  key: string;
  operator: "equals" | "greater_than" | "less_than" | "is_true";
  value?: WorkflowValue;
};

export type WorkflowOperation =
  | { type: "set"; value: WorkflowValue; output: string }
  | { type: "sum"; inputs: WorkflowNumber[]; output: string }
  | { type: "multiply"; inputs: WorkflowNumber[]; output: string }
  | { type: "subtract"; left: WorkflowNumber; right: WorkflowNumber; output: string }
  | { type: "divide"; left: WorkflowNumber; right: WorkflowNumber; output: string }
  | { type: "percentage"; left: WorkflowNumber; right: WorkflowNumber; output: string };

export type WorkflowStep = {
  id: string;
  title: string;
  dependsOn?: string[];
  requiresApproval?: boolean;
  condition?: WorkflowCondition;
  operation?: WorkflowOperation;
};

export type WorkflowDefinition = {
  id: string;
  steps: readonly WorkflowStep[];
};

export type WorkflowStepStatus =
  | "pending"
  | "blocked"
  | "awaiting_approval"
  | "ready"
  | "completed"
  | "skipped"
  | "failed";

export type WorkflowRun = {
  workflowId: string;
  context: Record<string, WorkflowValue>;
  approvedStepIds: string[];
  steps: Record<string, { status: WorkflowStepStatus; error?: string }>;
  status: "running" | "awaiting_approval" | "completed" | "failed";
};

export class WorkflowError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "WorkflowError";
  }
}

function validateDefinition(definition: WorkflowDefinition): void {
  if (!definition.id || definition.steps.length === 0) {
    throw new WorkflowError("A workflow requires an identifier and at least one step.");
  }
  const ids = new Set<string>();
  for (const step of definition.steps) {
    if (!step.id || ids.has(step.id)) {
      throw new WorkflowError("Workflow step identifiers must be unique and non-empty.");
    }
    ids.add(step.id);
  }
  for (const step of definition.steps) {
    if (step.dependsOn?.some((id) => !ids.has(id))) {
      throw new WorkflowError(`Workflow step "${step.id}" has an unknown dependency.`);
    }
  }

  const visiting = new Set<string>();
  const visited = new Set<string>();
  const visit = (id: string) => {
    if (visiting.has(id)) throw new WorkflowError("Workflow dependencies cannot contain cycles.");
    if (visited.has(id)) return;
    visiting.add(id);
    const step = definition.steps.find((item) => item.id === id);
    for (const dependencyId of step?.dependsOn ?? []) visit(dependencyId);
    visiting.delete(id);
    visited.add(id);
  };
  for (const id of ids) visit(id);
}

function conditionMatches(
  condition: WorkflowCondition,
  context: Record<string, WorkflowValue>,
): boolean {
  const actual = context[condition.key];
  if (actual === undefined) {
    throw new WorkflowError(`Workflow condition is missing context value "${condition.key}".`);
  }
  switch (condition.operator) {
    case "equals":
      return actual === condition.value;
    case "greater_than":
      return typeof actual === "number" &&
        typeof condition.value === "number" &&
        actual > condition.value;
    case "less_than":
      return typeof actual === "number" &&
        typeof condition.value === "number" &&
        actual < condition.value;
    case "is_true":
      return actual === true;
  }
}

function calculate(
  operation: WorkflowOperation,
  context: Record<string, WorkflowValue>,
): WorkflowValue {
  if (operation.type === "set") {
    if (typeof operation.value === "number" && !Number.isFinite(operation.value)) {
      throw new WorkflowError("Workflow values must be finite numbers.");
    }
    return operation.value;
  }
  const numberValue = (value: WorkflowNumber): number => {
    if (typeof value === "number") {
      if (!Number.isFinite(value)) {
        throw new WorkflowError("Workflow calculations require finite numbers.");
      }
      return value;
    }
    const resolved = context[value.from];
    if (typeof resolved !== "number" || !Number.isFinite(resolved)) {
      throw new WorkflowError(`Workflow calculation requires numeric context "${value.from}".`);
    }
    return resolved;
  };
  let result: number;
  if (operation.type === "sum") {
    result = operation.inputs.reduce<number>((sum, value) => sum + numberValue(value), 0);
  } else if (operation.type === "multiply") {
    result = operation.inputs.reduce<number>((product, value) => product * numberValue(value), 1);
  } else if (operation.type === "subtract") {
    result = numberValue(operation.left) - numberValue(operation.right);
  } else if (operation.type === "divide") {
    const right = numberValue(operation.right);
    if (right === 0) throw new WorkflowError("Workflow calculation cannot divide by zero.");
    result = numberValue(operation.left) / right;
  } else {
    const right = numberValue(operation.right);
    if (right === 0) throw new WorkflowError("Workflow percentage cannot use a zero denominator.");
    result = (numberValue(operation.left) / right) * 100;
  }
  if (!Number.isFinite(result)) {
    throw new WorkflowError("Workflow calculation produced a non-finite result.");
  }
  return result;
}

function refreshRun(
  definition: WorkflowDefinition,
  run: WorkflowRun,
): WorkflowRun {
  let changed = true;
  while (changed) {
    changed = false;
    for (const step of definition.steps) {
      const state = run.steps[step.id];
      if (!state || state.status === "completed" || state.status === "skipped" || state.status === "failed") {
        continue;
      }
      try {
        if (step.condition && !conditionMatches(step.condition, run.context)) {
          state.status = "skipped";
          changed = true;
          continue;
        }
        const dependencies = step.dependsOn ?? [];
        if (dependencies.some((id) => run.steps[id]?.status === "failed")) {
          state.status = "blocked";
          continue;
        }
        if (dependencies.some((id) => run.steps[id]?.status === "skipped")) {
          state.status = "skipped";
          changed = true;
          continue;
        }
        if (dependencies.some((id) => run.steps[id]?.status !== "completed")) {
          state.status = "blocked";
          continue;
        }
        if (step.requiresApproval && !run.approvedStepIds.includes(step.id)) {
          state.status = "awaiting_approval";
          continue;
        }
        if (step.operation) {
          run.context[step.operation.output] = calculate(step.operation, run.context);
          state.status = "completed";
          changed = true;
        } else {
          state.status = "ready";
        }
      } catch (error) {
        state.status = "failed";
        state.error = error instanceof Error ? error.message : "Workflow step failed.";
        changed = true;
      }
    }
  }

  const states = Object.values(run.steps);
  run.status = states.some((state) => state.status === "failed")
    ? "failed"
    : states.every((state) => state.status === "completed" || state.status === "skipped")
      ? "completed"
      : states.some((state) => state.status === "awaiting_approval")
        ? "awaiting_approval"
        : "running";
  return run;
}

export function startWorkflow(
  definition: WorkflowDefinition,
  context: Record<string, WorkflowValue> = {},
): WorkflowRun {
  validateDefinition(definition);
  const run: WorkflowRun = {
    workflowId: definition.id,
    context: { ...context },
    approvedStepIds: [],
    steps: Object.fromEntries(definition.steps.map((step) => [
      step.id,
      { status: "pending" as const },
    ])),
    status: "running",
  };
  return refreshRun(definition, run);
}

export function approveWorkflowStep(
  definition: WorkflowDefinition,
  run: WorkflowRun,
  stepId: string,
): WorkflowRun {
  if (!definition.steps.some((step) => step.id === stepId)) {
    throw new WorkflowError("Cannot approve an unknown workflow step.");
  }
  const state = run.steps[stepId];
  if (!state || state.status !== "awaiting_approval") {
    throw new WorkflowError("This workflow step is not waiting for approval.");
  }
  run.approvedStepIds = [...new Set([...run.approvedStepIds, stepId])];
  return refreshRun(definition, run);
}

export function completeWorkflowStep(
  definition: WorkflowDefinition,
  run: WorkflowRun,
  stepId: string,
): WorkflowRun {
  const state = run.steps[stepId];
  if (!state || state.status !== "ready") {
    throw new WorkflowError("Only a ready workflow step can be completed.");
  }
  state.status = "completed";
  return refreshRun(definition, run);
}

export function retryWorkflowStep(
  definition: WorkflowDefinition,
  run: WorkflowRun,
  stepId: string,
  contextUpdates: Record<string, WorkflowValue> = {},
): WorkflowRun {
  const step = definition.steps.find((item) => item.id === stepId);
  const state = run.steps[stepId];
  if (!step || !state || state.status !== "failed") {
    throw new WorkflowError("Only a failed workflow step can be retried.");
  }
  run.context = { ...run.context, ...contextUpdates };
  delete state.error;
  state.status = "pending";
  return refreshRun(definition, run);
}
