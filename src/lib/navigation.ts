import type { IconName, SectionId } from "../types.ts";

export type NavId = "new" | Exclude<SectionId, "conversation">;

export type NavItem = {
  id: NavId;
  label: string;
  icon: IconName;
};

export const navGroups: readonly {
  label?: string;
  items: readonly NavItem[];
}[] = [
  {
    items: [{ id: "new", label: "New conversation", icon: "plus" }],
  },
  {
    label: "Workspace",
    items: [
      { id: "conversations", label: "Conversations", icon: "messages" },
      { id: "business", label: "My Business", icon: "briefcase" },
      { id: "research", label: "Research", icon: "search" },
      { id: "projects", label: "Projects", icon: "folder" },
      { id: "tasks", label: "Tasks", icon: "check" },
      { id: "decisions", label: "Decisions", icon: "briefcase" },
    ],
  },
  {
    label: "Account",
    items: [{ id: "settings", label: "Settings", icon: "settings" }],
  },
];

export const sectionCopy = {
  conversations: {
    title: "Conversations",
    summary: "Your conversation history is saved locally in this signed-in account's browser workspace.",
  },
  business: {
    title: "My Business",
    summary: "Review confirmed founder context and approve or correct memory suggestions from conversations.",
  },
  research: {
    title: "Research",
    summary:
      "Sources, market notes, and open questions will be collected here once research is connected.",
  },
  projects: {
    title: "Projects",
    summary:
      "Larger pieces of work will sit here, separate from the day-to-day task list.",
  },
  tasks: {
    title: "Tasks",
    summary: "Approve recommendations as tasks, track progress, and complete prerequisites in order.",
  },
  decisions: {
    title: "Decisions",
    summary: "Record the chosen option and rationale, then compare expected outcomes with what happened.",
  },
  settings: {
    title: "Settings",
    summary: "Preferences and privacy controls for this local workspace.",
  },
} as const satisfies Record<
  Exclude<SectionId, "conversation">,
  { title: string; summary: string }
>;

export function isWorkspaceSection(
  id: NavId,
): id is Exclude<SectionId, "conversation"> {
  return id !== "new";
}

export function workspaceTitle(
  section: SectionId,
  conversationTitle: string,
  hasMessages: boolean,
): string {
  if (section === "conversation") {
    return hasMessages ? conversationTitle : "New conversation";
  }

  return sectionCopy[section].title;
}
