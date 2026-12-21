import { useEffect, useRef } from "react";
import type { ChatMessage } from "../../types.ts";
import { formatTimestamp } from "../../lib/format.ts";

type MessageListProps = {
  messages: readonly ChatMessage[];
  sending?: boolean;
};

export function MessageList({ messages, sending = false }: MessageListProps) {
  const endRef = useRef<HTMLLIElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [messages.length, sending]);

  return (
    <ol className="flex flex-col gap-4 py-8" aria-label="Messages" aria-live="polite">
      {messages.map((message) => (
        <li
          key={message.id}
          className={message.role === "user" ? "flex justify-end" : "flex justify-start"}
        >
          <article
            className={
              message.role === "user"
                ? "max-w-[85%] rounded-2xl bg-ink px-4 py-3 text-panel"
                : "max-w-[90%] rounded-2xl border border-line bg-panel px-4 py-3 text-ink"
            }
          >
            <p className="sr-only">{message.role === "user" ? "You" : "Mybuddy"}</p>
            <p className="text-sm leading-relaxed wrap-break-word whitespace-pre-wrap">
              {message.content}
            </p>
            <time
              dateTime={new Date(message.createdAt).toISOString()}
              className={
                message.role === "user"
                  ? "mt-1.5 block text-right text-xs text-panel/70"
                  : "mt-1.5 block text-xs text-muted"
              }
            >
              {formatTimestamp(message.createdAt)}
            </time>
          </article>
        </li>
      ))}
      {sending ? (
        <li className="text-sm text-muted" role="status">Mybuddy is thinking…</li>
      ) : null}
      <li ref={endRef} aria-hidden="true" className="h-px" />
    </ol>
  );
}
