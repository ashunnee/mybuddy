import { useEffect, useRef, useState } from "react";
import type { ChatMessage, DecisionDraft } from "../../types.ts";
import type { MybuddyResponse } from "../../engine/contracts.ts";
import { MessageInput } from "./MessageInput.tsx";
import { MessageList } from "./MessageList.tsx";
import { WelcomeScreen } from "./WelcomeScreen.tsx";

type ConversationWorkspaceProps = {
  title: string;
  messages: readonly ChatMessage[];
  approvedMessageIds: ReadonlySet<string>;
  draft: string;
  isSending: boolean;
  onDraftChange: (value: string) => void;
  onSend: (content: string) => void;
  onPrompt: (prompt: string) => void;
  onApproveActions: (response: MybuddyResponse, messageId: string) => void;
  onRecordDecision: (
    decision: DecisionDraft,
    messageId: string,
    approvedActions: readonly string[],
  ) => void;
};

export function ConversationWorkspace({
  title,
  messages,
  approvedMessageIds,
  draft,
  isSending,
  onDraftChange,
  onSend,
  onPrompt,
  onApproveActions,
  onRecordDecision,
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
            <MessageList
              messages={messages}
              approvedMessageIds={approvedMessageIds}
              onApproveActions={onApproveActions}
              onRecordDecision={onRecordDecision}
            />
          )}
        </div>
      </div>

      <div className="border-t border-line px-4 py-4 md:px-6">
        <div className="mx-auto w-full max-w-2xl">
          <MessageInput
            draft={draft}
            inputRef={inputRef}
            disabled={isSending}
            onDraftChange={onDraftChange}
            onSend={onSend}
          />
        </div>
      </div>
    </section>
  );
}
