import React, { useCallback, useEffect, useRef, useState } from "react";
import "./App.css";
import Navbar from "./components/Navbar";
import DashboardPage from "./components/DashboardPage";
import ColonyPage from "./components/ColonyPage";
import PedigreePage from "./components/PedigreePage";
import FlightLogPage from "./components/FlightLogPage";
import { pigeons as initialPigeons, initialSessions } from "./data/pigeons";
import {
  isSheetsSyncEnabled,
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

function getHomeCoordsFromStorage() {
  const direct = readLocalJson(STORAGE_KEYS.HOME_COORDS, null);
  if (direct && typeof direct.lat === "number" && typeof direct.lng === "number") {
    return direct;
  }
  // Fallback kalau FlightLogPage menyimpan koordinat kandang di key terpisah
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (!k || !k.toLowerCase().includes("home")) continue;
    const parsed = readLocalJson(k, null);
    if (parsed && typeof parsed.lat === "number" && typeof parsed.lng === "number") {
      return parsed;
    }
  }
  return null;
}

export default function App() {
  const [activePage, setActivePage] = useState("dashboard");

  const [pigeons, setPigeons] = useState(() =>
    readLocalJson(STORAGE_KEYS.PIGEONS, initialPigeons)
  );

  const [sessions, setSessions] = useState(() =>
    readLocalJson(STORAGE_KEYS.SESSIONS, initialSessions)
  );

  const [syncStatus, setSyncStatus] = useState(() =>
    isSheetsSyncEnabled() ? "idle" : "local-only"
  );
  const [lastSyncedAt, setLastSyncedAt] = useState(null);

  const hydratedFromCloudRef = useRef(false);
  const debounceTimerRef = useRef(null);
  const pendingPushRef = useRef(false);
  const isPushingRef = useRef(false);

  // Simpan ke localStorage setiap kali state berubah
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

  const flushPush = useCallback(async () => {
    if (!isSheetsSyncEnabled() || isPushingRef.current) return;
    isPushingRef.current = true;
    setSyncStatus("syncing");

    try {
      const snapshot = {
        homeCoords: getHomeCoordsFromStorage(),
        pigeons,
        sessions,
      };
      const result = await pushToSheets(snapshot);
      pendingPushRef.current = false;
      setLastSyncedAt((result && result.updatedAt) || new Date().toISOString());
      setSyncStatus("synced");
    } catch {
      pendingPushRef.current = true;
      setSyncStatus(navigator.onLine ? "error" : "offline");
    } finally {
      isPushingRef.current = false;
    }
  }, [pigeons, sessions]);

  const pullSnapshot = useCallback(async () => {
    if (!isSheetsSyncEnabled()) {
      hydratedFromCloudRef.current = true;
      return;
    }

    setSyncStatus("syncing");
    try {
      const remote = await fetchFromSheets();
      if (remote) {
        const hasRemotePigeons =
          Array.isArray(remote.pigeons) && remote.pigeons.length > 0;
        const hasRemoteSessions =
          Array.isArray(remote.sessions) && remote.sessions.length > 0;

        if (hasRemotePigeons || hasRemoteSessions) {
          if (Array.isArray(remote.pigeons)) setPigeons(remote.pigeons);
          if (Array.isArray(remote.sessions)) setSessions(remote.sessions);
          if (remote.homeCoords) {
            try {
              localStorage.setItem(
                STORAGE_KEYS.HOME_COORDS,
                JSON.stringify(remote.homeCoords)
              );
            } catch {
              // abaikan error storage
            }
          }
          setLastSyncedAt(remote.updatedAt || new Date().toISOString());
          setSyncStatus("synced");
        } else {
          // Migrasi otomatis 1x: jika Sheets masih kosong, upload data lokal saat ini
          await pushToSheets({
            homeCoords: getHomeCoordsFromStorage(),
            pigeons: readLocalJson(STORAGE_KEYS.PIGEONS, initialPigeons),
            sessions: readLocalJson(STORAGE_KEYS.SESSIONS, initialSessions),
          });
          setLastSyncedAt(new Date().toISOString());
          setSyncStatus("synced");
        }
      }
    } catch {
      setSyncStatus(navigator.onLine ? "error" : "offline");
    } finally {
      hydratedFromCloudRef.current = true;
    }
  }, []);

  // Load awal dari Google Sheets
  useEffect(() => {
    pullSnapshot();
  }, [pullSnapshot]);

  // Auto-sync (debounce 1.2 detik) setiap kali ada perubahan setelah hydrasi awal
  useEffect(() => {
    if (!isSheetsSyncEnabled() || !hydratedFromCloudRef.current) return;

    pendingPushRef.current = true;
    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);

    debounceTimerRef.current = setTimeout(() => {
      flushPush();
    }, 1200);

    return () => {
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    };
  }, [pigeons, sessions, flushPush]);

  // Retry otomatis saat koneksi internet kembali
  useEffect(() => {
    const handleOnline = () => {
      if (pendingPushRef.current) {
        flushPush();
      } else {
        pullSnapshot();
      }
    };
    window.addEventListener("online", handleOnline);
    return () => window.removeEventListener("online", handleOnline);
  }, [flushPush, pullSnapshot]);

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

      <div className="sync-bar" title={lastSyncedAt || ""}>
        <span>Sheets: {syncStatus}</span>
        {isSheetsSyncEnabled() && (
          <button
            type="button"
            onClick={flushPush}
            disabled={syncStatus === "syncing"}
          >
            {syncStatus === "syncing" ? "Menyimpan..." : "Sync Ulang"}
          </button>
        )}
      </div>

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
    </div>
  );
}