import { useEffect, useState } from "react";
import {
  getAdminKey,
  setAdminKey,
  clearAdminKey,
  listSources,
  addGithubSource,
  addPostgresSource,
  addSharePointSource,
  addServiceNowSource,
  removeSource,
  uploadFiles,
  runIngest,
  askQuestion,
} from "./api.js";

const STATIC_SOURCES = [
  { id: "gw-sdlc-accelerator", type: "github", label: "gw-sdlc-accelerator (code, config-defined)" },
  { id: "ams-estimator-opportunities", type: "postgres", label: "ams-estimator opportunities (config-defined)" },
];

export default function App() {
  const [unlocked, setUnlocked] = useState(!!getAdminKey());
  const [keyInput, setKeyInput] = useState("");
  const [unlockError, setUnlockError] = useState("");

  const [sources, setSources] = useState([]);
  const [sourcesError, setSourcesError] = useState("");

  const [githubForm, setGithubForm] = useState({ label: "", owner: "", repo: "", ref: "main", token: "" });
  const [dbForm, setDbForm] = useState({ label: "", connectionString: "", table: "" });
  const [spForm, setSpForm] = useState({ label: "", siteUrl: "", folderPath: "" });
  const [snForm, setSnForm] = useState({ label: "", instanceUrl: "", username: "", password: "" });
  const [formStatus, setFormStatus] = useState("");

  const [files, setFiles] = useState(null);
  const [uploadStatus, setUploadStatus] = useState("");

  const [ingesting, setIngesting] = useState(false);
  const [ingestLog, setIngestLog] = useState([]);
  const [ingestResults, setIngestResults] = useState([]);

  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState(null);
  const [asking, setAsking] = useState(false);
  const [askError, setAskError] = useState("");

  async function refreshSources() {
    try {
      const { sources } = await listSources();
      setSources(sources || []);
      setSourcesError("");
    } catch (err) {
      setSourcesError(err.message);
    }
  }

  useEffect(() => {
    if (unlocked) refreshSources();
  }, [unlocked]);

  async function handleUnlock(e) {
    e.preventDefault();
    setAdminKey(keyInput);
    try {
      await listSources();
      setUnlocked(true);
      setUnlockError("");
    } catch (err) {
      clearAdminKey();
      setUnlockError(err.message);
    }
  }

  function handleLock() {
    clearAdminKey();
    setUnlocked(false);
    setSources([]);
  }

  async function handleAddGithub(e) {
    e.preventDefault();
    setFormStatus("Adding...");
    try {
      await addGithubSource(githubForm);
      setGithubForm({ label: "", owner: "", repo: "", ref: "main", token: "" });
      setFormStatus("Added.");
      await refreshSources();
    } catch (err) {
      setFormStatus(`Error: ${err.message}`);
    }
  }

  async function handleAddDb(e) {
    e.preventDefault();
    setFormStatus("Adding...");
    try {
      await addPostgresSource(dbForm);
      setDbForm({ label: "", connectionString: "", table: "" });
      setFormStatus("Added.");
      await refreshSources();
    } catch (err) {
      setFormStatus(`Error: ${err.message}`);
    }
  }

  async function handleAddSharePoint(e) {
    e.preventDefault();
    setFormStatus("Adding...");
    try {
      await addSharePointSource(spForm);
      setSpForm({ label: "", siteUrl: "", folderPath: "" });
      setFormStatus("Added.");
      await refreshSources();
    } catch (err) {
      setFormStatus(`Error: ${err.message}`);
    }
  }

  async function handleAddServiceNow(e) {
    e.preventDefault();
    setFormStatus("Adding...");
    try {
      await addServiceNowSource(snForm);
      setSnForm({ label: "", instanceUrl: "", username: "", password: "" });
      setFormStatus("Added.");
      await refreshSources();
    } catch (err) {
      setFormStatus(`Error: ${err.message}`);
    }
  }

  async function handleDelete(id) {
    await removeSource(id);
    await refreshSources();
  }

  async function handleUpload(e) {
    e.preventDefault();
    if (!files || !files.length) return;
    setUploadStatus("Uploading...");
    const formData = new FormData();
    for (const file of files) formData.append("files", file);
    try {
      const { results } = await uploadFiles(formData);
      setUploadStatus(results.map((r) => `${r.filename}: ${r.status}`).join(" · "));
      setFiles(null);
      await refreshSources();
    } catch (err) {
      setUploadStatus(`Error: ${err.message}`);
    }
  }

  async function handleIngest() {
    setIngesting(true);
    setIngestLog([]);
    setIngestResults([]);
    try {
      const { results, log } = await runIngest();
      setIngestLog(log || []);
      setIngestResults(results || []);
    } catch (err) {
      setIngestLog([`Error: ${err.message}`]);
    } finally {
      setIngesting(false);
    }
  }

  async function handleAsk(e) {
    e.preventDefault();
    if (!question.trim()) return;
    setAsking(true);
    setAskError("");
    setAnswer(null);
    try {
      const result = await askQuestion(question);
      setAnswer(result);
    } catch (err) {
      setAskError(err.message);
    } finally {
      setAsking(false);
    }
  }

  if (!unlocked) {
    return (
      <div className="lock-screen">
        <form className="card" onSubmit={handleUnlock}>
          <h1>gw-rag-service</h1>
          <p className="muted">Enter the admin key to manage sources and ingestion.</p>
          <input
            type="password"
            placeholder="Admin key"
            value={keyInput}
            onChange={(e) => setKeyInput(e.target.value)}
          />
          <button type="submit">Unlock</button>
          {unlockError && <p className="error">{unlockError}</p>}
        </form>
      </div>
    );
  }

  return (
    <div className="app">
      <header>
        <h1>gw-rag-service</h1>
        <p className="muted">NTT DATA — Guidewire AMS Practice</p>
        <button className="link" onClick={handleLock}>Lock</button>
      </header>

      <section className="card">
        <h2>Sources</h2>
        {sourcesError && <p className="error">{sourcesError}</p>}
        <table>
          <thead>
            <tr><th>Label</th><th>Type</th><th>Added</th><th></th></tr>
          </thead>
          <tbody>
            {STATIC_SOURCES.map((s) => (
              <tr key={s.id} className="muted">
                <td>{s.label}</td><td>{s.type}</td><td>config file</td><td></td>
              </tr>
            ))}
            {sources.map((s) => (
              <tr key={s.id}>
                <td>{s.label}</td>
                <td>{s.type}</td>
                <td>{new Date(s.created_at).toLocaleString()}</td>
                <td><button className="link" onClick={() => handleDelete(s.id)}>Remove</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="card">
        <h2>Add a GitHub repository</h2>
        <form className="grid" onSubmit={handleAddGithub}>
          <input placeholder="Label" required value={githubForm.label}
            onChange={(e) => setGithubForm({ ...githubForm, label: e.target.value })} />
          <input placeholder="Owner (e.g. anujkapoor2000)" required value={githubForm.owner}
            onChange={(e) => setGithubForm({ ...githubForm, owner: e.target.value })} />
          <input placeholder="Repo" required value={githubForm.repo}
            onChange={(e) => setGithubForm({ ...githubForm, repo: e.target.value })} />
          <input placeholder="Branch (default: main)" value={githubForm.ref}
            onChange={(e) => setGithubForm({ ...githubForm, ref: e.target.value })} />
          <input type="password" placeholder="Token (optional — falls back to server GITHUB_TOKEN)"
            value={githubForm.token} onChange={(e) => setGithubForm({ ...githubForm, token: e.target.value })} />
          <button type="submit">Add repo</button>
        </form>
      </section>

      <section className="card">
        <h2>Add a database</h2>
        <p className="muted">
          Reads every row of the given table generically (column: value) — no assumptions about
          schema, unlike the config-defined ams-estimator source.
        </p>
        <form className="grid" onSubmit={handleAddDb}>
          <input placeholder="Label" required value={dbForm.label}
            onChange={(e) => setDbForm({ ...dbForm, label: e.target.value })} />
          <input type="password" placeholder="Connection string (postgresql://...)" required
            value={dbForm.connectionString}
            onChange={(e) => setDbForm({ ...dbForm, connectionString: e.target.value })} />
          <input placeholder="Table name" required value={dbForm.table}
            onChange={(e) => setDbForm({ ...dbForm, table: e.target.value })} />
          <button type="submit">Add database</button>
        </form>
      </section>

      <section className="card">
        <h2>Add a SharePoint link</h2>
        <p className="muted">
          Shares the SHAREPOINT_TENANT_ID/CLIENT_ID/CLIENT_SECRET app registration configured on
          the server. No app registration yet? Add the link anyway — ingestion will use demo
          Guidewire documents in its place until real credentials are configured.
        </p>
        <form className="grid" onSubmit={handleAddSharePoint}>
          <input placeholder="Label" required value={spForm.label}
            onChange={(e) => setSpForm({ ...spForm, label: e.target.value })} />
          <input placeholder="Site URL (https://tenant.sharepoint.com/sites/...)" required
            value={spForm.siteUrl} onChange={(e) => setSpForm({ ...spForm, siteUrl: e.target.value })} />
          <input placeholder="Folder path (optional, e.g. /Shared Documents)" value={spForm.folderPath}
            onChange={(e) => setSpForm({ ...spForm, folderPath: e.target.value })} />
          <button type="submit">Add SharePoint link</button>
        </form>
      </section>

      <section className="card">
        <h2>Add a ServiceNow instance</h2>
        <p className="muted">
          Reads resolved/closed incidents via the Table API. No instance yet? Add it with just a
          label — ingestion will use demo Guidewire AMS incidents in its place until real
          credentials are configured.
        </p>
        <form className="grid" onSubmit={handleAddServiceNow}>
          <input placeholder="Label" required value={snForm.label}
            onChange={(e) => setSnForm({ ...snForm, label: e.target.value })} />
          <input placeholder="Instance URL (https://yourinstance.service-now.com) — optional"
            value={snForm.instanceUrl} onChange={(e) => setSnForm({ ...snForm, instanceUrl: e.target.value })} />
          <input placeholder="Username — optional" value={snForm.username}
            onChange={(e) => setSnForm({ ...snForm, username: e.target.value })} />
          <input type="password" placeholder="Password — optional" value={snForm.password}
            onChange={(e) => setSnForm({ ...snForm, password: e.target.value })} />
          <button type="submit">Add ServiceNow instance</button>
        </form>
      </section>

      {formStatus && <p className="status">{formStatus}</p>}

      <section className="card">
        <h2>Upload files</h2>
        <p className="muted">.md .txt .csv .json .yml .yaml .docx .pdf — up to 10MB each.</p>
        <form onSubmit={handleUpload}>
          <input type="file" multiple onChange={(e) => setFiles(e.target.files)} />
          <button type="submit">Upload</button>
        </form>
        {uploadStatus && <p className="status">{uploadStatus}</p>}
      </section>

      <section className="card">
        <h2>Ingestion</h2>
        <button onClick={handleIngest} disabled={ingesting}>
          {ingesting ? "Running..." : "Run ingestion"}
        </button>
        {ingestResults.length > 0 && (
          <table>
            <thead><tr><th>Source</th><th>Status</th><th>Error</th></tr></thead>
            <tbody>
              {ingestResults.map((r) => (
                <tr key={r.id}>
                  <td>{r.id}</td>
                  <td className={r.status === "error" ? "error" : ""}>{r.status}</td>
                  <td>{r.error || ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {ingestLog.length > 0 && (
          <pre className="log">{ingestLog.join("\n")}</pre>
        )}
      </section>

      <section className="card">
        <h2>Ask a question</h2>
        <form onSubmit={handleAsk}>
          <textarea rows={3} placeholder="Ask something grounded in the ingested sources..."
            value={question} onChange={(e) => setQuestion(e.target.value)} />
          <button type="submit" disabled={asking}>{asking ? "Asking..." : "Ask"}</button>
        </form>
        {askError && <p className="error">{askError}</p>}
        {answer && (
          <div className="answer">
            <p>{answer.answer}</p>
            {answer.sources?.length > 0 && (
              <details>
                <summary>{answer.sources.length} source(s)</summary>
                <ul>
                  {answer.sources.map((s, i) => (
                    <li key={i}>{s.source}{s.demo && <span className="tag"> demo data</span>}</li>
                  ))}
                </ul>
              </details>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
