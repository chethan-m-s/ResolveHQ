/**
 * Shared API helper for ResolveHQ.
 *
 * Security note for this learning MVP:
 * The JWT access token is stored in browser localStorage for simplicity.
 * In a production application, localStorage is vulnerable to XSS if any script
 * is injected into the page; HttpOnly, Secure, SameSite cookies are preferred.
 */

const TOKEN_STORAGE_KEY = "resolvehq_access_token";
const USER_STORAGE_KEY = "resolvehq_user";

export function getToken() {
  return localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function setSession(token, user) {
  localStorage.setItem(TOKEN_STORAGE_KEY, token);
  if (user) {
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
  }
}

export function getCachedUser() {
  const raw = localStorage.getItem(USER_STORAGE_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function clearSession() {
  localStorage.removeItem(TOKEN_STORAGE_KEY);
  localStorage.removeItem(USER_STORAGE_KEY);
}

function extractErrorMessage(data, fallbackStatus) {
  if (!data) {
    return `Request failed with status ${fallbackStatus}.`;
  }
  if (typeof data.detail === "string") {
    return data.detail;
  }
  if (Array.isArray(data.detail) && data.detail.length > 0) {
    return data.detail
      .map((err) => {
        const field = Array.isArray(err.loc) ? err.loc[err.loc.length - 1] : "field";
        return `${field}: ${err.msg}`;
      })
      .join(" ");
  }
  return `Request failed with status ${fallbackStatus}.`;
}

export async function apiRequest(path, options = {}) {
  const { auth = true, body, headers = {}, ...rest } = options;
  const requestHeaders = { ...headers };

  if (body !== undefined) {
    requestHeaders["Content-Type"] = "application/json";
  }

  if (auth) {
    const token = getToken();
    if (!token) {
      clearSession();
      window.location.href = "/";
      throw new Error("Authentication required.");
    }
    requestHeaders["Authorization"] = `Bearer ${token}`;
  }

  const response = await fetch(path, {
    ...rest,
    headers: requestHeaders,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  if (response.status === 401 && auth) {
    clearSession();
    window.location.href = "/";
    throw new Error("Session expired. Please log in again.");
  }

  if (response.status === 204) {
    return null;
  }

  let data = null;
  const contentType = response.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    data = await response.json();
  }

  if (!response.ok) {
    throw new Error(extractErrorMessage(data, response.status));
  }

  return data;
}
