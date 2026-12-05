import { Octokit } from "https://esm.sh/octokit";

const CFG_KEY = "jt_gh_sync";
const API_HEADERS = { "X-GitHub-Api-Version": "2026-03-10" };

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

  // 1. Verify the token works (using GET /user from the docs)
  try {
    await octokit.request("GET /user", { headers: API_HEADERS });
  } catch (err) {
    throw new Error(`Token check failed (${err.status || "network"}): ${err.message}`);
  }

  // 2. Detect default branch (main vs master) if not set
  let targetBranch = branch;
  if (!targetBranch) {
    const { data: repoData } = await octokit.request("GET /repos/{owner}/{repo}", {
      owner,
      repo,
      headers: API_HEADERS
    });
    targetBranch = repoData.default_branch || "main";
  }

  // 3. Look up existing file SHA if it already exists
  let sha;
  try {
    const { data } = await octokit.request("GET /repos/{owner}/{repo}/contents/{path}", {
      owner,
      repo,
      path: filePath,
      ref: targetBranch,
      headers: API_HEADERS
    });
    sha = data.sha;
  } catch (err) {
    if (err.status !== 404) {
      throw new Error(`File lookup failed (${err.status}): ${err.message}`);
    }
  }

  // 4. Create or update the file in your main repo
  const { data } = await octokit.request("PUT /repos/{owner}/{repo}/contents/{path}", {
    owner,
    repo,
    path: filePath,
    message: commitMessage,
    content: toBase64Utf8(contentString),
    branch: targetBranch,
    ...(sha ? { sha } : {}),
    headers: API_HEADERS
  });

  return data;
}

