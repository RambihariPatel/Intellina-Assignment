const API_BASE = import.meta.env.VITE_API_URL || '';

export function getToken() {
  return localStorage.getItem('gapfinder_token');
}

export function setToken(token) {
  if (token) localStorage.setItem('gapfinder_token', token);
  else localStorage.removeItem('gapfinder_token');
}

export function getGeminiKey() {
  return localStorage.getItem('gapfinder_gemini_key') || '';
}

export function setGeminiKey(key) {
  if (key && key.trim()) localStorage.setItem('gapfinder_gemini_key', key.trim());
  else localStorage.removeItem('gapfinder_gemini_key');
}

export async function apiRequest(path, options = {}) {
  const token = getToken();
  const geminiKey = getGeminiKey();
  const headers = { ...(options.headers || {}) };

  if (!(options.body instanceof FormData) && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  if (geminiKey) {
    headers['X-Gemini-Api-Key'] = geminiKey;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const err = await res.json();
      message = err.detail || message;
    } catch {
      // ignore json parse failure
    }
    throw new Error(message);
  }
  return res.json();
}
