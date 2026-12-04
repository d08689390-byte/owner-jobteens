// assets/js/github-sync.js
const CFG_KEY = 'jt_gh_sync';

export function getGhConfig() {
  return JSON.parse(localStorage.getItem(CFG_KEY) || '{"owner":"","repo":"","branch":"main","token":""}');
}

export function saveGhConfig(cfg) {
  localStorage.setItem(CFG_KEY, JSON.stringify(cfg));
}

export async function publishFileToGitHub(filePath, contentString, commitMessage) {
  const { owner, repo, branch, token } = getGhConfig();
  if (!owner || !repo || !token) {
    throw new Error('Please enter your GitHub Username/Org, Repo Name, and Token first.');
  }

  const apiUrl = `https://github.com{owner}/${repo}/contents/${filePath}`;
  const headers = {
    Authorization: `Bearer ${token}`,
    Accept: 'application/vnd.github+json',
    'Content-Type': 'application/json'
  };

  // 1. Fetch the current file's SHA (required by GitHub API to overwrite an existing file)
  let sha = null;
  const getRes = await fetch(`${apiUrl}?ref=${encodeURIComponent(branch || 'main')}`, { headers });
  if (getRes.ok) {
    const existing = await getRes.json();
    sha = existing.sha;
  } else if (getRes.status !== 404) {
    throw new Error(`GitHub lookup failed (${getRes.status})`);
  }

  // 2. Base64-encode UTF-8 string safely (handles £ and emojis)
  const base64Content = btoa(unescape(encodeURIComponent(contentString)));

  // 3. Commit the updated file directly to the repo
  const putRes = await fetch(apiUrl, {
    method: 'PUT',
    headers,
    body: JSON.stringify({
      message: commitMessage,
      content: base64Content,
      branch: branch || 'main',
      ...(sha ? { sha } : {})
    })
  });

  if (!putRes.ok) {
    const err = await putRes.json().catch(() => ({}));
    throw new Error(err.message || `GitHub commit failed (${putRes.status})`);
  }

  return await putRes.json();
}
