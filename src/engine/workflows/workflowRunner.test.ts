/// <reference types="node" />

import assert from "node:assert/strict";
import { test } from "node:test";
import { ActionPlanError, createActionPlan, transitionActionPlan } from "./actionPlan.ts";
import {
  approveWorkflowStep,
  completeWorkflowStep,
  retryWorkflowStep,
  startWorkflow,
  WorkflowError,
  type WorkflowDefinition,
} from "./workflowRunner.ts";

test("action plans enforce approval, prerequisites, and completion order", () => {
  let id = 0;
  const tasks = createActionPlan(
    "owner",
    ["Interview customers", "Review evidence"],
    "conversation",
    () => `task-${++id}`,
    100,
    { sourceMessageId: "message" },
  );
  assert.equal(tasks[0].status, "ready");
  assert.equal(tasks[1].status, "blocked");
  assert.throws(
    () => transitionActionPlan(tasks, "task-2", "in_progress", 200),
    ActionPlanError,
  );

  const started = transitionActionPlan(tasks, "task-1", "in_progress", 200);
  const completed = transitionActionPlan(started, "task-1", "completed", 300);
  assert.equal(completed[1].status, "ready");
  assert.equal(completed[0].status, "completed");
});

test("deterministic workflow supports formulas, branches, and explicit approval", () => {
  const definition: WorkflowDefinition = {
    id: "pricing-check",
    steps: [
      {
        id: "margin",
        title: "Calculate margin",
        operation: {
          type: "percentage",
          left: { from: "unitProfit" },
          right: { from: "price" },
          output: "marginPercent",
        },
      },
      {
        id: "research",
        title: "Gather more evidence",
        condition: { key: "marginPercent", operator: "less_than", value: 20 },
      },
      {
        id: "launch",
        title: "Approve price test",
        dependsOn: ["margin"],
        condition: { key: "marginPercent", operator: "greater_than", value: 20 },
        requiresApproval: true,
      },
      {
        id: "measure",
        title: "Measure test",
        dependsOn: ["launch"],
      },
    ],
  };

  const started = startWorkflow(definition, { unitProfit: 30, price: 100 });
  assert.equal(started.context.marginPercent, 30);
  assert.equal(started.steps.research.status, "skipped");
  assert.equal(started.steps.launch.status, "awaiting_approval");
  assert.equal(started.steps.measure.status, "blocked");

  const approved = approveWorkflowStep(definition, started, "launch");
  assert.equal(approved.steps.launch.status, "ready");
  const launched = completeWorkflowStep(definition, approved, "launch");
  assert.equal(launched.steps.measure.status, "ready");
  const complete = completeWorkflowStep(definition, launched, "measure");
  assert.equal(complete.status, "completed");
});

test("failed calculations can be recovered with corrected context", () => {
  const definition: WorkflowDefinition = {
    id: "break-even-check",
    steps: [{
      id: "break-even",
      title: "Calculate break-even volume",
      operation: {
        type: "divide",
        left: 1000,
        right: { from: "contributionPerUnit" },
        output: "units",
      },
    }],
  };
  const failed = startWorkflow(definition, { contributionPerUnit: 0 });
  assert.equal(failed.status, "failed");
  assert.equal(failed.steps["break-even"].status, "failed");
  assert.match(failed.steps["break-even"].error ?? "", /divide by zero/i);

  const retried = retryWorkflowStep(
    definition,
    failed,
    "break-even",
    { contributionPerUnit: 25 },
  );
  assert.equal(retried.context.units, 40);
  assert.equal(retried.status, "completed");
});

test("workflow validation rejects cycles and unknown approvals", () => {
  assert.throws(
    () => startWorkflow({
      id: "cyclic",
      steps: [
        { id: "first", title: "First", dependsOn: ["second"] },
        { id: "second", title: "Second", dependsOn: ["first"] },
      ],
    }),
    WorkflowError,
  );
  assert.throws(
    () => approveWorkflowStep(
      { id: "simple", steps: [{ id: "action", title: "Action" }] },
      {
        workflowId: "simple",
        context: {},
        approvedStepIds: [],
        steps: { action: { status: "ready" } },
        status: "running",
      },
      "action",
    ),
    WorkflowError,
  );
});
