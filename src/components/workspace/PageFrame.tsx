import type { ReactNode } from "react";

export function PageFrame({ children }: { children: ReactNode }) {
  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto flex w-full max-w-2xl flex-col px-5 py-10 md:px-8 md:py-14">
        {children}
      </div>
    </div>
  );
}

export function PageHeader({ title, summary }: { title: string; summary: string }) {
  return (
    <header>
      <h1 className="font-serif text-4xl font-medium tracking-tight text-ink">{title}</h1>
      <p className="mt-3 max-w-xl text-base leading-relaxed text-muted">{summary}</p>
    </header>
  );
}
