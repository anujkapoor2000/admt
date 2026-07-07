import { Octokit } from "@octokit/rest";

const INCLUDED_EXTENSIONS = [".js", ".jsx", ".ts", ".tsx", ".gs", ".gx", ".md", ".json", ".yml", ".yaml"];
const EXCLUDED_PATH_SEGMENTS = ["node_modules/", "package-lock.json", "dist/", "build/", ".git/"];
const MAX_FILE_BYTES = 200_000;

// Loads text files from a GitHub repo at a given ref via the REST API (no local clone required).
// Requires GITHUB_TOKEN with read access to the repo.
export async function loadGithubRepoDocuments({ owner, repo, ref = "main" }) {
  const octokit = new Octokit({ auth: process.env.GITHUB_TOKEN });

  const { data: refData } = await octokit.git.getRef({ owner, repo, ref: `heads/${ref}` });
  const commitSha = refData.object.sha;

  const { data: tree } = await octokit.git.getTree({
    owner,
    repo,
    tree_sha: commitSha,
    recursive: "true",
  });

  const files = tree.tree.filter((entry) => {
    if (entry.type !== "blob") return false;
    if (entry.size && entry.size > MAX_FILE_BYTES) return false;
    if (EXCLUDED_PATH_SEGMENTS.some((segment) => entry.path.includes(segment))) return false;
    return INCLUDED_EXTENSIONS.some((ext) => entry.path.endsWith(ext));
  });

  const documents = [];
  for (const file of files) {
    const { data: blob } = await octokit.git.getBlob({ owner, repo, file_sha: file.sha });
    const content = Buffer.from(blob.content, blob.encoding).toString("utf-8");

    documents.push({
      pageContent: content,
      metadata: {
        source: `github:${owner}/${repo}/${file.path}`,
        owner,
        repo,
        path: file.path,
        sha: file.sha,
      },
    });
  }

  return documents;
}
