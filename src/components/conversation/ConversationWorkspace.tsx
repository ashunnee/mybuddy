import { useEffect, useRef, useState } from "react";
import type { ChatMessage } from "../../types.ts";
import { MessageInput } from "./MessageInput.tsx";
import { MessageList } from "./MessageList.tsx";
import { WelcomeScreen } from "./WelcomeScreen.tsx";

type ConversationWorkspaceProps = {
  title: string;
  messages: readonly ChatMessage[];
  draft: string;
  sending: boolean;
  sendError: string | null;
  onDraftChange: (value: string) => void;
  onSend: (content: string) => void;
  onPrompt: (prompt: string) => void;
};

export function ConversationWorkspace({
  title,
  messages,
  draft,
  sending,
  sendError,
  onDraftChange,
  onSend,
  onPrompt,
}: ConversationWorkspaceProps) {
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const [promptNonce, setPromptNonce] = useState(0);

  useEffect(() => {
    if (promptNonce === 0) return;
    const field = inputRef.current;
    if (!field) return;
    field.focus();
    const end = field.value.length;
    field.setSelectionRange(end, end);
  }, [promptNonce]);

  function handlePrompt(prompt: string) {
    onPrompt(prompt);
    setPromptNonce((value) => value + 1);
  }

  return (
    <section aria-label="Conversation" className="flex h-full min-h-0 flex-col">
      <div className="hidden border-b border-line px-6 py-4 md:block">
        <div className="mx-auto flex w-full max-w-2xl items-baseline justify-between gap-4">
          <h1 className="truncate text-sm font-medium text-ink">{title}</h1>
          <p className="shrink-0 text-sm text-muted">This session</p>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-2xl px-4 md:px-6">
          {messages.length === 0 ? (
            <WelcomeScreen onPrompt={handlePrompt} />
          ) : (
            <MessageList messages={messages} sending={sending} />
          )}
          {sendError ? (
            <p className="mb-4 rounded-xl border border-line bg-panel px-4 py-3 text-sm text-ink" role="alert">
              {sendError}
            </p>
          ) : null}
        </div>
      </div>

      <div className="border-t border-line px-4 py-4 md:px-6">
        <div className="mx-auto w-full max-w-2xl">
          <MessageInput
            draft={draft}
            inputRef={inputRef}
            onDraftChange={onDraftChange}
            onSend={onSend}
            disabled={sending}
          />
        </div>
      </div>
    </section>
  );
}
