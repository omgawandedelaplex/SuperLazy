import ChatWindow from "../chat/ChatWindow";
import { useEffect, useState } from "react";
import api from "../../api/api";
import { useAuth } from "../../AuthContext/authContext";

function ChatPage() {
  const { user } = useAuth();
  const [organizations, setOrganizations] = useState([]);
  const [organizationId, setOrganizationId] = useState("");

  useEffect(() => {
    let active = true;

    api
      .get("/organizations/")
      .then((response) => {
        if (active) {
          setOrganizations(response.data.organizations || []);
        }
      })
      .catch(() => {
        if (active) {
          setOrganizations([]);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="mx-auto mb-4 max-w-3xl">
        <label
          htmlFor="chat-workspace"
          className="mb-1.5 block text-sm font-medium text-gray-700"
        >
          Workspace
        </label>
        <select
          id="chat-workspace"
          value={organizationId}
          onChange={(event) => setOrganizationId(event.target.value)}
          className="min-h-11 w-full rounded-xl border border-gray-300 bg-white px-4 text-gray-900"
        >
          <option value="">Personal</option>
          {organizations.map((organization) => (
            <option key={organization.id} value={organization.id}>
              {organization.name} ({organization.role})
            </option>
          ))}
        </select>
      </div>
      <ChatWindow
        key={`${user?._id || user?.id || "guest"}:${organizationId || "personal"}`}
        userId={user?._id || user?.id}
        organizationId={organizationId || null}
      />
    </div>
  );
}

export default ChatPage;
