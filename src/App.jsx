import React, { useCallback, useEffect, useRef, useState } from "react";
import "./App.css";
import Navbar from "./components/Navbar";
import LoginPage from "./components/LoginPage";
import DashboardPage from "./components/DashboardPage";
import ColonyPage from "./components/ColonyPage";
import PedigreePage from "./components/PedigreePage";
import FlightLogPage from "./components/FlightLogPage";
import { pigeons as initialPigeons, initialSessions } from "./data/pigeons";
import {
  isSheetsSyncEnabled,
  getStoredSessionToken,
  setStoredSessionToken,
  loginWithCredentials,
  fetchFromSheets,
  pushToSheets,
} from "./lib/sheetsSync";

const STORAGE_KEYS = {
  PIGEONS: "ourloft_pigeons",
  SESSIONS: "ourloft_sessions",
  HOME_COORDS: "ourloft_home_coords",
};

function readLocalJson(key, fallback) {
  try {
    const saved = localStorage.getItem(key);
    return saved ? JSON.parse(saved) : fallback;
  } catch {
    return fallback;
  }
}

// Terima format [lat, lng] maupun { lat, lng }, selalu kembalikan [lat, lng]
function normalizeHomeCoords(val) {
  if (Array.isArray(val) && val.length >= 2) {
    const lat = Number(val[0]);
    const lng = Number(val[1]);
    if (Number.isFinite(lat) && Number.isFinite(lng)) return [lat, lng];
  }
  if (val && typeof val === "object") {
    const lat = Number(val.lat);
    const lng = Number(val.lng);
    if (Number.isFinite(lat) && Number.isFinite(lng)) return [lat, lng];
  }
  return null;
}

function getHomeCoordsFromStorage() {
  const direct = normalizeHomeCoords(
    readLocalJson(STORAGE_KEYS.HOME_COORDS, null)
  );
  if (direct) return direct;

  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (!k || !k.toLowerCase().includes("home")) continue;
    const parsed = normalizeHomeCoords(readLocalJson(k, null));
    if (parsed) return parsed;
  }
  return null;
}

export default function App() {
  const [activePage, setActivePage] = useState("dashboard");

  const [sessionToken, setSessionToken] = useState(() =>
    getStoredSessionToken()
  );
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState("");

  const [pigeons, setPigeons] = useState(() =>
    readLocalJson(STORAGE_KEYS.PIGEONS, initialPigeons)
  );

  const [sessions, setSessions] = useState(() =>
    readLocalJson(STORAGE_KEYS.SESSIONS, initialSessions)
  );

  const [homeCoords, setHomeCoords] = useState(() => getHomeCoordsFromStorage());

  const [syncStatus, setSyncStatus] = useState(() =>
    isSheetsSyncEnabled() ? "idle" : "local-only"
  );
  const [lastSyncedAt, setLastSyncedAt] = useState(null);

  const hydratedFromCloudRef = useRef(false);
  const debounceTimerRef = useRef(null);
  const pendingPushRef = useRef(false);
  const isPushingRef = useRef(false);

  const handleUnauthorized = useCallback(() => {
    setStoredSessionToken("");
    setSessionToken("");
    hydratedFromCloudRef.current = false;
    pendingPushRef.current = false;
    setSyncStatus("idle");
    setAuthError("Sesi berakhir atau tidak valid. Silakan login kembali.");
  }, []);

  const handleLogin = useCallback(async (username, password) => {
    setAuthLoading(true);
    setAuthError("");
    try {
      const res = await loginWithCredentials(username, password);
      setSessionToken(res.token);
      hydratedFromCloudRef.current = false;
      return true;
    } catch (err) {
      setAuthError(err?.message || "Username atau password salah.");
      return false;
    } finally {
      setAuthLoading(false);
    }
  }, []);

  const handleLogout = useCallback(() => {
    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    setStoredSessionToken("");
    setSessionToken("");
    hydratedFromCloudRef.current = false;
    pendingPushRef.current = false;
    setSyncStatus("idle");
    setAuthError("");
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.PIGEONS, JSON.stringify(pigeons));
    } catch {
      // abaikan error kuota storage
    }
  }, [pigeons]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.SESSIONS, JSON.stringify(sessions));
    } catch {
      // abaikan error kuota storage
    }
  }, [sessions]);

  useEffect(() => {
    if (!homeCoords) return;
    try {
      localStorage.setItem(STORAGE_KEYS.HOME_COORDS, JSON.stringify(homeCoords));
    } catch {
      // abaikan error kuota storage
    }
  }, [homeCoords]);

  const flushPush = useCallback(async () => {
    if (!isSheetsSyncEnabled() || !sessionToken || isPushingRef.current) return;
    isPushingRef.current = true;
    setSyncStatus("syncing");

    try {
      const latestHomeCoords = getHomeCoordsFromStorage() || homeCoords;
      const snapshot = {
        homeCoords: latestHomeCoords,
        pigeons,
        sessions,
      };
      const result = await pushToSheets(snapshot, sessionToken);
      pendingPushRef.current = false;
      setLastSyncedAt((result && result.updatedAt) || new Date().toISOString());
      setSyncStatus("synced");
    } catch (err) {
      if (err?.message === "UNAUTHORIZED") {
        handleUnauthorized();
        return;
      }
      pendingPushRef.current = true;
      setSyncStatus(navigator.onLine ? "error" : "offline");
    } finally {
      isPushingRef.current = false;
    }
  }, [homeCoords, pigeons, sessions, sessionToken, handleUnauthorized]);

  const pullSnapshot = useCallback(async () => {
    if (!isSheetsSyncEnabled()) {
      hydratedFromCloudRef.current = true;
      return;
    }
    if (!sessionToken) return;

    setSyncStatus("syncing");
    try {
      const remote = await fetchFromSheets(sessionToken);
      if (remote) {
        const hasRemotePigeons =
          Array.isArray(remote.pigeons) && remote.pigeons.length > 0;
        const hasRemoteSessions =
          Array.isArray(remote.sessions) && remote.sessions.length > 0;
        const remoteCoords = normalizeHomeCoords(remote.homeCoords);

        if (hasRemotePigeons || hasRemoteSessions || remoteCoords) {
          if (Array.isArray(remote.pigeons)) setPigeons(remote.pigeons);
          if (Array.isArray(remote.sessions)) setSessions(remote.sessions);
          if (remoteCoords) {
            setHomeCoords(remoteCoords);
            try {
              localStorage.setItem(
                STORAGE_KEYS.HOME_COORDS,
                JSON.stringify(remoteCoords)
              );
            } catch {
              // abaikan error storage
            }
          }
          setLastSyncedAt(remote.updatedAt || new Date().toISOString());
          setSyncStatus("synced");
        } else {
          await pushToSheets(
            {
              homeCoords: getHomeCoordsFromStorage(),
              pigeons: readLocalJson(STORAGE_KEYS.PIGEONS, initialPigeons),
              sessions: readLocalJson(STORAGE_KEYS.SESSIONS, initialSessions),
            },
            sessionToken
          );
          setLastSyncedAt(new Date().toISOString());
          setSyncStatus("synced");
        }
      }
    } catch (err) {
      if (err?.message === "UNAUTHORIZED") {
        handleUnauthorized();
        return;
      }
      setSyncStatus(navigator.onLine ? "error" : "offline");
    } finally {
      hydratedFromCloudRef.current = true;
    }
  }, [sessionToken, handleUnauthorized]);

  useEffect(() => {
    if (isSheetsSyncEnabled() && !sessionToken) return;
    pullSnapshot();
  }, [pullSnapshot, sessionToken]);

  useEffect(() => {
    if (
      !isSheetsSyncEnabled() ||
      !sessionToken ||
      !hydratedFromCloudRef.current
    ) {
      return;
    }

    pendingPushRef.current = true;
    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);

    debounceTimerRef.current = setTimeout(() => {
      flushPush();
    }, 1200);

    return () => {
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    };
  }, [homeCoords, pigeons, sessions, sessionToken, flushPush]);

  useEffect(() => {
    const handleOnline = () => {
      if (!sessionToken) return;
      if (pendingPushRef.current) {
        flushPush();
      } else {
        pullSnapshot();
      }
    };
    window.addEventListener("online", handleOnline);
    return () => window.removeEventListener("online", handleOnline);
  }, [flushPush, pullSnapshot, sessionToken]);

  if (isSheetsSyncEnabled() && !sessionToken) {
    return (
      <LoginPage
        onLogin={handleLogin}
        loading={authLoading}
        errorMessage={authError}
      />
    );
  }

  const allLogs = sessions.flatMap((s) => s.logs || []);

  const handleAddPigeon = (newBird) => setPigeons((prev) => [newBird, ...prev]);
  const handleDeletePigeon = (id) =>
    setPigeons((prev) => prev.filter((p) => p.id !== id));
  const handleUpdatePigeon = (id, updatedData) => {
    setPigeons((prev) =>
      prev.map((p) => (p.id === id ? { ...p, ...updatedData } : p))
    );
  };

  const handleAddSession = (newSession) =>
    setSessions((prev) => [newSession, ...prev]);

  const handleToggleSessionStatus = (sessionId) => {
    setSessions((prev) =>
      prev.map((s) =>
        s.id === sessionId
          ? { ...s, status: s.status === "Aktif" ? "Selesai" : "Aktif" }
          : s
      )
    );
  };

  const handleAddLogToSession = (sessionId, newLog) => {
    setSessions((prev) =>
      prev.map((s) =>
        s.id === sessionId ? { ...s, logs: [newLog, ...(s.logs || [])] } : s
      )
    );
  };

  const handleUpdateLogInSession = (sessionId, logId, updates) => {
    setSessions((prev) =>
      prev.map((s) =>
        s.id === sessionId
          ? {
              ...s,
              logs: (s.logs || []).map((l) =>
                l.id === logId ? { ...l, ...updates } : l
              ),
            }
          : s
      )
    );
  };

  const handleDeleteLogFromSession = (sessionId, logId) => {
    setSessions((prev) =>
      prev.map((s) =>
        s.id === sessionId
          ? { ...s, logs: (s.logs || []).filter((l) => l.id !== logId) }
          : s
      )
    );
  };

  return (
    <div className="app-container">
      <Navbar activePage={activePage} setActivePage={setActivePage} />

      <main className="main-content">
        {activePage === "dashboard" && (
          <DashboardPage
            pigeons={pigeons}
            flightLogs={allLogs}
            onNavigate={setActivePage}
          />
        )}
        {activePage === "colony" && (
          <ColonyPage
            pigeons={pigeons}
            sessions={sessions}
            onAddPigeon={handleAddPigeon}
            onUpdatePigeon={handleUpdatePigeon}
            onDeletePigeon={handleDeletePigeon}
          />
        )}
        {activePage === "pedigree" && <PedigreePage pigeons={pigeons} />}
        {activePage === "flights" && (
          <FlightLogPage
            pigeons={pigeons}
            sessions={sessions}
            onAddSession={handleAddSession}
            onToggleSessionStatus={handleToggleSessionStatus}
            onAddLogToSession={handleAddLogToSession}
            onDeleteLogFromSession={handleDeleteLogFromSession}
            onUpdateLogInSession={handleUpdateLogInSession}
          />
        )}
      </main>

      {isSheetsSyncEnabled() && (
        <div
          className={`sync-pill sync-pill--${syncStatus}`}
          role="status"
          aria-live="polite"
          title={lastSyncedAt ? `Terakhir sync: ${lastSyncedAt}` : undefined}
        >
          <span className="sync-pill__dot" aria-hidden="true" />
          <span className="sync-pill__label">
            {syncStatus === "syncing" && "Menyinkronkan"}
            {syncStatus === "synced" && "Sheets Synced"}
            {syncStatus === "offline" && "Offline Cache"}
            {syncStatus === "error" && "Sync Gagal"}
            {syncStatus === "idle" && "Siap Sync"}
          </span>
          {lastSyncedAt && (
            <span className="sync-pill__time">
              {new Date(lastSyncedAt).toLocaleTimeString("id-ID", {
                hour: "2-digit",
                minute: "2-digit",
              })}
            </span>
          )}
          <button
            type="button"
            className="sync-pill__btn"
            onClick={flushPush}
            disabled={syncStatus === "syncing"}
            title="Sinkronkan ulang ke Google Sheets"
            aria-label="Sinkronkan ulang ke Google Sheets"
          >
            <svg
              className={syncStatus === "syncing" ? "is-spinning" : ""}
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
              <path d="M3 3v5h5" />
              <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" />
              <path d="M16 16h5v5" />
            </svg>
          </button>
          <button
            type="button"
            className="sync-pill__btn"
            onClick={handleLogout}
            title="Keluar dari sesi loft"
            aria-label="Keluar dari sesi loft"
          >
            Logout
          </button>
        </div>
      )}
    </div>
  );
}