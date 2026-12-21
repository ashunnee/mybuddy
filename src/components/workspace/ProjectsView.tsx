import { useState } from "react";
import type { ProjectRecord } from "../../types.ts";
import { Button } from "../ui/Button.tsx";
import { PageFrame, PageHeader } from "./PageFrame.tsx";

type ProjectsViewProps = {
  projects: readonly ProjectRecord[];
  onAdd: (name: string, summary: string) => Promise<void>;
  onUpdate: (
    project: ProjectRecord,
    update: Pick<ProjectRecord, "name" | "summary" | "status">,
  ) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
};

function ProjectEntry({
  project,
  onUpdate,
  onDelete,
}: {
  project: ProjectRecord;
  onUpdate: ProjectsViewProps["onUpdate"];
  onDelete: (id: string) => Promise<void>;
}) {
  const [name, setName] = useState(project.name);
  const [summary, setSummary] = useState(project.summary);
  const [status, setStatus] = useState(project.status);

  function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void onUpdate(project, { name, summary, status });
  }

  return (
    <form onSubmit={save} className="rounded-2xl border border-line bg-paper p-4">
      <div className="grid gap-3">
        <label className="text-sm font-medium" htmlFor={`project-name-${project.id}`}>
          Project
        </label>
        <input
          id={`project-name-${project.id}`}
          value={name}
          maxLength={120}
          onChange={(event) => setName(event.target.value)}
          required
          className="rounded-lg border border-line bg-white p-2 text-sm"
        />
        <label className="text-sm font-medium" htmlFor={`project-summary-${project.id}`}>
          Objective and context
        </label>
        <textarea
          id={`project-summary-${project.id}`}
          value={summary}
          maxLength={500}
          rows={2}
          onChange={(event) => setSummary(event.target.value)}
          required
          className="rounded-lg border border-line bg-white p-3 text-sm"
        />
        <label className="text-sm font-medium" htmlFor={`project-status-${project.id}`}>
          Status
        </label>
        <select
          id={`project-status-${project.id}`}
          value={status}
          onChange={(event) => setStatus(event.target.value as ProjectRecord["status"])}
          className="rounded-lg border border-line bg-white p-2 text-sm"
        >
          <option value="active">Active</option>
          <option value="paused">Paused</option>
          <option value="completed">Completed</option>
        </select>
        <div className="flex flex-wrap gap-2">
          <Button type="submit">Save project</Button>
          <Button
            variant="secondary"
            onClick={() => {
              if (window.confirm("Delete this project from this browser?")) {
                void onDelete(project.id);
              }
            }}
          >
            Delete
          </Button>
        </div>
      </div>
    </form>
  );
}

export function ProjectsView({
  projects,
  onAdd,
  onUpdate,
  onDelete,
}: ProjectsViewProps) {
  const [name, setName] = useState("");
  const [summary, setSummary] = useState("");

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!name.trim() || !summary.trim()) return;
    void onAdd(name, summary);
    setName("");
    setSummary("");
  }

  return (
    <PageFrame>
      <PageHeader
        title="Projects"
        summary="Keep active work and constraints available to Mybuddy as project context."
      />
      <form onSubmit={submit} className="mt-8 rounded-2xl border border-line bg-paper p-4">
        <h2 className="font-medium">Create a project</h2>
        <div className="mt-4 grid gap-3">
          <label htmlFor="new-project-name" className="text-sm font-medium">Name</label>
          <input
            id="new-project-name"
            value={name}
            maxLength={120}
            onChange={(event) => setName(event.target.value)}
            required
            className="rounded-lg border border-line bg-white p-2 text-sm"
          />
          <label htmlFor="new-project-summary" className="text-sm font-medium">Objective</label>
          <textarea
            id="new-project-summary"
            value={summary}
            maxLength={500}
            rows={2}
            onChange={(event) => setSummary(event.target.value)}
            required
            className="rounded-lg border border-line bg-white p-3 text-sm"
          />
          <Button type="submit">Add project</Button>
        </div>
      </form>
      <section className="mt-8 flex flex-col gap-3" aria-label="Saved projects">
        {projects.length === 0 ? (
          <p className="text-sm text-muted">No projects yet.</p>
        ) : projects.map((project) => (
          <ProjectEntry
            key={project.id}
            project={project}
            onUpdate={onUpdate}
            onDelete={onDelete}
          />
        ))}
      </section>
    </PageFrame>
  );
}
