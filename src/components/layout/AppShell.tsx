import { useEffect, type ReactNode } from "react";
import type { SectionId } from "../../types.ts";
import { MobileHeader } from "./MobileHeader.tsx";
import { Sidebar } from "./Sidebar.tsx";

type AppShellProps = {
  title: string;
  section: SectionId;
  navOpen: boolean;
  onOpenNav: () => void;
  onCloseNav: () => void;
  onNewConversation: () => void;
  onSelectSection: (section: Exclude<SectionId, "conversation">) => void;
  children: ReactNode;
};

export function AppShell({
  title,
  section,
  navOpen,
  onOpenNav,
  onCloseNav,
  onNewConversation,
  onSelectSection,
  children,
}: AppShellProps) {
  useEffect(() => {
    if (!navOpen) return;

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onCloseNav();
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [navOpen, onCloseNav]);

  return (
    <div className="flex h-dvh overflow-hidden bg-paper text-ink">
      <div className="hidden h-full w-64 shrink-0 md:block">
        <Sidebar
          section={section}
          bordered
          onNewConversation={onNewConversation}
          onSelectSection={onSelectSection}
        />
      </div>

      {navOpen ? (
        <div className="fixed inset-0 z-40 md:hidden">
          <button
            type="button"
            className="absolute inset-0 bg-ink/40"
            aria-label="Close navigation"
            onClick={onCloseNav}
          />
          <div
            className="relative h-full w-[min(18rem,88vw)] shadow-xl"
            role="dialog"
            aria-modal="true"
            aria-label="Navigation"
          >
            <Sidebar
              section={section}
              onNewConversation={onNewConversation}
              onSelectSection={onSelectSection}
              onClose={onCloseNav}
            />
          </div>
        </div>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col bg-panel">
        <MobileHeader title={title} navOpen={navOpen} onOpenNav={onOpenNav} />
        <main className="flex min-h-0 flex-1 flex-col">{children}</main>
      </div>
    </div>
  );
}
