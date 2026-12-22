
import ChatWindow from "../components/ChatWindow";
import { useAuth } from "../../../context/useAuth";
import { useWorkspace } from "../../../context/useWorkspace";

function ChatPage() {
  const { user } = useAuth();
  const {
    activeWorkspaceId,
    loading: workspaceLoading,
  } = useWorkspace();

  if (workspaceLoading) {
    return (
      <div className="min-h-screen bg-gray-50 p-6">
        <div className="mx-auto max-w-3xl animate-pulse">
          <div className="h-10 rounded-xl bg-gray-200" />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <ChatWindow
        key={`${user?._id || user?.id || "guest"}:${activeWorkspaceId || "personal"}`}
        userId={user?._id || user?.id}
        organizationId={activeWorkspaceId || null}
      />
    </div>
  );
}

export default ChatPage;
