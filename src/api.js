const ADMIN_KEY_STORAGE = "gw-rag-admin-key";

export function getAdminKey() {
  return sessionStorage.getItem(ADMIN_KEY_STORAGE) || "";
}
export function setAdminKey(key) {
  sessionStorage.setItem(ADMIN_KEY_STORAGE, key);
}
export function clearAdminKey() {
  sessionStorage.removeItem(ADMIN_KEY_STORAGE);
}

async function request(path, { method = "GET", body, isForm = false } = {}) {
  const headers = { "x-admin-key": getAdminKey() };
  if (!isForm) headers["Content-Type"] = "application/json";

  const res = await fetch(path, {
    method,
    headers,
    body: isForm ? body : body ? JSON.stringify(body) : undefined,
  });

  let data;
  try {
    data = await res.json();
  } catch {
    throw new Error(`Unexpected response (${res.status}) — not JSON`);
  }

  if (!res.ok) {
    const message = data.hint ? `${data.error} ${data.hint}` : data.error || `Request failed (${res.status})`;
    throw new Error(message);
  }
  return data;
}

export const listSources = () => request("/api/sources");
export const addGithubSource = (payload) =>
  request("/api/sources", { method: "POST", body: { type: "github", ...payload } });
export const addPostgresSource = (payload) =>
  request("/api/sources", { method: "POST", body: { type: "postgres", ...payload } });
export const addSharePointSource = (payload) =>
  request("/api/sources", { method: "POST", body: { type: "sharepoint", ...payload } });
export const addServiceNowSource = (payload) =>
  request("/api/sources", { method: "POST", body: { type: "servicenow", ...payload } });
export const removeSource = (id) => request(`/api/sources?id=${encodeURIComponent(id)}`, { method: "DELETE" });
export const uploadFiles = (formData) => request("/api/upload", { method: "POST", body: formData, isForm: true });
export const runIngest = () => request("/api/ingest", { method: "POST" });
export const askQuestion = (question) => request("/api/query", { method: "POST", body: { question } });
