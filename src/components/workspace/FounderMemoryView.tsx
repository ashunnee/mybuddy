import { useState } from "react";
import type { FounderMemory } from "../../types.ts";
import type { MemoryCategory } from "../../engine/contracts.ts";
import { Button } from "../ui/Button.tsx";
import { PageFrame, PageHeader } from "./PageFrame.tsx";

const categories: { id: MemoryCategory; label: string }[] = [
  { id: "background", label: "Background" },
  { id: "experience", label: "Experience" },
  { id: "skills", label: "Skills" },
  { id: "ambitions", label: "Ambitions" },
  { id: "interests", label: "Interests" },
  { id: "business", label: "Business" },
  { id: "strengths", label: "Strengths" },
  { id: "constraints", label: "Constraints" },
  { id: "preferences", label: "Preferences" },
  { id: "working_patterns", label: "Working patterns" },
  { id: "goals", label: "Goals" },
];

type FounderMemoryViewProps = {
  memories: readonly FounderMemory[];
  onAdd: (category: MemoryCategory, content: string) => Promise<void>;
  onConfirm: (id: string) => Promise<void>;
  onUpdate: (
    id: string,
    category: MemoryCategory,
    content: string,
  ) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
};

function categoryLabel(category: MemoryCategory): string {
  return categories.find((item) => item.id === category)?.label ?? category;
}

function MemoryEntry({
  memory,
  onConfirm,
  onUpdate,
  onDelete,
}: {
  memory: FounderMemory;
  onConfirm: (id: string) => Promise<void>;
  onUpdate: (id: string, category: MemoryCategory, content: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}) {
  const [editing, setEditing] = useState(false);
  const [category, setCategory] = useState<MemoryCategory>(memory.category);
  const [content, setContent] = useState(memory.content);

  async function save() {
    await onUpdate(memory.id, category, content);
    setEditing(false);
  }

  return (
    <article className="rounded-2xl border border-line bg-paper p-4">
      {editing ? (
        <div className="flex flex-col gap-3">
          <label className="text-sm font-medium" htmlFor={`memory-category-${memory.id}`}>
            Category
          </label>
          <select
            id={`memory-category-${memory.id}`}
            value={category}
            onChange={(event) => setCategory(event.target.value as MemoryCategory)}
            className="rounded-lg border border-line bg-white p-2 text-sm"
          >
            {categories.map((item) => (
              <option key={item.id} value={item.id}>{item.label}</option>
            ))}
          </select>
          <label className="text-sm font-medium" htmlFor={`memory-content-${memory.id}`}>
            Memory
          </label>
          <textarea
            id={`memory-content-${memory.id}`}
            value={content}
            onChange={(event) => setContent(event.target.value)}
            maxLength={500}
            rows={3}
            className="rounded-lg border border-line bg-white p-3 text-sm"
          />
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => void save()} disabled={!content.trim()}>
              Save correction
            </Button>
            <Button variant="secondary" onClick={() => setEditing(false)}>
              Cancel
            </Button>
          </div>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-medium uppercase tracking-wide text-accent">
              {categoryLabel(memory.category)}
            </span>
            <span className="text-xs text-muted">
              {memory.status === "suggested" ? "Needs your confirmation" : "Confirmed"}
            </span>
          </div>
          <p className="mt-2 text-sm leading-relaxed">{memory.content}</p>
          {memory.evidenceQuote ? (
            <p className="mt-2 border-l-2 border-line pl-3 text-xs italic text-muted">
              “{memory.evidenceQuote}”
            </p>
          ) : null}
          <div className="mt-4 flex flex-wrap gap-2">
            {memory.status === "suggested" ? (
              <Button onClick={() => void onConfirm(memory.id)}>
                Confirm memory
              </Button>
            ) : null}
            <Button variant="secondary" onClick={() => setEditing(true)}>
              Correct
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                if (window.confirm("Delete this memory from this browser?")) {
                  void onDelete(memory.id);
                }
              }}
            >
              Delete
            </Button>
          </div>
        </>
      )}
    </article>
  );
}

export function FounderMemoryView({
  memories,
  onAdd,
  onConfirm,
  onUpdate,
  onDelete,
}: FounderMemoryViewProps) {
  const [category, setCategory] = useState<MemoryCategory>("background");
  const [content, setContent] = useState("");

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!content.trim()) return;
    void onAdd(category, content);
    setContent("");
  }

  const suggested = memories.filter((memory) => memory.status === "suggested");
  const confirmed = memories.filter((memory) => memory.status === "confirmed");

  return (
    <PageFrame>
      <PageHeader
        title="Founder memory"
        summary="Only confirmed memories are included as context for Mybuddy. Suggestions remain untrusted until you confirm them. Data stays in this browser profile."
      />
      <form
        onSubmit={submit}
        className="mt-8 rounded-2xl border border-line bg-paper p-4"
      >
        <h2 className="font-medium">Add founder context</h2>
        <div className="mt-4 flex flex-col gap-3">
          <label htmlFor="new-memory-category" className="text-sm font-medium">
            Category
          </label>
          <select
            id="new-memory-category"
            value={category}
            onChange={(event) => setCategory(event.target.value as MemoryCategory)}
            className="rounded-lg border border-line bg-white p-2 text-sm"
          >
            {categories.map((item) => (
              <option key={item.id} value={item.id}>{item.label}</option>
            ))}
          </select>
          <label htmlFor="new-memory-content" className="text-sm font-medium">
            Memory
          </label>
          <textarea
            id="new-memory-content"
            value={content}
            onChange={(event) => setContent(event.target.value)}
            maxLength={500}
            rows={3}
            placeholder="For example: I have two hours a week to work on this."
            className="rounded-lg border border-line bg-white p-3 text-sm"
          />
          <Button type="submit" disabled={!content.trim()}>
            Save confirmed memory
          </Button>
        </div>
      </form>

      <section className="mt-8" aria-labelledby="suggested-memories">
        <h2 id="suggested-memories" className="text-lg font-medium">
          Suggestions to review ({suggested.length})
        </h2>
        <div className="mt-3 flex flex-col gap-3">
          {suggested.length === 0 ? (
            <p className="text-sm text-muted">No unconfirmed suggestions.</p>
          ) : suggested.map((memory) => (
            <MemoryEntry
              key={memory.id}
              memory={memory}
              onConfirm={onConfirm}
              onUpdate={onUpdate}
              onDelete={onDelete}
            />
          ))}
        </div>
      </section>

      <section className="mt-8" aria-labelledby="confirmed-memories">
        <h2 id="confirmed-memories" className="text-lg font-medium">
          Confirmed context ({confirmed.length})
        </h2>
        <div className="mt-3 flex flex-col gap-3">
          {confirmed.length === 0 ? (
            <p className="text-sm text-muted">
              Add context here or confirm a suggestion to help Mybuddy avoid asking again.
            </p>
          ) : confirmed.map((memory) => (
            <MemoryEntry
              key={memory.id}
              memory={memory}
              onConfirm={onConfirm}
              onUpdate={onUpdate}
              onDelete={onDelete}
            />
          ))}
        </div>
      </section>
    </PageFrame>
  );
}
