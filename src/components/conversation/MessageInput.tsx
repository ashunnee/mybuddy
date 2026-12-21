import type { FormEvent, KeyboardEvent, RefObject } from "react";
import { Button } from "../ui/Button.tsx";
import { Icon } from "../ui/Icon.tsx";

type MessageInputProps = {
  draft: string;
  inputRef: RefObject<HTMLTextAreaElement | null>;
  onDraftChange: (value: string) => void;
  onSend: (content: string) => void;
  disabled?: boolean;
};

export function MessageInput({
  draft,
  inputRef,
  onDraftChange,
  onSend,
  disabled = false,
}: MessageInputProps) {
  const canSend = draft.trim().length > 0 && !disabled;

  function submit() {
    if (canSend) onSend(draft);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    submit();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      submit();
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <div className="flex items-end gap-2 rounded-2xl border border-line bg-paper p-2 focus-within:border-accent">
        <label htmlFor="composer" className="sr-only">
          Message
        </label>
        <textarea
          id="composer"
          ref={inputRef}
          rows={2}
          maxLength={4000}
          value={draft}
          disabled={disabled}
          onChange={(event) => onDraftChange(event.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Describe the idea or decision you want to test."
          className="max-h-40 min-h-12 flex-1 resize-none bg-transparent px-2 py-2 text-sm leading-relaxed text-ink outline-none placeholder:text-muted disabled:opacity-60"
        />
        <Button
          type="submit"
          aria-label="Send message"
          disabled={!canSend}
          className="h-10 w-10 shrink-0 p-0"
        >
          <Icon name="send" />
        </Button>
      </div>
      <p className="mt-2 text-sm text-muted">
        {disabled
          ? "Mybuddy is preparing a response…"
          : "Enter to send. Shift+Enter for a new line. Messages stay in this session."}
      </p>
    </form>
  );
}
