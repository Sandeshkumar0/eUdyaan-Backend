const key = "eudyaan.web.token";
let token = sessionStorage.getItem(key);

export function setToken(value) {
  token = value;
  if (value) sessionStorage.setItem(key, value);
  else sessionStorage.removeItem(key);
}

export const hasSession = () => Boolean(token);

export async function api(path, { method = "GET", body, signal } = {}) {
  const headers = { Accept: "application/json" };
  if (token) headers.Authorization = "Bearer " + token;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  let response;
  try {
    response = await fetch("/api" + path, {
      method, headers, body: body === undefined ? undefined : JSON.stringify(body),
      signal, cache: "no-store",
    });
  } catch (error) {
    if (error.name === "AbortError") throw error;
    throw new Error("Unable to reach eUdyaan. Check your connection and try again.");
  }
  const result = await response.json().catch(() => null);
  if (!response.ok || !result?.success) {
    const error = new Error(result?.message || "The request could not be completed. Try again.");
    error.status = response.status;
    throw error;
  }
  return result.data;
}
