import { useEffect, useState } from "react";
import "remixicon/fonts/remixicon.css";
import Button from "../common/Button";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/useAuth";
import { useWorkspace } from "../../context/useWorkspace";
import api from "../../api/api";

const FOCUS_RING =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0f6b5e]";

const NAV_LINKS = [
  { label: "Home", path: "/dashboard" },
  { label: "Library", path: "/library" },
  { label: "Collections", path: "/collections" },
  { label: "Tags", path: "/tags" },
  { label: "Ask Brain", path: "/chat" },
];

function Navbar() {
  const { setUser, user, loading: authLoading } = useAuth();

  const {
    workspaces,
    activeWorkspaceId,
    setActiveWorkspaceId,
    createWorkspace,
    loading: workspaceLoading,
  } = useWorkspace();

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [workspaceName, setWorkspaceName] = useState("");
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState("");

  // Member management state
  const [showMembersModal, setShowMembersModal] = useState(false);
  const [members, setMembers] = useState([]);
  const [membersLoading, setMembersLoading] = useState(false);
  const [memberEmail, setMemberEmail] = useState("");
  const [addingMember, setAddingMember] = useState(false);
  const [memberError, setMemberError] = useState("");
  const [memberSuccess, setMemberSuccess] = useState("");
  const [removingMemberId, setRemovingMemberId] = useState(null);
  const navigate = useNavigate();
  const { pathname } = useLocation();

  const activeWorkspace = workspaces.find(
    (workspace) => workspace.id === activeWorkspaceId,
  );

  const canManageMembers =
    activeWorkspace && ["owner", "admin"].includes(activeWorkspace.role);

  const handleLogout = async () => {
    try {
      await api.post("/logout");
    } finally {
      setUser(null);
      navigate("/login", { replace: true });
    }
  };

  function openCreateModal() {
    setWorkspaceName("");
    setCreateError("");
    setShowCreateModal(true);
  }

  function closeCreateModal() {
    if (creating) return;

    setShowCreateModal(false);
    setWorkspaceName("");
    setCreateError("");
  }

  async function handleCreateWorkspace(event) {
    event.preventDefault();

    const name = workspaceName.trim();

    if (!name) {
      setCreateError("Please enter a workspace name.");
      return;
    }

    setCreating(true);
    setCreateError("");

    try {
      await createWorkspace(name);

      setShowCreateModal(false);
      setWorkspaceName("");
    } catch (requestError) {
      const detail = requestError.response?.data?.detail;

      setCreateError(
        (typeof detail === "string" ? detail : detail?.message) ||
          requestError.message ||
          "Could not create workspace. Please try again.",
      );
    } finally {
      setCreating(false);
    }
  }

  // Fetch members whenever the member modal opens or workspace changes.
  useEffect(() => {
    if (!showMembersModal || !activeWorkspaceId) return;

    let active = true;

    async function loadMembers() {
      setMembersLoading(true);
      setMemberError("");
      setMemberSuccess("");

      try {
        const response = await api.get(
          `/organizations/${activeWorkspaceId}/members`,
        );

        if (active) {
          setMembers(response.data.members || []);
        }
      } catch (error) {
        if (active) {
          const detail = error.response?.data?.detail;

          setMemberError(
            (typeof detail === "string" ? detail : detail?.message) ||
              "Could not load workspace members.",
          );
        }
      } finally {
        if (active) {
          setMembersLoading(false);
        }
      }
    }

    loadMembers();

    return () => {
      active = false;
    };
  }, [showMembersModal, activeWorkspaceId]);

  function openMembersModal() {
    if (!canManageMembers) return;

    setMemberEmail("");
    setMembers([]);
    setMemberError("");
    setMemberSuccess("");
    setShowMembersModal(true);
  }

  function closeMembersModal() {
    if (addingMember) return;

    setShowMembersModal(false);
    setMemberEmail("");
    setMemberError("");
    setMemberSuccess("");
  }

  async function handleAddMember(event) {
    event.preventDefault();

    const email = memberEmail.trim();

    if (!email) {
      setMemberError("Please enter an email address.");
      return;
    }

    if (!activeWorkspaceId) {
      setMemberError("Please select a workspace first.");
      return;
    }

    setAddingMember(true);
    setMemberError("");
    setMemberSuccess("");

    try {
      await api.post(`/organizations/${activeWorkspaceId}/members`, { email });

      setMemberEmail("");
      setMemberSuccess("Member added successfully.");

      // Refresh the members list.
      const response = await api.get(
        `/organizations/${activeWorkspaceId}/members`,
      );

      setMembers(response.data.members || []);
    } catch (error) {
      const detail = error.response?.data?.detail;

      setMemberError(
        (typeof detail === "string" ? detail : detail?.message) ||
          "Could not add member. Please try again.",
      );
    } finally {
      setAddingMember(false);
    }
  }

  async function handleRemoveMember(member) {
    const userId = member.user_id || member.id;

    if (!userId || !activeWorkspaceId) {
      setMemberError("Unable to identify this member.");
      return;
    }

    const confirmed = window.confirm(
      `Are you sure you want to remove ${member.full_name || member.email} from this workspace?`,
    );

    if (!confirmed) return;

    setRemovingMemberId(userId);
    setMemberError("");
    setMemberSuccess("");

    try {
      await api.delete(`/organizations/${activeWorkspaceId}/members/${userId}`);

      // Immediately update the displayed list.
      setMembers((currentMembers) =>
        currentMembers.filter(
          (currentMember) =>
            (currentMember.user_id || currentMember.id) !== userId,
        ),
      );

      setMemberSuccess("Member removed successfully.");

      // Refresh members from the backend.
      try {
        const response = await api.get(
          `/organizations/${activeWorkspaceId}/members`,
        );

        setMembers(response.data.members || []);
      } catch {
        setMemberError(
          "Member removed, but the member list could not be refreshed.",
        );
      }
    } catch (error) {
      const detail = error.response?.data?.detail;

      setMemberError(
        (typeof detail === "string" ? detail : detail?.message) ||
          "Could not remove member. Please try again.",
      );
    } finally {
      setRemovingMemberId(null);
    }
  }

  return (
    <>
      <header className="sticky top-0 z-50 border-b border-stone-200 bg-white/80 backdrop-blur">
        <nav className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
          {/* Logo */}
          <Link
            to="/dashboard"
            className={`flex items-center gap-2 rounded ${FOCUS_RING}`}
          >
            <i
              className="ri-brain-line text-2xl text-[#0f6b5e]"
              aria-hidden="true"
            ></i>

            <h3 className="text-xl font-extrabold tracking-tight text-stone-900">
              SecondBrain
            </h3>
          </Link>

          {authLoading ? null : user ? (
            <>
              {/* Navigation links */}
              <div className="hidden items-center gap-2 md:flex">
                {NAV_LINKS.map(({ label, path }) => {
                  const current = pathname === path;

                  return (
                    <Link
                      key={label}
                      to={path}
                      aria-current={current ? "page" : undefined}
                      className={`border-b-2 px-3 py-1.5 text-sm font-medium transition-colors ${FOCUS_RING} ${
                        current
                          ? "border-[#0f6b5e] text-[#0f6b5e]"
                          : "border-transparent text-stone-600 hover:text-stone-900"
                      }`}
                    >
                      {label}
                    </Link>
                  );
                })}
              </div>

              {/* Workspace selector and user actions */}
              <div className="flex items-center gap-3">
                {/* Workspace selector */}
                <select
                  aria-label="Select workspace"
                  value={activeWorkspaceId}
                  onChange={(event) => setActiveWorkspaceId(event.target.value)}
                  disabled={workspaceLoading}
                  className={`min-h-9 max-w-44 rounded-lg border border-stone-300 bg-white px-3 text-sm text-stone-700 focus:border-[#0f6b5e] focus:outline-none focus:ring-2 focus:ring-[#0f6b5e]/20 ${FOCUS_RING}`}
                >
                  <option value="">Personal</option>

                  {workspaces.map((workspace) => (
                    <option key={workspace.id} value={workspace.id}>
                      {workspace.name}
                    </option>
                  ))}
                </select>

                {/* Manage workspace members */}
                {canManageMembers && (
                  <button
                    type="button"
                    onClick={openMembersModal}
                    className={`flex min-h-9 items-center gap-1 rounded-lg border border-stone-300 px-3 text-sm font-medium text-stone-700 transition-colors hover:bg-stone-100 ${FOCUS_RING}`}
                  >
                    <i className="ri-team-line" aria-hidden="true"></i>
                    <span className="hidden sm:inline">Members</span>
                  </button>
                )}

                {/* Create workspace */}
                <button
                  type="button"
                  onClick={openCreateModal}
                  className={`flex min-h-9 items-center gap-1 rounded-lg bg-[#0f6b5e] px-3 text-sm font-medium text-white transition-colors hover:bg-[#0b554b] ${FOCUS_RING}`}
                >
                  <i className="ri-add-line" aria-hidden="true"></i>
                  <span className="hidden sm:inline">Create</span>
                </button>

                {/* User profile */}
                <div className="flex items-center gap-2 text-stone-700">
                  <i
                    className="ri-account-circle-line text-3xl text-stone-500"
                    aria-hidden="true"
                  ></i>

                  <p className="hidden text-sm font-medium sm:block">
                    {user.full_name}
                  </p>
                </div>

                {/* Logout */}
                <button
                  type="button"
                  onClick={handleLogout}
                  className={`cursor-pointer rounded-full border border-stone-300 px-4 py-1.5 text-sm font-medium text-stone-700 transition-colors hover:bg-stone-100 hover:text-stone-900 ${FOCUS_RING}`}
                >
                  Logout
                </button>
              </div>
            </>
          ) : (
            <div className="flex items-center gap-3">
              <Link to="/login">
                <Button title="Login" />
              </Link>

              <Link to="/signup">
                <Button title="Signup" />
              </Link>
            </div>
          )}
        </nav>
      </header>

      {/* Create workspace modal */}
      {showCreateModal && (
        <div
          className="fixed inset-0 z-100 flex items-center justify-center bg-black/40 px-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              closeCreateModal();
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="create-workspace-title"
            className="w-full max-w-md rounded-2xl border border-stone-200 bg-white p-6 shadow-xl"
          >
            <div className="mb-5 flex items-start justify-between">
              <div>
                <h2
                  id="create-workspace-title"
                  className="text-xl font-bold text-stone-900"
                >
                  Create workspace
                </h2>

                <p className="mt-1 text-sm text-stone-500">
                  Create a shared space for your content.
                </p>
              </div>

              <button
                type="button"
                onClick={closeCreateModal}
                disabled={creating}
                aria-label="Close modal"
                className="rounded-lg p-2 text-stone-500 hover:bg-stone-100"
              >
                <i className="ri-close-line text-xl" aria-hidden="true"></i>
              </button>
            </div>

            <form onSubmit={handleCreateWorkspace}>
              <label
                htmlFor="workspace-name"
                className="mb-2 block text-sm font-medium text-stone-700"
              >
                Workspace name
              </label>

              <input
                id="workspace-name"
                type="text"
                value={workspaceName}
                onChange={(event) => setWorkspaceName(event.target.value)}
                placeholder="e.g. Development Team"
                maxLength={100}
                autoFocus
                className="w-full rounded-lg border border-stone-300 px-3 py-2.5 text-sm outline-none transition focus:border-[#0f6b5e] focus:ring-2 focus:ring-[#0f6b5e]/20"
              />

              {createError && (
                <p className="mt-2 text-sm text-red-600" role="alert">
                  {createError}
                </p>
              )}

              <div className="mt-6 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={closeCreateModal}
                  disabled={creating}
                  className="rounded-lg border border-stone-300 px-4 py-2 text-sm font-medium text-stone-700 hover:bg-stone-50 disabled:opacity-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={creating || !workspaceName.trim()}
                  className="rounded-lg bg-[#0f6b5e] px-4 py-2 text-sm font-medium text-white hover:bg-[#0b554b] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {creating ? "Creating..." : "Create workspace"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Manage workspace members modal */}
      {showMembersModal && (
        <div
          className="fixed inset-0 z-100 flex items-center justify-center bg-black/40 px-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              closeMembersModal();
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="manage-members-title"
            className="w-full max-w-md rounded-2xl border border-stone-200 bg-white p-6 shadow-xl"
          >
            <div className="mb-5 flex items-start justify-between">
              <div>
                <h2
                  id="manage-members-title"
                  className="text-xl font-bold text-stone-900"
                >
                  Manage members
                </h2>

                <p className="mt-1 text-sm text-stone-500">
                  {activeWorkspace?.name}
                </p>
              </div>

              <button
                type="button"
                onClick={closeMembersModal}
                disabled={addingMember || removingMemberId !== null}
                aria-label="Close modal"
                className="rounded-lg p-2 text-stone-500 hover:bg-stone-100"
              >
                <i className="ri-close-line text-xl" aria-hidden="true"></i>
              </button>
            </div>

            {/* Add member form */}
            <form onSubmit={handleAddMember}>
              <label
                htmlFor="member-email"
                className="mb-2 block text-sm font-medium text-stone-700"
              >
                Add member by email
              </label>

              <div className="flex gap-2">
                <input
                  id="member-email"
                  type="email"
                  required
                  value={memberEmail}
                  onChange={(event) => setMemberEmail(event.target.value)}
                  placeholder="name@example.com"
                  className="min-w-0 flex-1 rounded-lg border border-stone-300 px-3 py-2.5 text-sm outline-none transition focus:border-[#0f6b5e] focus:ring-2 focus:ring-[#0f6b5e]/20"
                />

                <button
                  type="submit"
                  disabled={addingMember || !memberEmail.trim()}
                  className="rounded-lg bg-[#0f6b5e] px-4 py-2 text-sm font-medium text-white hover:bg-[#0b554b] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {addingMember ? "Adding..." : "Add"}
                </button>
              </div>
            </form>

            {memberError && (
              <p className="mt-3 text-sm text-red-600" role="alert">
                {memberError}
              </p>
            )}

            {memberSuccess && (
              <p className="mt-3 text-sm text-green-700" role="status">
                {memberSuccess}
              </p>
            )}

            <div className="mt-6 border-t border-stone-200 pt-4">
              <h3 className="mb-3 text-sm font-semibold text-stone-800">
                Workspace members
              </h3>

              {membersLoading ? (
                <p className="py-4 text-center text-sm text-stone-500">
                  Loading members...
                </p>
              ) : members.length === 0 ? (
                <p className="py-4 text-center text-sm text-stone-500">
                  No members found.
                </p>
              ) : (
                <div className="max-h-60 space-y-2 overflow-y-auto">
                  {members.map((member, index) => (
                    <div
                      key={member.user_id || member.id || member.email || index}
                      className="flex items-center justify-between gap-3 rounded-lg border border-stone-200 bg-stone-50 px-3 py-2.5"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-stone-800">
                          {member.full_name || member.name || member.email}
                        </p>

                        {member.email && (
                          <p className="truncate text-xs text-stone-500">
                            {member.email}
                          </p>
                        )}
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        <span className="rounded-full bg-stone-200 px-2.5 py-1 text-xs font-medium capitalize text-stone-700">
                          {member.role || "Member"}
                        </span>

                        {member.role !== "owner" && (
                          <button
                            type="button"
                            onClick={() => handleRemoveMember(member)}
                            disabled={addingMember || removingMemberId !== null}
                            className="rounded-lg border border-red-200 px-2.5 py-1 text-xs font-medium text-red-600 transition-colors hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            {removingMemberId === member.user_id
                              ? "Removing..."
                              : "Remove"}
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={closeMembersModal}
                disabled={addingMember || removingMemberId !== null}
                className="rounded-lg border border-stone-300 px-4 py-2 text-sm font-medium text-stone-700 hover:bg-stone-50 disabled:opacity-50"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default Navbar;
