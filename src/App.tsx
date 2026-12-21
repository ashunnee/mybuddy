
import { AppShell } from "./components/layout/AppShell.tsx";
import { ConversationWorkspace } from "./components/conversation/ConversationWorkspace.tsx";
import { ConversationsView } from "./components/workspace/ConversationsView.tsx";
import { SectionPlaceholder } from "./components/workspace/SectionPlaceholder.tsx";
import { FounderMemoryView } from "./components/workspace/FounderMemoryView.tsx";
import { ProjectsView } from "./components/workspace/ProjectsView.tsx";
import { TasksView } from "./components/workspace/TasksView.tsx";
import { DecisionsView } from "./components/workspace/DecisionsView.tsx";
import { AuthScreen } from "./components/auth/AuthScreen.tsx";
import { useAuth } from "./hooks/useAuth.ts";
import { useWorkspace } from "./hooks/useWorkspace.ts";
import { sectionCopy, workspaceTitle } from "./lib/navigation.ts";

export default function App() {
  const auth = useAuth();
  const workspace = useWorkspace(auth.user?.uid ?? null);

  if (auth.loading) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-paper text-muted">
        Loading Mybuddy...
      </div>
    );
  }

  if (!auth.user) {
    return (
      <AuthScreen
        onLogin={auth.login}
        onRegister={auth.register}
      />
    );
  }

  if (workspace.loading || !workspace.current) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-paper text-muted">
        Loading your workspace...
      </div>
    );
  }

  const title = workspaceTitle(
    workspace.section,
    workspace.current.title,
    workspace.current.messages.length > 0,
  );

  let content;

  if (workspace.section === "conversation") {
    content = (
      <ConversationWorkspace
        title={title}
        messages={workspace.current.messages}
        approvedMessageIds={new Set(
          workspace.tasks.flatMap((task) =>
            task.sourceMessageId ? [task.sourceMessageId] : [],
          ),
        )}
        draft={workspace.draft}
        isSending={workspace.isSending}
        onDraftChange={workspace.setDraft}
        onSend={workspace.sendMessage}
        onPrompt={workspace.applyPrompt}
        onApproveActions={(response, messageId) =>
          void workspace.approveActionPlan(
            response,
            workspace.current!.id,
            messageId,
          )
        }
        onRecordDecision={(decision, messageId, approvedActions) =>
          void workspace.recordDecision(
            decision,
            workspace.current!.id,
            messageId,
            approvedActions,
          )
        }
      />
    );
  } else if (workspace.section === "conversations") {
    content = (
      <ConversationsView
        conversations={workspace.conversations}
        activeId={workspace.current.id}
        onOpen={workspace.openConversation}
        onDelete={(id) => void workspace.removeConversation(id)}
        onNewConversation={workspace.startNewConversation}
      />
    );
  } else if (workspace.section === "business") {
    content = (
      <FounderMemoryView
        memories={workspace.memories}
        onAdd={workspace.addMemory}
        onConfirm={workspace.confirmMemory}
        onUpdate={workspace.updateMemory}
        onDelete={workspace.removeMemory}
      />
    );
  } else if (workspace.section === "projects") {
    content = (
      <ProjectsView
        projects={workspace.projects}
        onAdd={workspace.addProject}
        onUpdate={workspace.updateProject}
        onDelete={workspace.removeProject}
      />
    );
  } else if (workspace.section === "tasks") {
    content = (
      <TasksView
        tasks={workspace.tasks}
        onUpdateStatus={workspace.updateTaskStatus}
        onUpdateDueAt={workspace.updateTaskDueAt}
      />
    );
  } else if (workspace.section === "decisions") {
    content = (
      <DecisionsView
        decisions={workspace.decisions}
        tasks={workspace.tasks}
        onUpdate={workspace.updateDecision}
        onDelete={workspace.removeDecision}
      />
    );
  } else {
    const copy = sectionCopy[workspace.section];
    content = <SectionPlaceholder title={copy.title} summary={copy.summary} />;
  }

  return (
    <AppShell
      title={title}
      section={workspace.section}
      navOpen={workspace.navOpen}
      onOpenNav={workspace.openNav}
      onCloseNav={workspace.closeNav}
      onNewConversation={workspace.startNewConversation}
      onSelectSection={workspace.openSection}
    >
      {workspace.error ? (
        <p role="alert" className="border-b border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {workspace.error}
        </p>
      ) : null}
      {content}
    </AppShell>
  );
}
