import { useEffect, useRef } from "react";
import type { ChatMessage } from "../../types.ts";
import { formatTimestamp } from "../../lib/format.ts";

type MessageListProps = {
  messages: readonly ChatMessage[];
};

export function MessageList({ messages }: MessageListProps) {
  const endRef = useRef<HTMLLIElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [messages.length]);

  return (
    <ol className="flex flex-col gap-4 py-8" aria-label="Messages">
      {messages.map((message) => (
        <li key={message.id} className="flex justify-end">
          <article className="max-w-[85%] rounded-2xl bg-ink px-4 py-3 text-panel">
            <p className="sr-only">You</p>
            <p className="text-sm leading-relaxed wrap-break-word whitespace-pre-wrap">
              {message.content}
            </p>
            <time
              dateTime={new Date(message.createdAt).toISOString()}
              className="mt-1.5 block text-right text-xs text-panel/70"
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
