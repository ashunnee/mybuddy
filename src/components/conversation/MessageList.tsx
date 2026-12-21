import { useEffect, useRef, useState, type FormEvent } from "react";
import type { ChatMessage, DecisionDraft } from "../../types.ts";
import { formatTimestamp } from "../../lib/format.ts";
import { getCapabilityLabel } from "../../engine/capabilities/registry.ts";
import { Button } from "../ui/Button.tsx";

type MessageListProps = {
  messages: readonly ChatMessage[];
  approvedMessageIds: ReadonlySet<string>;
  onApproveActions: (
    response: NonNullable<ChatMessage["response"]>,
    messageId: string,
  ) => void;
  onRecordDecision: (
    decision: DecisionDraft,
    messageId: string,
    approvedActions: readonly string[],
  ) => void;
};

function DecisionCapture({
  message,
  onRecordDecision,
}: {
  message: ChatMessage;
  onRecordDecision: MessageListProps["onRecordDecision"];
}) {
  const response = message.response;
  const [chosenOption, setChosenOption] = useState(response?.alternatives[0] ?? "");
  const [expectedOutcome, setExpectedOutcome] = useState("");
  const [reviewAt, setReviewAt] = useState("");
  const [includeActions, setIncludeActions] = useState(true);

  if (!response) return null;
  const validResponse = response;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!expectedOutcome.trim() || !chosenOption.trim()) return;
    onRecordDecision(
      {
        problem: validResponse.understoodIntent,
        chosenOption,
        rationale: validResponse.text,
        alternatives: validResponse.alternatives,
        expectedOutcome,
        ...(reviewAt ? { reviewAt } : {}),
      },
      message.id,
      includeActions ? validResponse.nextActions : [],
    );
    setExpectedOutcome("");
    setReviewAt("");
  }

  return (
    <details className="mt-4 border-t border-line pt-3">
      <summary className="cursor-pointer text-xs font-medium text-accent">
        Record founder decision
      </summary>
      <form onSubmit={submit} className="mt-3 grid gap-3">
        <label htmlFor={`decision-choice-${message.id}`} className="text-xs font-medium">
          What are you choosing?
        </label>
        <input
          id={`decision-choice-${message.id}`}
          value={chosenOption}
          onChange={(event) => setChosenOption(event.target.value)}
          maxLength={300}
          required
          className="rounded-lg border border-line bg-white p-2 text-sm text-ink"
          placeholder="Your selected option"
        />
        <label htmlFor={`decision-outcome-${message.id}`} className="text-xs font-medium">
          What outcome do you expect?
        </label>
        <textarea
          id={`decision-outcome-${message.id}`}
          value={expectedOutcome}
          onChange={(event) => setExpectedOutcome(event.target.value)}
          maxLength={300}
          rows={2}
          required
          className="rounded-lg border border-line bg-white p-2 text-sm text-ink"
          placeholder="Describe a measurable result where possible."
        />
        <label htmlFor={`decision-review-${message.id}`} className="text-xs font-medium">
          Review date (optional)
        </label>
        <input
          id={`decision-review-${message.id}`}
          type="date"
          value={reviewAt}
          onChange={(event) => setReviewAt(event.target.value)}
          className="rounded-lg border border-line bg-white p-2 text-sm text-ink"
        />
        {response.nextActions.length > 0 ? (
          <label className="flex items-start gap-2 text-xs text-muted">
            <input
              type="checkbox"
              checked={includeActions}
              onChange={(event) => setIncludeActions(event.target.checked)}
            />
            Approve the listed next actions and track them with this decision
          </label>
        ) : null}
        <Button type="submit">Save decision</Button>
      </form>
    </details>
  );
}

export function MessageList({
  messages,
  approvedMessageIds,
  onApproveActions,
  onRecordDecision,
}: MessageListProps) {
  const endRef = useRef<HTMLLIElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [messages.length]);

  return (
    <ol className="flex flex-col gap-4 py-8" aria-label="Messages">
      {messages.map((message) => (
        <li
          key={message.id}
          className={`flex ${message.role === "user" ? "justify-end" : "justify-start"}`}
        >
          <article className={`max-w-[90%] rounded-2xl px-4 py-3 ${
            message.role === "user"
              ? "bg-ink text-panel"
              : "border border-line bg-paper text-ink"
          }`}>
            <p className="sr-only">
              {message.role === "user" ? "You" : "Mybuddy"}
            </p>
            <p className="text-sm leading-relaxed wrap-break-word whitespace-pre-wrap">
              {message.content}
            </p>
            {message.response ? (
              <>
                <p className="mt-2 text-xs text-muted">
                  Capability focus: {message.response.capabilities.map(getCapabilityLabel).join(" · ")}
                </p>
                <details className="mt-3 border-t border-line pt-3">
                  <summary className="cursor-pointer text-xs font-medium text-accent">
                    Reasoning summary · {message.response.approach}
                  </summary>
                  <dl className="mt-3 grid gap-2 text-xs">
                    {message.response.observations.length > 0 ? (
                      <div><dt className="font-medium">Observations</dt><dd>{message.response.observations.join(" · ")}</dd></div>
                    ) : null}
                    {message.response.assumptions.length > 0 ? (
                      <div><dt className="font-medium">Assumptions</dt><dd>{message.response.assumptions.join(" · ")}</dd></div>
                    ) : null}
                    {message.response.risks.length > 0 ? (
                      <div><dt className="font-medium">Risks</dt><dd>{message.response.risks.join(" · ")}</dd></div>
                    ) : null}
                    {message.response.alternatives.length > 0 ? (
                      <div><dt className="font-medium">Alternatives</dt><dd>{message.response.alternatives.join(" · ")}</dd></div>
                    ) : null}
                    {message.response.tradeoffs.length > 0 ? (
                      <div><dt className="font-medium">Trade-offs</dt><dd>{message.response.tradeoffs.join(" · ")}</dd></div>
                    ) : null}
                    {message.response.uncertainties.length > 0 ? (
                      <div><dt className="font-medium">Uncertainty</dt><dd>{message.response.uncertainties.join(" · ")}</dd></div>
                    ) : null}
                  </dl>
                </details>
                {message.response.nextActions.length > 0 ? (
                  <section className="mt-3 border-t border-line pt-3">
                    <p className="text-xs font-medium">Suggested next actions</p>
                    <ol className="mt-2 list-decimal space-y-1 pl-5 text-xs">
                      {message.response.nextActions.map((action, index) => (
                        <li key={`${message.id}-action-${index}`}>{action}</li>
                      ))}
                    </ol>
                    {approvedMessageIds.has(message.id) ? (
                      <p className="mt-2 text-xs text-muted">Approved and tracked in Tasks.</p>
                    ) : (
                      <Button
                        variant="secondary"
                        className="mt-3"
                        onClick={() => onApproveActions(message.response!, message.id)}
                      >
                        Approve actions as tasks
                      </Button>
                    )}
                  </section>
                ) : null}
                <DecisionCapture
                  message={message}
                  onRecordDecision={onRecordDecision}
                />
              </>
            ) : null}
            <time
              dateTime={new Date(message.createdAt).toISOString()}
              className={`mt-1.5 block text-xs ${
                message.role === "user"
                  ? "text-right text-panel/70"
                  : "text-muted"
              }`}
            >
              {formatTimestamp(message.createdAt)}
            </time>
          </article>
        </li>
      ))}
      <li ref={endRef} aria-hidden="true" className="h-px" />
    </ol>
  );
}
