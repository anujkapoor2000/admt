const GRAPH_BASE = "https://graph.microsoft.com/v1.0";
const TEXT_EXTENSIONS = [".md", ".txt", ".csv", ".json", ".yml", ".yaml"];
const MAX_FILE_BYTES = 5_000_000;

// Client-credentials (app-only) auth against Azure AD — requires an app registration
// granted the Graph "Sites.Read.All" application permission with admin consent.
async function getGraphToken() {
  const tenantId = process.env.SHAREPOINT_TENANT_ID;
  const clientId = process.env.SHAREPOINT_CLIENT_ID;
  const clientSecret = process.env.SHAREPOINT_CLIENT_SECRET;
  if (!tenantId || !clientId || !clientSecret) {
    throw new Error(
      "Missing SHAREPOINT_TENANT_ID / SHAREPOINT_CLIENT_ID / SHAREPOINT_CLIENT_SECRET"
    );
  }

  const res = await fetch(`https://login.microsoftonline.com/${tenantId}/oauth2/v2.0/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      scope: "https://graph.microsoft.com/.default",
      grant_type: "client_credentials",
    }),
  });
  if (!res.ok) {
    throw new Error(`Failed to acquire Graph token: ${res.status} ${await res.text()}`);
  }
  return (await res.json()).access_token;
}

async function graphFetch(path, token, options = {}) {
  const res = await fetch(`${GRAPH_BASE}${path}`, {
    ...options,
    headers: { Authorization: `Bearer ${token}`, ...(options.headers || {}) },
  });
  if (!res.ok) {
    throw new Error(`Graph API error ${res.status} for ${path}: ${await res.text()}`);
  }
  return res;
}

// Accepts a full SharePoint link, e.g. https://tenant.sharepoint.com/sites/SiteName
async function resolveSiteId(siteUrl, token) {
  const url = new URL(siteUrl);
  const res = await graphFetch(`/sites/${url.hostname}:${url.pathname}`, token);
  return (await res.json()).id;
}

async function listFilesRecursive(siteId, folderPath, token) {
  const files = [];
  let path = folderPath
    ? `/sites/${siteId}/drive/root:${folderPath}:/children`
    : `/sites/${siteId}/drive/root/children`;

  while (path) {
    const res = await graphFetch(path, token);
    const data = await res.json();

    for (const item of data.value || []) {
      if (item.name.startsWith(".")) continue;
      const itemPath = `${folderPath || ""}/${item.name}`;
      if (item.folder) {
        files.push(...(await listFilesRecursive(siteId, itemPath, token)));
      } else if (item.file) {
        files.push({ id: item.id, name: item.name, size: item.size, webUrl: item.webUrl, path: itemPath });
      }
    }

    // Follow pagination for large document libraries; nextLink is already a full Graph URL.
    path = data["@odata.nextLink"] ? data["@odata.nextLink"].replace(GRAPH_BASE, "") : null;
  }

  return files;
}

function extOf(name) {
  const i = name.lastIndexOf(".");
  return i === -1 ? "" : name.slice(i).toLowerCase();
}

async function extractText(siteId, item, token) {
  const ext = extOf(item.name);
  if (item.size && item.size > MAX_FILE_BYTES) return null;

  if (TEXT_EXTENSIONS.includes(ext)) {
    const res = await graphFetch(`/sites/${siteId}/drive/items/${item.id}/content`, token);
    return Buffer.from(await res.arrayBuffer()).toString("utf-8");
  }

  if (ext === ".docx") {
    const res = await graphFetch(`/sites/${siteId}/drive/items/${item.id}/content`, token);
    const buffer = Buffer.from(await res.arrayBuffer());
    const mammoth = (await import("mammoth")).default;
    const { value } = await mammoth.extractRawText({ buffer });
    return value;
  }

  if (ext === ".pdf") {
    const res = await graphFetch(`/sites/${siteId}/drive/items/${item.id}/content`, token);
    const buffer = Buffer.from(await res.arrayBuffer());
    const pdfParse = (await import("pdf-parse")).default;
    const { text } = await pdfParse(buffer);
    return text;
  }

  return null; // unsupported format (e.g. .pptx, .xlsx) — skipped, not fatal
}

// One entry per SharePoint link — see src/config/sources.js for how multiple
// site/folder links are configured.
export async function loadSharePointDocuments({ siteUrl, folderPath = "" }) {
  const token = await getGraphToken();
  const siteId = await resolveSiteId(siteUrl, token);
  const files = await listFilesRecursive(siteId, folderPath, token);

  const documents = [];
  for (const file of files) {
    const text = await extractText(siteId, file, token);
    if (!text || !text.trim()) continue;

    documents.push({
      pageContent: text,
      metadata: {
        source: `sharepoint:${siteUrl}${file.path}`,
        siteUrl,
        path: file.path,
        webUrl: file.webUrl,
      },
    });
  }
  return documents;
}
