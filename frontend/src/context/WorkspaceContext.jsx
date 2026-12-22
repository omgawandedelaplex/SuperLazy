
import {
  createContext,
  useEffect,
  useMemo,
  useState,
} from "react";

import { useAuth } from "./useAuth";
import {
  fetchWorkspaces,
  createWorkspace as createWorkspaceRequest,
} from "../features/workspace/services/workspaceService";

// oxlint-disable-next-line react/only-export-components
export const WorkspaceContext = createContext(null);

const STORAGE_KEY = "secondbrain.activeWorkspaceId";

export function WorkspaceProvider({ children }) {
  const { user, loading: authLoading } = useAuth();

  const [workspaces, setWorkspaces] = useState([]);
  const [activeWorkspaceId, setActiveWorkspaceIdState] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function loadWorkspaces() {
      if (authLoading) return;

      if (!user) {
        setWorkspaces([]);
        setActiveWorkspaceIdState("");
        setError("");
        setLoading(false);
        localStorage.removeItem(STORAGE_KEY);
        return;
      }

      setLoading(true);
      setError("");

      try {
        const data = await fetchWorkspaces();

        if (!active) return;

        setWorkspaces(data);

        const savedWorkspaceId = localStorage.getItem(STORAGE_KEY);

        const isValidWorkspace = data.some(
          (workspace) => workspace.id === savedWorkspaceId
        );

        const selectedWorkspaceId = isValidWorkspace
          ? savedWorkspaceId
          : "";

        setActiveWorkspaceIdState(selectedWorkspaceId);

        if (selectedWorkspaceId) {
          localStorage.setItem(STORAGE_KEY, selectedWorkspaceId);
        } else {
          localStorage.removeItem(STORAGE_KEY);
        }
      } catch (requestError) {
        if (active) {
          console.error("Could not load workspaces:", requestError);
          setError("Could not load your workspaces.");
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadWorkspaces();

    return () => {
      active = false;
    };
  }, [user, authLoading]);

  function setActiveWorkspaceId(workspaceId) {
    const isValid =
      workspaceId === "" ||
      workspaces.some((workspace) => workspace.id === workspaceId);

    if (!isValid) return;

    setActiveWorkspaceIdState(workspaceId);

    if (workspaceId) {
      localStorage.setItem(STORAGE_KEY, workspaceId);
    } else {
      localStorage.removeItem(STORAGE_KEY);
    }
  }

  async function createWorkspace(name) {
    const trimmedName = name.trim();

    if (!trimmedName) {
      throw new Error("Workspace name is required.");
    }

    const workspace = await createWorkspaceRequest(trimmedName);

    setWorkspaces((currentWorkspaces) => [
      ...currentWorkspaces,
      workspace,
    ]);

    setActiveWorkspaceIdState(workspace.id);
    localStorage.setItem(STORAGE_KEY, workspace.id);
    setError("");

    return workspace;
  }

  const activeWorkspace = useMemo(
    () =>
      workspaces.find(
        (workspace) => workspace.id === activeWorkspaceId
      ) || null,
    [workspaces, activeWorkspaceId]
  );

  const value = {
    workspaces,
    activeWorkspace,
    activeWorkspaceId,
    setActiveWorkspaceId,
    createWorkspace,
    loading: authLoading || loading,
    error,
  };

  return (
    <WorkspaceContext.Provider value={value}>
      {children}
    </WorkspaceContext.Provider>
  );
}
