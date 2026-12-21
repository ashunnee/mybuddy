import type { SectionId } from "../../types.ts";
import {
  isWorkspaceSection,
  navGroups,
  type NavId,
} from "../../lib/navigation.ts";
import { Button } from "../ui/Button.tsx";
import { Icon } from "../ui/Icon.tsx";

type SidebarProps = {
  section: SectionId;
  bordered?: boolean;
  onNewConversation: () => void;
  onSelectSection: (section: Exclude<SectionId, "conversation">) => void;
  onClose?: () => void;
};

export function Sidebar({
  section,
  bordered = false,
  onNewConversation,
  onSelectSection,
  onClose,
}: SidebarProps) {
  function select(id: NavId) {
    if (id === "new") {
      onNewConversation();
      return;
    }
    if (isWorkspaceSection(id)) onSelectSection(id);
  }

  return (
    <aside
      className={`flex h-full w-full flex-col bg-paper ${bordered ? "border-r border-line" : ""}`}
    >
      <div className="flex items-center justify-between gap-3 px-4 py-4">
        <div className="flex min-w-0 items-center gap-3">
          <svg viewBox="0 0 32 32" className="h-9 w-9 shrink-0" aria-hidden="true">
            <rect width="32" height="32" rx="8" fill="#17211c" />
            <rect x="7" y="7" width="12" height="12" rx="3" fill="#f3f0e8" />
            <rect x="13" y="13" width="12" height="12" rx="3" fill="#1b6b45" />
          </svg>
          <span className="min-w-0">
            <span className="block truncate text-sm font-semibold tracking-tight">
              Mybuddy
            </span>
            <span className="block truncate text-xs text-muted">AI co-founder</span>
          </span>
        </div>
        {onClose ? (
          <button
            type="button"
            onClick={onClose}
            autoFocus
            aria-label="Close navigation"
            className="grid h-9 w-9 place-items-center rounded-lg text-ink hover:bg-panel focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            <Icon name="close" />
          </button>
        ) : null}
      </div>

      <nav className="flex min-h-0 flex-1 flex-col px-3 pb-4" aria-label="Primary">
        {navGroups.map((group, index) => (
          <div
            key={group.label ?? "primary"}
            className={index === 1 ? "mt-5 min-h-0 flex-1 overflow-y-auto" : index === 2 ? "pt-4" : ""}
          >
            {group.label ? (
              <p className="px-3 pb-2 text-xs font-medium tracking-wide text-muted">
                {group.label}
              </p>
            ) : null}
            <ul className="flex flex-col gap-1">
              {group.items.map((item) =>
                item.id === "new" ? (
                  <li key={item.id}>
                    <Button className="w-full justify-start" onClick={() => select(item.id)}>
                      <Icon name={item.icon} />
                      {item.label}
                    </Button>
                  </li>
                ) : (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => select(item.id)}
                      aria-current={section === item.id ? "page" : undefined}
                      className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm text-ink hover:bg-panel focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent aria-[current=page]:bg-accent-soft aria-[current=page]:font-medium aria-[current=page]:text-accent"
                    >
                      <Icon name={item.icon} />
                      {item.label}
                    </button>
                  </li>
                ),
              )}
            </ul>
          </div>
        ))}
      </nav>
    </aside>
  );
}
