import { Octokit } from "https://esm.sh/octokit";

const CFG_KEY = "jt_gh_sync";

export function getGhConfig() {
  return JSON.parse(localStorage.getItem(CFG_KEY) || '{"owner":"","repo":"jobteens.co.uk","branch":"","token":""}');
}

export function saveGhConfig(cfg) {
  localStorage.setItem(CFG_KEY, JSON.stringify({
    owner: (cfg.owner || "").trim().replace(/^https?:\/\/github\.com\//i, "").replace(/\/+$/, ""),
    repo: (cfg.repo || "").trim().replace(/^https?:\/\/github\.com\/[^/]+\//i, "").replace(/\.git$/i, "").replace(/\/+$/, ""),
    branch: (cfg.branch || "").trim(),
    token: (cfg.token || "").trim()
  }));
}

function toBase64Utf8(str) {
  const bytes = new TextEncoder().encode(str);
  let binary = "";
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}

export async function publishFileToGitHub(filePath, contentString, commitMessage) {
  const { owner, repo, branch, token } = getGhConfig();
  if (!owner || !repo || !token) {
    throw new Error("Enter your GitHub Username/Org, Repo Name, and Token first.");
  }

  const octokit = new Octokit({ auth: token });
  const headers = { "X-GitHub-Api-Version": "2026-03-10" };

  // 1. Check if the file already exists to get its current SHA
  let sha;
  try {
    const getParams = { owner, repo, path: filePath, headers };
    if (branch) getParams.ref = branch;
    const { data } = await octokit.request("GET /repos/{owner}/{repo}/contents/{path}", getParams);
    sha = data.sha;
  } catch (err) {
    if (err.status !== 404) {
      throw new Error(`GitHub lookup failed (${err.status || "network"}): ${err.message}`);
    }
  }

  // 2. Create or update the file in the repository
  const putParams = {
    owner,
    repo,
    path: filePath,
    message: commitMessage,
    content: toBase64Utf8(contentString),
    headers
  };
  if (branch) putParams.branch = branch;
  if (sha) putParams.sha = sha;

  const { data } = await octokit.request("PUT /repos/{owner}/{repo}/contents/{path}", putParams);
  return data;
}
