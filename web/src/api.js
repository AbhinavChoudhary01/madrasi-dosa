// Address of the back end.
// Leave VITE_API_URL empty when the pages and the server share one address.
// When the pages are on Vercel and the server is on Render, set VITE_API_URL to the Render address
// (for example https://madrasi-dosa-api.onrender.com) while building the pages.
export const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');

export function apiUrl(path) {
  return API_BASE + path;
}

// Small wrapper around fetch. Sends JSON and turns error responses into Error objects.
export async function request(path, { method = 'GET', body, token } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers['x-admin-token'] = token;

  const res = await fetch(apiUrl(path), {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || 'Something went wrong. Try again.');
    err.status = res.status;
    throw err;
  }
  return data;
}
