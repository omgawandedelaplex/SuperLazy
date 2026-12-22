
import api from "../../../api/api";

export async function fetchWorkspaces() {
  const response = await api.get("/organizations/");
  return response.data.organizations || [];
}

export async function createWorkspace(name) {
  const response = await api.post("/organizations/", {
    name: name.trim(),
  });

  return response.data.organization;
}
