import {
  MAX_CONTEXT_CHARACTERS,
  MAX_CONTEXT_SENT_MESSAGES,
  type ConversationContextMessage,
} from "../contracts.ts";

export function assembleContext(
  context: readonly ConversationContextMessage[],
  message: string,
): ConversationContextMessage[] {
  const selected: ConversationContextMessage[] = [];
  let characters = message.length;

  for (let index = context.length - 1; index >= 0; index -= 1) {
    const item = context[index];
    if (
      selected.length === MAX_CONTEXT_SENT_MESSAGES ||
      characters + item.content.length > MAX_CONTEXT_CHARACTERS
    ) {
      break;
    }
    selected.push(item);
    characters += item.content.length;
  }

  selected.reverse();
  selected.push({ role: "user", content: message });
  return selected;
}
