const WEBAPP_URL = import.meta.env.VITE_SHEETS_WEBAPP_URL || "";
const SESSION_TOKEN_KEY = "ourloft_session_token_v1";

export function isSheetsSyncEnabled() {
  return Boolean(WEBAPP_URL);
}

export function getStoredSessionToken() {
  try {
    return localStorage.getItem(SESSION_TOKEN_KEY) || "";
  } catch {
    return "";
  }
}

export function setStoredSessionToken(token) {
  try {
    if (token) {
      localStorage.setItem(SESSION_TOKEN_KEY, token);
    } else {
      localStorage.removeItem(SESSION_TOKEN_KEY);
    }
  } catch {
    // abaikan error storage
  }
}

export async function loginWithCredentials(username, password) {
  if (!WEBAPP_URL) {
    throw new Error("VITE_SHEETS_WEBAPP_URL belum diatur.");
  }

  const res = await fetch(WEBAPP_URL, {
    method: "POST",
    redirect: "follow",
    headers: {
      "Content-Type": "text/plain;charset=utf-8",
    },
    body: JSON.stringify({
      action: "login",
      username: String(username || "").trim(),
      password: String(password || ""),
    }),
  });

  if (!res.ok) {
    throw new Error(`HTTP ${res.status} saat login`);
  }

  const json = await res.json();
  if (!json.ok || !json.token) {
    throw new Error(json.error || "Username atau password salah.");
  }

  setStoredSessionToken(json.token);
  return json;
}

export async function fetchFromSheets(tokenOverride) {
  if (!WEBAPP_URL) return null;
  const token = tokenOverride ?? getStoredSessionToken();

  const url = new URL(WEBAPP_URL);
  if (token) url.searchParams.set("token", token);
  url.searchParams.set("_t", String(Date.now()));

  const res = await fetch(url.toString(), {
    method: "GET",
    redirect: "follow",
  });

  if (res.status === 401) {
    throw new Error("UNAUTHORIZED");
  }
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} saat mengambil data dari Sheets`);
  }

  const json = await res.json();
  if (!json.ok) {
    if (json.error === "Unauthorized") throw new Error("UNAUTHORIZED");
    throw new Error(json.error || "Gagal membaca snapshot dari Sheets");
  }

  return json.data || null;
}

export async function pushToSheets(snapshot, tokenOverride) {
  if (!WEBAPP_URL) return null;
  const token = tokenOverride ?? getStoredSessionToken();

  const res = await fetch(WEBAPP_URL, {
    method: "POST",
    redirect: "follow",
    headers: {
      "Content-Type": "text/plain;charset=utf-8",
    },
    body: JSON.stringify({
      action: "save",
      token,
      data: {
        homeCoords: snapshot.homeCoords ?? null,
        pigeons: Array.isArray(snapshot.pigeons) ? snapshot.pigeons : [],
        sessions: Array.isArray(snapshot.sessions) ? snapshot.sessions : [],
      },
    }),
  });

  if (res.status === 401) {
    throw new Error("UNAUTHORIZED");
  }
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} saat menyimpan data ke Sheets`);
  }

  const json = await res.json();
  if (!json.ok) {
    if (json.error === "Unauthorized") throw new Error("UNAUTHORIZED");
    throw new Error(json.error || "Gagal menyimpan snapshot ke Sheets");
  }

  return json.result || null;
}