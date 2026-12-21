/// <reference types="node" />

import assert from "node:assert/strict";
import { test } from "node:test";
import {
  MAX_FOUNDER_CONTEXT_CHARACTERS,
} from "../engine/contracts.ts";
import type {
  DecisionRecord,
  FounderMemory,
  ProjectRecord,
  TaskRecord,
} from "../types.ts";
import { buildFounderContext } from "./workspaceContext.ts";

const now = Date.now();

test("sends only confirmed memories and retains decision outcomes", () => {
  const memories: FounderMemory[] = [
    {
      id: "confirmed",
      ownerId: "owner",
      kind: "memory",
      category: "goals",
      content: "Build a sustainable business.",
      evidenceQuote: "I want to build a sustainable business.",
      status: "confirmed",
      assertionType: "founder_confirmed",
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "suggested",
      ownerId: "owner",
      kind: "memory",
      category: "goals",
      content: "Maybe interested in fundraising.",
      evidenceQuote: "Should I fundraise?",
      status: "suggested",
      assertionType: "assistant_inference",
      createdAt: now,
      updatedAt: now,
    },
  ];
  const decision: DecisionRecord = {
    id: "decision",
    ownerId: "owner",
    kind: "decision",
    problem: "How to validate demand?",
    chosenOption: "Run a paid pilot.",
    rationale: "It tests willingness to pay.",
    alternatives: ["Run interviews."],
    expectedOutcome: "One paying customer.",
    actualOutcome: "Two customers paid.",
    status: "completed",
    sourceConversationId: "conversation",
    taskIds: [],
    createdAt: now,
    updatedAt: now,
  };

  const context = buildFounderContext(memories, [], [], [decision]);
  assert.deepEqual(context.memories, [
    { category: "goals", content: "Build a sustainable business." },
  ]);
  assert.equal(context.decisions[0].actualOutcome, "Two customers paid.");
});

test("bounds selected workspace context to the engine contract", () => {
  const memories: FounderMemory[] = Array.from({ length: 30 }, (_, index) => ({
    id: `memory-${index}`,
    ownerId: "owner",
    kind: "memory",
    category: "background",
    content: "m".repeat(500),
    evidenceQuote: "",
    status: "confirmed",
    assertionType: "founder_statement",
    createdAt: now - index,
    updatedAt: now - index,
  }));
  const projects: ProjectRecord[] = Array.from({ length: 20 }, (_, index) => ({
    id: `project-${index}`,
    ownerId: "owner",
    kind: "project",
    name: "p".repeat(120),
    summary: "s".repeat(500),
    status: "active",
    createdAt: now - index,
    updatedAt: now - index,
  }));
  const tasks: TaskRecord[] = Array.from({ length: 30 }, (_, index) => ({
    id: `task-${index}`,
    ownerId: "owner",
    kind: "task",
    title: "t".repeat(300),
    status: "ready",
    dependencyIds: [],
    createdAt: now - index,
    updatedAt: now - index,
  }));
  const decisions: DecisionRecord[] = Array.from({ length: 20 }, (_, index) => ({
    id: `decision-${index}`,
    ownerId: "owner",
    kind: "decision",
    problem: "p".repeat(300),
    chosenOption: "c".repeat(300),
    rationale: "r".repeat(600),
    alternatives: [],
    expectedOutcome: "e".repeat(300),
    actualOutcome: "a".repeat(500),
    status: "active",
    sourceConversationId: "conversation",
    taskIds: [],
    createdAt: now - index,
    updatedAt: now - index,
  }));

  const context = buildFounderContext(memories, projects, tasks, decisions);
  const characters = [
    ...context.memories.map((item) => item.content),
    ...context.projects.flatMap((item) => [item.name, item.summary]),
    ...context.tasks.map((item) => item.title),
    ...context.decisions.flatMap((item) => [
      item.problem,
      item.chosenOption,
      item.rationale,
      item.expectedOutcome,
      item.actualOutcome ?? "",
    ]),
  ].reduce((total, text) => total + text.length, 0);

  assert.ok(characters <= MAX_FOUNDER_CONTEXT_CHARACTERS);
});
