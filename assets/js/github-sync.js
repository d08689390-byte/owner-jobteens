const CFG_KEY = 'jt_gh_sync';

export function getGhConfig() {
  return JSON.parse(localStorage.getItem(CFG_KEY) || '{"owner":"","repo":"jobteens.co.uk","branch":"main","token":""}');
}

export function saveGhConfig(cfg) {
  localStorage.setItem(CFG_KEY, JSON.stringify({
    owner: (cfg.owner || '').trim().replace(/^https?:\/\/github\.com\//i, '').replace(/\/+$/, ''),
    repo: (cfg.repo || '').trim().replace(/^https?:\/\/github\.com\/[^/]+\//i, '').replace(/\.git$/i, '').replace(/\/+$/, ''),
    branch: (cfg.branch || 'main').trim() || 'main',
    token: (cfg.token || '').trim()
  }));
}

export async function publishFileToGitHub(filePath, contentString, commitMessage) {
  const { owner, repo, branch, token } = getGhConfig();
  if (!owner || !repo || !token) {
    throw new Error('Enter your GitHub Username/Org, Repo Name, and Token first.');
  }

  const apiUrl = `https://github.com{owner}/${repo}/contents/${filePath}`;
  const headers = {
    Authorization: `Bearer ${token}`,
    Accept: 'application/vnd.github+json',
    'Content-Type': 'application/json'
  };

  let sha = null;
  const getRes = await fetch(`${apiUrl}?ref=${encodeURIComponent(branch)}`, { headers });
  if (getRes.ok) {
    sha = (await getRes.json()).sha;
  } else if (getRes.status !== 404) {
    throw new Error(`GitHub lookup failed (${getRes.status})`);
  }

  const base64Content = btoa(unescape(encodeURIComponent(contentString)));
  const putRes = await fetch(apiUrl, {
    method: 'PUT',
    headers,
    body: JSON.stringify({
      message: commitMessage,
      content: base64Content,
      branch,
      ...(sha ? { sha } : {})
    })
  });

  if (!putRes.ok) {
    const err = await putRes.json().catch(() => ({}));
    throw new Error(err.message || `GitHub commit failed (${putRes.status})`);
  }
  return await putRes.json();
}
