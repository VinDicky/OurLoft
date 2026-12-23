const WEBAPP_URL = import.meta.env.VITE_SHEETS_WEBAPP_URL || "";
const SYNC_TOKEN = import.meta.env.VITE_SHEETS_SYNC_TOKEN || "";

export function isSheetsSyncEnabled() {
  return Boolean(WEBAPP_URL);
}

export async function fetchFromSheets() {
  if (!WEBAPP_URL) return null;

  const url = new URL(WEBAPP_URL);
  if (SYNC_TOKEN) url.searchParams.set("token", SYNC_TOKEN);
  url.searchParams.set("_t", String(Date.now())); // hindari cache

  const res = await fetch(url.toString(), {
    method: "GET",
    redirect: "follow",
  });

  if (!res.ok) {
    throw new Error(`HTTP ${res.status} saat mengambil data dari Sheets`);
  }

  const json = await res.json();
  if (!json.ok) {
    throw new Error(json.error || "Gagal membaca snapshot dari Sheets");
  }

  return json.data || null;
}

export async function pushToSheets(snapshot) {
  if (!WEBAPP_URL) return null;

  const res = await fetch(WEBAPP_URL, {
    method: "POST",
    redirect: "follow",
    headers: {
      // text/plain menghindari CORS preflight pada Google Apps Script Web App
      "Content-Type": "text/plain;charset=utf-8",
    },
    body: JSON.stringify({
      action: "save",
      token: SYNC_TOKEN,
      data: {
        homeCoords: snapshot.homeCoords ?? null,
        pigeons: Array.isArray(snapshot.pigeons) ? snapshot.pigeons : [],
        sessions: Array.isArray(snapshot.sessions) ? snapshot.sessions : [],
      },
    }),
  });

  if (!res.ok) {
    throw new Error(`HTTP ${res.status} saat menyimpan data ke Sheets`);
  }

  const json = await res.json();
  if (!json.ok) {
    throw new Error(json.error || "Gagal menyimpan snapshot ke Sheets");
  }

  return json.result || null;
}