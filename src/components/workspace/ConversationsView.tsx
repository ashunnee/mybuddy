import type { Conversation } from "../../types.ts";
import { formatTimestamp } from "../../lib/format.ts";
import { sectionCopy } from "../../lib/navigation.ts";
import { Button } from "../ui/Button.tsx";
import { PageFrame, PageHeader } from "./PageFrame.tsx";

type ConversationsViewProps = {
  conversations: readonly Conversation[];
  activeId: string;
  onOpen: (id: string) => void;
  onDelete: (id: string) => void;
  onNewConversation: () => void;
};

export function ConversationsView({
  conversations,
  activeId,
  onOpen,
  onDelete,
  onNewConversation,
}: ConversationsViewProps) {
  const copy = sectionCopy.conversations;

  return (
    <PageFrame>
      <PageHeader title={copy.title} summary={copy.summary} />
      {conversations.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed border-line bg-paper px-5 py-8">
          <p className="text-sm leading-relaxed text-muted">No conversations yet.</p>
          <Button className="mt-4" onClick={onNewConversation}>
            New conversation
          </Button>
        </div>
      ) : (
        <ul className="mt-8 flex flex-col gap-2">
          {conversations.map((conversation) => {
            const count = conversation.messages.length;
            return (
              <li key={conversation.id} className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onOpen(conversation.id)}
                  aria-current={conversation.id === activeId ? "true" : undefined}
                  className="flex min-w-0 flex-1 items-center justify-between gap-4 rounded-2xl border border-line bg-paper px-4 py-3 text-left hover:border-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent aria-[current=true]:border-accent aria-[current=true]:bg-accent-soft"
                >
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium text-ink">
                      {conversation.title}
                    </span>
                    <span className="mt-1 block text-sm text-muted">
                      {count} {count === 1 ? "message" : "messages"}
                    </span>
                  </span>
                  <time
                    dateTime={new Date(conversation.updatedAt).toISOString()}
                    className="shrink-0 text-sm text-muted"
                  >
                    {formatTimestamp(conversation.updatedAt)}
                  </time>
                </button>
                <Button
                  variant="secondary"
                  aria-label={`Delete ${conversation.title}`}
                  onClick={() => {
                    if (window.confirm("Delete this conversation from this browser?")) {
                      onDelete(conversation.id);
                    }
                  }}
                >
                  Delete
                </Button>
              </li>
            );
          })}
        </ul>
      )}
    </PageFrame>
  );
}
