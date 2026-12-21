import type { TaskRecord } from "../../types.ts";
import { Button } from "../ui/Button.tsx";
import { PageFrame, PageHeader } from "./PageFrame.tsx";

type TasksViewProps = {
  tasks: readonly TaskRecord[];
  onUpdateStatus: (
    id: string,
    status: "in_progress" | "completed",
  ) => Promise<void>;
  onUpdateDueAt: (id: string, dueAt: string) => Promise<void>;
};

const statusLabel: Record<TaskRecord["status"], string> = {
  ready: "Ready",
  in_progress: "In progress",
  blocked: "Blocked by prerequisite",
  completed: "Completed",
};

export function TasksView({
  tasks,
  onUpdateStatus,
  onUpdateDueAt,
}: TasksViewProps) {
  const ordered = [...tasks].sort((a, b) => a.createdAt - b.createdAt);

  return (
    <PageFrame>
      <PageHeader
        title="Tasks"
        summary="Only add actions after approving them in a conversation. Prerequisites are tracked in order; deadlines and progress stay in your local workspace."
      />
      <section className="mt-8 flex flex-col gap-3" aria-label="Action plan">
        {ordered.length === 0 ? (
          <p className="text-sm text-muted">
            No approved actions yet. Ask Mybuddy to make a plan, then approve its next steps.
          </p>
        ) : ordered.map((task) => (
          <article key={task.id} className="rounded-2xl border border-line bg-paper p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-sm font-medium">{task.title}</p>
                <p className="mt-1 text-xs text-muted">
                  Owner: you · {statusLabel[task.status]}
                  {task.dependencyIds.length > 0
                    ? ` · ${task.dependencyIds.length} prerequisite(s)`
                    : ""}
                </p>
              </div>
              {task.status === "ready" ? (
                <Button onClick={() => void onUpdateStatus(task.id, "in_progress")}>
                  Start
                </Button>
              ) : task.status === "in_progress" ? (
                <Button onClick={() => void onUpdateStatus(task.id, "completed")}>
                  Mark complete
                </Button>
              ) : null}
            </div>
            <label
              htmlFor={`task-deadline-${task.id}`}
              className="mt-4 block text-xs font-medium text-muted"
            >
              Deadline
            </label>
            <input
              id={`task-deadline-${task.id}`}
              type="date"
              value={task.dueAt ?? ""}
              onChange={(event) => void onUpdateDueAt(task.id, event.target.value)}
              className="mt-1 rounded-lg border border-line bg-white p-2 text-sm"
            />
          </article>
        ))}
      </section>
    </PageFrame>
  );
}
