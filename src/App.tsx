import { AppShell } from "./components/layout/AppShell.tsx";
import { ConversationWorkspace } from "./components/conversation/ConversationWorkspace.tsx";
import { ConversationsView } from "./components/workspace/ConversationsView.tsx";
import { SectionPlaceholder } from "./components/workspace/SectionPlaceholder.tsx";
import { AuthScreen } from "./components/auth/AuthScreen.tsx";
import { useAuth } from "./hooks/useAuth.ts";
import { useWorkspace } from "./hooks/useWorkspace.ts";
import { sectionCopy, workspaceTitle } from "./lib/navigation.ts";

export default function App() {
  const auth = useAuth();
  const workspace = useWorkspace();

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
        draft={workspace.draft}
        sending={workspace.sending}
        sendError={workspace.sendError}
        onDraftChange={workspace.setDraft}
        onSend={workspace.sendMessage}
        onPrompt={workspace.applyPrompt}
      />
    );
  } else if (workspace.section === "conversations") {
    content = (
      <ConversationsView
        conversations={workspace.conversations}
        activeId={workspace.current.id}
        onOpen={workspace.openConversation}
        onNewConversation={workspace.startNewConversation}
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
      {content}
    </AppShell>
  );
}
