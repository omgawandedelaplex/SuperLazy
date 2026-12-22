import api from "../../../api/api";

export async function fetchOrganizations() {
  return api.get("/organizations/");
}

export async function fetchDashboardItems(params) {
  return api.get("/items", { params });
}

export async function saveUrlContent(payload) {
  return api.post("/items", payload);
}

export async function uploadPdfContent(formData) {
  return api.post("/items/upload", formData);
}
