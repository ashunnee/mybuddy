import { Icon } from "../ui/Icon.tsx";

type MobileHeaderProps = {
  title: string;
  navOpen: boolean;
  onOpenNav: () => void;
};

export function MobileHeader({ title, navOpen, onOpenNav }: MobileHeaderProps) {
  return (
    <header className="flex items-center gap-2 border-b border-line bg-panel px-3 py-2.5 md:hidden">
      <button
        type="button"
        onClick={onOpenNav}
        aria-label="Open navigation"
        aria-expanded={navOpen}
        className="grid h-10 w-10 place-items-center rounded-lg text-ink hover:bg-paper focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        <Icon name="menu" />
      </button>
      <p className="min-w-0 truncate text-sm font-medium">{title}</p>
    </header>
  );
}
