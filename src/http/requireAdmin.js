// Gates source-management/upload/ingest endpoints behind a shared secret. Whoever holds
// ADMIN_API_KEY can point ingestion at arbitrary databases and repos and have their
// connection strings/tokens stored server-side — treat it like a production credential.
export function requireAdmin(req, res) {
  const configured = process.env.ADMIN_API_KEY;
  if (!configured) {
    res.status(500).json({
      error: "ADMIN_API_KEY not configured on server",
      hint:
        "Set ADMIN_API_KEY in your server environment (Vercel: Project → Settings → Environment Variables), redeploy, then enter the same value here.",
    });
    return false;
  }

  const provided = req.headers["x-admin-key"];
  if (provided !== configured) {
    res.status(401).json({ error: "Unauthorized" });
    return false;
  }

  return true;
}
