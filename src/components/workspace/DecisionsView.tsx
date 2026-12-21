import { useState } from "react";
import type { DecisionRecord, DecisionUpdate, TaskRecord } from "../../types.ts";
import { Button } from "../ui/Button.tsx";
import { PageFrame, PageHeader } from "./PageFrame.tsx";

type DecisionsViewProps = {
  decisions: readonly DecisionRecord[];
  tasks: readonly TaskRecord[];
  onUpdate: (
    decision: DecisionRecord,
    update: DecisionUpdate,
  ) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
};

function DecisionEntry({
  decision,
  tasks,
  onUpdate,
  onDelete,
}: {
  decision: DecisionRecord;
  tasks: readonly TaskRecord[];
  onUpdate: DecisionsViewProps["onUpdate"];
  onDelete: (id: string) => Promise<void>;
}) {
  const [actualOutcome, setActualOutcome] = useState(decision.actualOutcome);
  const [status, setStatus] = useState(decision.status);
  const [problem, setProblem] = useState(decision.problem);
  const [chosenOption, setChosenOption] = useState(decision.chosenOption);
  const [rationale, setRationale] = useState(decision.rationale);
  const [alternatives, setAlternatives] = useState(decision.alternatives.join("\n"));
  const [expectedOutcome, setExpectedOutcome] = useState(decision.expectedOutcome);
  const [reviewAt, setReviewAt] = useState(decision.reviewAt ?? "");
  const decisionTasks = tasks.filter((task) => task.sourceDecisionId === decision.id);
  const completedTasks = decisionTasks.filter((task) => task.status === "completed").length;

  function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void onUpdate(decision, {
      problem,
      chosenOption,
      rationale,
      alternatives: alternatives.split("\n"),
      expectedOutcome,
      actualOutcome,
      status,
      ...(reviewAt ? { reviewAt } : {}),
    });
  }

  return (
    <article className="rounded-2xl border border-line bg-paper p-4">
      <form onSubmit={save} className="mt-4 grid gap-3 border-t border-line pt-4">
        <label htmlFor={`decision-problem-${decision.id}`} className="text-sm font-medium">
          Decision problem
        </label>
        <input
          id={`decision-problem-${decision.id}`}
          value={problem}
          onChange={(event) => setProblem(event.target.value)}
          maxLength={300}
          required
          className="rounded-lg border border-line bg-white p-2 text-sm"
        />
        <label htmlFor={`decision-choice-${decision.id}`} className="text-sm font-medium">
          Chosen option
        </label>
        <input
          id={`decision-choice-${decision.id}`}
          value={chosenOption}
          onChange={(event) => setChosenOption(event.target.value)}
          maxLength={300}
          required
          className="rounded-lg border border-line bg-white p-2 text-sm"
        />
        <label htmlFor={`decision-rationale-${decision.id}`} className="text-sm font-medium">
          Rationale
        </label>
        <textarea
          id={`decision-rationale-${decision.id}`}
          value={rationale}
          onChange={(event) => setRationale(event.target.value)}
          maxLength={1000}
          rows={3}
          required
          className="rounded-lg border border-line bg-white p-3 text-sm"
        />
        <label htmlFor={`decision-alternatives-${decision.id}`} className="text-sm font-medium">
          Alternatives considered (one per line)
        </label>
        <textarea
          id={`decision-alternatives-${decision.id}`}
          value={alternatives}
          onChange={(event) => setAlternatives(event.target.value)}
          maxLength={1500}
          rows={2}
          className="rounded-lg border border-line bg-white p-3 text-sm"
        />
        <label htmlFor={`decision-expected-${decision.id}`} className="text-sm font-medium">
          Expected outcome
        </label>
        <textarea
          id={`decision-expected-${decision.id}`}
          value={expectedOutcome}
          onChange={(event) => setExpectedOutcome(event.target.value)}
          maxLength={300}
          rows={2}
          required
          className="rounded-lg border border-line bg-white p-3 text-sm"
        />
        <label htmlFor={`decision-actual-${decision.id}`} className="text-sm font-medium">
          Actual outcome
        </label>
        <textarea
          id={`decision-actual-${decision.id}`}
          value={actualOutcome}
          onChange={(event) => setActualOutcome(event.target.value)}
          maxLength={1000}
          rows={3}
          placeholder="Record what happened and any evidence."
          className="rounded-lg border border-line bg-white p-3 text-sm"
        />
        <label htmlFor={`decision-review-${decision.id}`} className="text-sm font-medium">
          Review date
        </label>
        <input
          id={`decision-review-${decision.id}`}
          type="date"
          value={reviewAt}
          onChange={(event) => setReviewAt(event.target.value)}
          className="rounded-lg border border-line bg-white p-2 text-sm"
        />
        <label htmlFor={`decision-status-${decision.id}`} className="text-sm font-medium">
          Decision status
        </label>
        <select
          id={`decision-status-${decision.id}`}
          value={status}
          onChange={(event) => setStatus(event.target.value as DecisionRecord["status"])}
          className="rounded-lg border border-line bg-white p-2 text-sm"
        >
          <option value="active">Active</option>
          <option value="reconsider">Needs reconsideration</option>
          <option value="completed">Reviewed</option>
        </select>
        {decisionTasks.length > 0 ? (
          <p className="text-xs text-muted">
            Action progress: {completedTasks}/{decisionTasks.length} complete
          </p>
        ) : null}
        <div className="flex flex-wrap gap-2">
          <Button type="submit">Save outcome</Button>
          <Button
            variant="secondary"
            onClick={() => {
              if (window.confirm("Delete this decision and its history?")) {
                void onDelete(decision.id);
              }
            }}
          >
            Delete
          </Button>
        </div>
      </form>
    </article>
  );
}

export function DecisionsView({
  decisions,
  tasks,
  onUpdate,
  onDelete,
}: DecisionsViewProps) {
  return (
    <PageFrame>
      <PageHeader
        title="Decisions"
        summary="Capture the choice and rationale, set an expected outcome, and return later to compare the result or reconsider."
      />
      <section className="mt-8 flex flex-col gap-3" aria-label="Decision history">
        {decisions.length === 0 ? (
          <p className="text-sm text-muted">
            No decisions recorded. Use “Record decision” on a Mybuddy response.
          </p>
        ) : decisions.map((decision) => (
          <DecisionEntry
            key={decision.id}
            decision={decision}
            tasks={tasks}
            onUpdate={onUpdate}
            onDelete={onDelete}
          />
        ))}
      </section>
    </PageFrame>
  );
}
