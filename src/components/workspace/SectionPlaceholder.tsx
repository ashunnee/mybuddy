import { PageFrame, PageHeader } from "./PageFrame.tsx";

type SectionPlaceholderProps = {
  title: string;
  summary: string;
};

export function SectionPlaceholder({ title, summary }: SectionPlaceholderProps) {
  const detail = title === "Research"
    ? "No external research sources are connected. Mybuddy can analyse information and sources you provide in a conversation, but it does not browse or verify current market data."
    : "Workspace information is stored locally in this browser profile. No remote sync or external integrations are configured.";

  return (
    <PageFrame>
      <PageHeader title={title} summary={summary} />
      <div className="mt-8 rounded-2xl border border-dashed border-line bg-paper px-5 py-6 text-sm leading-relaxed text-muted">
        {detail}
      </div>
    </PageFrame>
  );
}
