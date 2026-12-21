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
    summary:
      "Sessions from this tab stay here until you refresh or close it. Nothing is saved to an account.",
  },
  business: {
    title: "My Business",
    summary:
      "The company profile, offer, customers, and the assumptions you are willing to test will live here.",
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
    summary:
      "Concrete next actions will be tracked here once a plan is ready to execute.",
  },
  settings: {
    title: "Settings",
    summary:
      "Preferences for how Mybuddy challenges you, researches, and stays focused will be configured here.",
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
