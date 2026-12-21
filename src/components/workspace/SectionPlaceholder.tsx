import { PageFrame, PageHeader } from "./PageFrame.tsx";

type SectionPlaceholderProps = {
  title: string;
  summary: string;
};

export function SectionPlaceholder({ title, summary }: SectionPlaceholderProps) {
  return (
    <PageFrame>
      <PageHeader title={title} summary={summary} />
      <div className="mt-8 rounded-2xl border border-dashed border-line bg-paper px-5 py-6 text-sm leading-relaxed text-muted">
        This section is part of the shell only. Nothing is stored or fetched yet.
      </div>
    </PageFrame>
  );
}
