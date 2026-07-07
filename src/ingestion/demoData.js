// Synthetic fallback content used when a source is added without a real, reachable
// connection (no Azure AD app registration yet, no ServiceNow instance yet, etc.), so the
// pipeline and admin UI can still be demoed end-to-end. Every document is clearly marked
// as demo data in both its content and its metadata so it's never mistaken for a real
// citation once genuine connections are wired up.

const DEMO_TAG = "[DEMO DATA — no live connection configured, this is placeholder content]";

const DEMO_SHAREPOINT_DOCS = [
  {
    title: "PolicyCenter Cloud Configuration Guide",
    body: `Covers standard configuration for PolicyCenter Cloud in AMS engagements: product model
setup, rating tables, underwriting rules, and Cloud API endpoint conventions. Includes the
naming convention for custom PCF pages (xCustom prefix) and guidance on keeping Gosu rules
out of the UI layer. References the standard AMS environment promotion path: Dev -> QA ->
UAT -> Prod, with Cloud config packages versioned per release train.`,
  },
  {
    title: "ClaimCenter Integration Runbook — FNOL Vendor Gateway",
    body: `Runbook for the First Notice of Loss (FNOL) integration between ClaimCenter and the
third-party vendor gateway. Documents the retry policy (3 attempts, exponential backoff),
the expected SLA (95% of FNOL submissions acknowledged within 5s), and the standard
troubleshooting steps for gateway timeouts: check vendor status page, verify API credentials
haven't expired, and inspect the integration queue depth in ClaimCenter's Integration Gateway.`,
  },
  {
    title: "BillingCenter Batch Job Operations Manual",
    body: `Operational guide for BillingCenter's nightly batch suite (invoice generation, payment
reconciliation, delinquency processing). Lists standard run windows, expected durations, and
the escalation path when a batch job exceeds its SLA window. Notes that invoice generation
must complete before payment reconciliation starts due to a hard dependency.`,
  },
  {
    title: "Gosu Coding Standards & Anti-Patterns",
    body: `Internal Gosu style guide for AMS delivery teams. Flags common anti-patterns: business
logic embedded in PCF pages instead of plugins, missing null checks on entity relationships,
and unbounded queries without pagination. Recommends favoring enhancement plugins over
direct core file modification to keep the codebase upgrade-safe for Guidewire Cloud.`,
  },
  {
    title: "AMS Major Incident Response Playbook (P1/P2)",
    body: `Defines the AMS team's response process for P1/P2 major incidents: initial triage within
15 minutes, bridge call formation, client communication cadence (every 30 minutes for P1),
and the post-incident review requirement within 48 hours of resolution. Cross-references the
ServiceNow incident categories used to classify Guidewire-related outages.`,
  },
];

const DEMO_INCIDENTS = [
  {
    number: "INC0010234",
    short_description: "PolicyCenter nightly batch job failure — database lock timeout",
    description: "The nightly PolicyCenter rating batch job failed repeatedly overnight with a database lock timeout error, blocking the morning renewal run.",
    close_notes: "Root cause was a long-running reporting query holding a table lock during the batch window. Rescheduled the conflicting report and increased the batch job's lock timeout from 30s to 120s as a safety margin.",
    category: "PolicyCenter",
    priority: "1 - Critical",
    state: "Resolved",
    resolved_at: "2026-04-14 06:32:00",
  },
  {
    number: "INC0010567",
    short_description: "ClaimCenter FNOL integration timeout with vendor gateway",
    description: "FNOL submissions from ClaimCenter to the third-party vendor gateway were timing out intermittently, causing adjusters to re-submit duplicate first notices of loss.",
    close_notes: "Vendor gateway was under-provisioned for peak load. Increased ClaimCenter's HTTP timeout from 5s to 15s and added idempotency keys to prevent duplicate FNOL creation on retry.",
    category: "ClaimCenter",
    priority: "2 - High",
    state: "Resolved",
    resolved_at: "2026-05-02 14:10:00",
  },
  {
    number: "INC0010789",
    short_description: "BillingCenter invoice generation creating duplicate entries",
    description: "A subset of policyholders received two invoices for the same billing period after the nightly invoice generation batch job.",
    close_notes: "A Gosu rule lacked an idempotency check when the batch job was manually re-run after a partial failure. Patched the rule to check for an existing invoice before creating a new one.",
    category: "BillingCenter",
    priority: "2 - High",
    state: "Closed",
    resolved_at: "2026-05-20 09:45:00",
  },
  {
    number: "INC0011023",
    short_description: "PolicyCenter Cloud upgrade blocked by deprecated Gosu API usage",
    description: "The PolicyCenter Cloud upgrade validation failed due to a custom plugin calling a Gosu API that was deprecated and removed in the target Cloud version.",
    close_notes: "Refactored the affected enhancement plugin to use the replacement Cloud API. Upgrade validation passed on re-run; added the API to the team's pre-upgrade compatibility checklist.",
    category: "PolicyCenter",
    priority: "3 - Moderate",
    state: "Resolved",
    resolved_at: "2026-06-03 11:20:00",
  },
  {
    number: "INC0011250",
    short_description: "Users unable to log in to ClaimCenter after SSO certificate rotation",
    description: "Following a scheduled SSO certificate rotation, all users were unable to authenticate into ClaimCenter, returning a generic SAML assertion error.",
    close_notes: "The updated IdP metadata (new signing certificate) had not been imported into ClaimCenter's SSO configuration. Imported the updated metadata and verified login for a sample of affected users.",
    category: "ClaimCenter",
    priority: "1 - Critical",
    state: "Resolved",
    resolved_at: "2026-06-18 08:05:00",
  },
  {
    number: "INC0011400",
    short_description: "BillingCenter payment gateway integration failing intermittently",
    description: "Card payments submitted through BillingCenter's payment gateway integration were failing roughly 1 in 20 attempts with a connection reset error.",
    close_notes: "The integration's connection pool was exhausted under moderate load due to connections not being released after gateway timeouts. Fixed the connection release logic and increased the pool size.",
    category: "BillingCenter",
    priority: "2 - High",
    state: "Closed",
    resolved_at: "2026-06-29 16:50:00",
  },
];

export function demoSharePointDocuments({ siteUrl, label }) {
  return DEMO_SHAREPOINT_DOCS.map((doc) => ({
    pageContent: `${DEMO_TAG}\n\nDocument: ${doc.title}\n\n${doc.body}`,
    metadata: {
      source: `demo:sharepoint:${label || siteUrl || "unconfigured"}/${doc.title}`,
      siteUrl: siteUrl || null,
      demo: true,
    },
  }));
}

export function demoServiceNowIncidents({ instanceUrl, label }) {
  return DEMO_INCIDENTS.map((incident) => ({
    pageContent: [
      DEMO_TAG,
      "",
      `Incident: ${incident.number} — ${incident.short_description}`,
      `State: ${incident.state} | Priority: ${incident.priority} | Category: ${incident.category}`,
      `Description: ${incident.description}`,
      `Resolution notes: ${incident.close_notes}`,
      `Resolved: ${incident.resolved_at}`,
    ].join("\n"),
    metadata: {
      source: `demo:servicenow:${label || instanceUrl || "unconfigured"}/incident/${incident.number}`,
      number: incident.number,
      demo: true,
    },
  }));
}
