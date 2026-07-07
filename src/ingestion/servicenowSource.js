import { demoServiceNowIncidents } from "./demoData.js";

const DEFAULT_QUERY = "state=6^ORstate=7"; // 6 = Resolved, 7 = Closed (standard ServiceNow incident states)
const RECORD_LIMIT = 200;

// Reads resolved/closed incidents out of a ServiceNow instance via the Table API
// (Basic Auth). Falls back to synthetic demo incidents when instanceUrl/username/password
// aren't supplied — lets a source be added and demoed before a real ServiceNow connection
// is available.
export async function loadServiceNowDocuments({ instanceUrl, username, password, query, label }) {
  if (!instanceUrl || !username || !password) {
    console.warn(
      `[servicenow] No instanceUrl/username/password for '${label}' — using demo incidents`
    );
    return demoServiceNowIncidents({ instanceUrl, label });
  }

  const url = new URL(`${instanceUrl.replace(/\/$/, "")}/api/now/table/incident`);
  url.searchParams.set("sysparm_query", query || DEFAULT_QUERY);
  url.searchParams.set("sysparm_limit", String(RECORD_LIMIT));
  url.searchParams.set("sysparm_display_value", "true");

  const res = await fetch(url, {
    headers: {
      Authorization: `Basic ${Buffer.from(`${username}:${password}`).toString("base64")}`,
      Accept: "application/json",
    },
  });
  if (!res.ok) {
    throw new Error(`ServiceNow API error ${res.status}: ${await res.text()}`);
  }

  const { result } = await res.json();
  return (result || []).map((incident) => ({
    pageContent: formatIncident(incident),
    metadata: {
      source: `servicenow:${instanceUrl}/incident/${incident.number}`,
      number: incident.number,
      state: incident.state,
      priority: incident.priority,
    },
  }));
}

function formatIncident(incident) {
  return [
    `Incident: ${incident.number} — ${incident.short_description}`,
    `State: ${incident.state} | Priority: ${incident.priority} | Category: ${incident.category || "n/a"}`,
    `Description: ${incident.description || "n/a"}`,
    `Resolution notes: ${incident.close_notes || incident.resolution_notes || "n/a"}`,
    `Resolved: ${incident.resolved_at || incident.closed_at || "n/a"}`,
  ].join("\n");
}
