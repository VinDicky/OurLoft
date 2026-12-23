import React, { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

const DEFAULT_LOFT_COORDS = [-7.7829, 110.3752];

function normalizeCoords(raw) {
  if (Array.isArray(raw) && raw.length >= 2) {
    const lat = Number(raw[0]);
    const lng = Number(raw[1]);
    if (Number.isFinite(lat) && Number.isFinite(lng)) return [lat, lng];
  }
  if (raw && typeof raw === "object") {
    const lat = Number(raw.lat);
    const lng = Number(raw.lng);
    if (Number.isFinite(lat) && Number.isFinite(lng)) return [lat, lng];
  }
  return null;
}

function readSavedHomeCoords() {
  try {
    const saved = localStorage.getItem("ourloft_home_coords");
    if (!saved) return DEFAULT_LOFT_COORDS;
    return normalizeCoords(JSON.parse(saved)) || DEFAULT_LOFT_COORDS;
  } catch {
    return DEFAULT_LOFT_COORDS;
  }
}

function calculateDistanceKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return +(R * c).toFixed(2);
}

function getCurrentTimeHHMMSS() {
  const now = new Date();
  return now.toTimeString().slice(0, 8);
}

function calculateDurationMinutes(startStr, endStr) {
  if (!startStr || !endStr) return null;
  const parseToSeconds = (str) => {
    const parts = str.split(":").map(Number);
    const h = parts[0] || 0;
    const m = parts[1] || 0;
    const s = parts[2] || 0;
    return h * 3600 + m * 60 + s;
  };

  let diffSec = parseToSeconds(endStr) - parseToSeconds(startStr);
  if (diffSec < 0) diffSec += 24 * 3600;
  return +(diffSec / 60).toFixed(2);
}

export default function FlightLogPage({
  pigeons = [],
  sessions,
  onAddSession,
  onToggleSessionStatus,
  onAddLogToSession,
  onDeleteLogFromSession,
  onUpdateLogInSession,
}) {
  const [activeSessionId, setActiveSessionId] = useState(
    sessions.length > 0 ? sessions[0].id : null
  );
  const [showNewSession, setShowNewSession] = useState(false);
  const [newSessionName, setNewSessionName] = useState("");
  const [newSessionDir, setNewSessionDir] = useState("");

  const [homeCoords, setHomeCoords] = useState(() => readSavedHomeCoords());
  const [isEditingHome, setIsEditingHome] = useState(false);

  const [releaseCoords, setReleaseCoords] = useState(null);
  const [releasePoint, setReleasePoint] = useState("");
  const [distanceKm, setDistanceKm] = useState("");
  const [releaseTime, setReleaseTime] = useState(getCurrentTimeHHMMSS());
  const [isManualTime, setIsManualTime] = useState(false);
  const [weather, setWeather] = useState("Cerah");
  const [selectedBirds, setSelectedBirds] = useState([]);
  const [birdDropdownOpen, setBirdDropdownOpen] = useState(false);
  const [notes, setNotes] = useState("");
  const [gpsLoading, setGpsLoading] = useState(false);

  const [arrivalInputs, setArrivalInputs] = useState({});

  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const homeMarkerRef = useRef(null);
  const releaseMarkerRef = useRef(null);
  const lineRef = useRef(null);
  const birdDropdownRef = useRef(null);
  const hasCenteredCloudCoordsRef = useRef(false);
  const lastCoordsKeyRef = useRef(homeCoords.join(","));

  const activeSession = sessions.find((s) => s.id === activeSessionId);

  const estimatedMinutes =
    distanceKm && Number(distanceKm) > 0
      ? Math.round((Number(distanceKm) / 60) * 60)
      : null;

  useEffect(() => {
    if (isManualTime) return;
    const timer = setInterval(() => {
      setReleaseTime(getCurrentTimeHHMMSS());
    }, 1000);
    return () => clearInterval(timer);
  }, [isManualTime]);

  useEffect(() => {
    try {
      localStorage.setItem("ourloft_home_coords", JSON.stringify(homeCoords));
    } catch {
      // abaikan error kuota storage
    }
  }, [homeCoords]);

  useEffect(() => {
    const syncFromStorage = () => {
      const next = readSavedHomeCoords();
      setHomeCoords((prev) =>
        prev[0] === next[0] && prev[1] === next[1] ? prev : next
      );
    };

    const handleVisibility = () => {
      if (document.visibilityState === "visible") syncFromStorage();
    };

    window.addEventListener("storage", syncFromStorage);
    document.addEventListener("visibilitychange", handleVisibility);

    const poll = setInterval(syncFromStorage, 1500);
    const stopPoll = setTimeout(() => clearInterval(poll), 12000);

    return () => {
      window.removeEventListener("storage", syncFromStorage);
      document.removeEventListener("visibilitychange", handleVisibility);
      clearInterval(poll);
      clearTimeout(stopPoll);
    };
  }, []);

  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (
        birdDropdownRef.current &&
        !birdDropdownRef.current.contains(e.target)
      ) {
        setBirdDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  const updateLineAndDistance = (map, home, rel) => {
    if (!home || !rel) return;
    const dist = calculateDistanceKm(home[0], home[1], rel[0], rel[1]);
    setDistanceKm(dist);

    if (lineRef.current) map.removeLayer(lineRef.current);
    lineRef.current = L.polyline([home, rel], {
      color: "#f59e0b",
      weight: 3,
      dashArray: "6, 6",
    }).addTo(map);
  };

  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    const initialCoords = readSavedHomeCoords();
    const map = L.map(mapContainerRef.current).setView(initialCoords, 13);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
    }).addTo(map);

    mapInstanceRef.current = map;

    return () => {
      map.remove();
      mapInstanceRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    const coordsKey = `${homeCoords[0]},${homeCoords[1]}`;
    if (lastCoordsKeyRef.current !== coordsKey) {
      lastCoordsKeyRef.current = coordsKey;
      if (!hasCenteredCloudCoordsRef.current && !isEditingHome) {
        map.setView(homeCoords, map.getZoom() || 13);
        hasCenteredCloudCoordsRef.current = true;
      }
    }

    if (homeMarkerRef.current) map.removeLayer(homeMarkerRef.current);
    const homeIcon = L.divIcon({
      className: "custom-pin home-pin",
      html: `<div class="pin-circle home">🏠</div>`,
      iconSize: [28, 28],
      iconAnchor: [14, 14],
    });
    homeMarkerRef.current = L.marker(homeCoords, {
      icon: homeIcon,
      draggable: isEditingHome,
    })
      .addTo(map)
      .bindPopup(
        isEditingHome
          ? "Geser pin ini untuk ubah Titik Pulang"
          : "Titik Pulang (Terkunci)"
      );

    if (isEditingHome) {
      homeMarkerRef.current.on("dragend", (e) => {
        const { lat, lng } = e.target.getLatLng();
        hasCenteredCloudCoordsRef.current = true;
        setHomeCoords([lat, lng]);
      });
    }

    if (releaseCoords) {
      if (releaseMarkerRef.current) map.removeLayer(releaseMarkerRef.current);
      const releaseIcon = L.divIcon({
        className: "custom-pin release-pin",
        html: `<div class="pin-circle release">📍</div>`,
        iconSize: [28, 28],
        iconAnchor: [14, 24],
      });
      releaseMarkerRef.current = L.marker(releaseCoords, {
        icon: releaseIcon,
        draggable: true,
      })
        .addTo(map)
        .bindPopup("Titik Rilis (Bisa ditarik/geser)");

      releaseMarkerRef.current.on("dragend", (e) => {
        const { lat, lng } = e.target.getLatLng();
        setReleaseCoords([lat, lng]);
      });

      updateLineAndDistance(map, homeCoords, releaseCoords);
    }

    map.off("click");
    map.on("click", (e) => {
      const { lat, lng } = e.latlng;
      if (isEditingHome) {
        hasCenteredCloudCoordsRef.current = true;
        setHomeCoords([lat, lng]);
      } else {
        setReleaseCoords([lat, lng]);
      }
    });
  }, [homeCoords, releaseCoords, isEditingHome]);

  const toggleBirdSelection = (birdName) => {
    setSelectedBirds((prev) =>
      prev.includes(birdName)
        ? prev.filter((item) => item !== birdName)
        : [...prev, birdName]
    );
  };

  const handleSelectAllBirds = () => {
    setSelectedBirds(pigeons.map((p) => p.name));
  };

  const handleUseGPS = () => {
    if (!navigator.geolocation) {
      alert("Browser kamu tidak mendukung GPS.");
      return;
    }
    setGpsLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = [pos.coords.latitude, pos.coords.longitude];
        setReleaseCoords(coords);
        if (mapInstanceRef.current) {
          mapInstanceRef.current.setView(coords, 12);
        }
        setGpsLoading(false);
      },
      () => {
        alert("Gagal mengambil GPS. Pastikan izin lokasi diaktifkan.");
        setGpsLoading(false);
      },
      { enableHighAccuracy: true }
    );
  };

  const handleCreateSession = (e) => {
    e.preventDefault();
    if (!newSessionName) return;
    const newId = Date.now();
    onAddSession({
      id: newId,
      name: newSessionName,
      direction: newSessionDir || "-",
      status: "Aktif",
      logs: [],
    });
    setActiveSessionId(newId);
    setNewSessionName("");
    setNewSessionDir("");
    setShowNewSession(false);
  };

  const handleAddLog = (e) => {
    e.preventDefault();
    if (!activeSession || !releasePoint || !distanceKm) return;

    const selectedBirdObjects = pigeons.filter((p) =>
      selectedBirds.includes(p.name)
    );

    onAddLogToSession(activeSession.id, {
      id: Date.now(),
      date: new Date().toISOString().split("T")[0],
      releasePoint,
      distanceKm: Number(distanceKm),
      releaseTime: releaseTime || getCurrentTimeHHMMSS(),
      arrivalTime: null,
      durationMinutes: null,
      speedKmh: null,
      speedMpm: null,
      birdsReleased: selectedBirds,
      birdsReleasedMeta: selectedBirdObjects.map((b) => ({
        id: b.id,
        name: b.name,
        ring: b.ring || "-",
      })),
      weather,
      notes,
    });

    setReleasePoint("");
    setDistanceKm("");
    setReleaseCoords(null);
    setSelectedBirds([]);
    setBirdDropdownOpen(false);
    setNotes("");
    setIsManualTime(false);
    setReleaseTime(getCurrentTimeHHMMSS());

    if (releaseMarkerRef.current && mapInstanceRef.current) {
      mapInstanceRef.current.removeLayer(releaseMarkerRef.current);
      releaseMarkerRef.current = null;
    }
    if (lineRef.current && mapInstanceRef.current) {
      mapInstanceRef.current.removeLayer(lineRef.current);
      lineRef.current = null;
    }
  };

  const handleRecordArrival = (log, timeStr) => {
    const finalTime = timeStr || getCurrentTimeHHMMSS();
    const duration = calculateDurationMinutes(log.releaseTime, finalTime);
    if (duration === null || duration <= 0) {
      alert("Jam sampai harus lebih besar dari jam rilis.");
      return;
    }
    const speedKmh = +(log.distanceKm / (duration / 60)).toFixed(2);
    const speedMpm = +((log.distanceKm * 1000) / duration).toFixed(1);

    onUpdateLogInSession(activeSession.id, log.id, {
      arrivalTime: finalTime,
      durationMinutes: duration,
      speedKmh,
      speedMpm,
    });
  };

  return (
    <section className="page">
      <div className="page-header">
        <h2>Sesi Latihan & Peta Rilis</h2>
        <button
          className="btn-primary"
          onClick={() => setShowNewSession(!showNewSession)}
        >
          {showNewSession ? "Tutup" : "+ Buat Sesi Baru"}
        </button>
      </div>

      {showNewSession && (
        <form className="flight-form" onSubmit={handleCreateSession}>
          <input
            type="text"
            placeholder="Nama Sesi (mis: Sesi 2 - Jalur Barat)"
            value={newSessionName}
            onChange={(e) => setNewSessionName(e.target.value)}
            required
          />
          <input
            type="text"
            placeholder="Arah / Rute (mis: Barat - Wates - Purworejo)"
            value={newSessionDir}
            onChange={(e) => setNewSessionDir(e.target.value)}
          />
          <button type="submit" className="btn-primary">
            Simpan Sesi
          </button>
        </form>
      )}

      <div className="session-tabs">
        {sessions.map((ses) => (
          <button
            key={ses.id}
            className={`session-tab ${ses.id === activeSessionId ? "active" : ""}`}
            onClick={() => setActiveSessionId(ses.id)}
          >
            {ses.name}{" "}
            <span
              className={`badge-mini ${
                ses.status === "Selesai" ? "done" : "active"
              }`}
            >
              {ses.status}
            </span>
          </button>
        ))}
      </div>

      {activeSession && (
        <div className="session-header-bar">
          <div>
            <h3>{activeSession.name}</h3>
            <small className="note">Arah: {activeSession.direction}</small>
          </div>
          <button
            className="btn-secondary"
            onClick={() => onToggleSessionStatus(activeSession.id)}
          >
            Tandai {activeSession.status === "Aktif" ? "Selesai" : "Aktif Lagi"}
          </button>
        </div>
      )}

      <div className="map-toolbar">
        <button
          type="button"
          className={isEditingHome ? "btn-primary" : "btn-secondary"}
          onClick={() => setIsEditingHome(!isEditingHome)}
        >
          {isEditingHome ? "✅ Kunci Titik Pulang" : "✏️ Edit Titik Pulang (Kandang)"}
        </button>
        <button
          type="button"
          className="btn-secondary"
          onClick={handleUseGPS}
          disabled={gpsLoading || isEditingHome}
        >
          {gpsLoading ? "Mengambil GPS..." : "📡 Ambil Titik Rilis dari GPS"}
        </button>
        <span className="note">
          {isEditingHome
            ? "Mode Edit: Klik peta atau geser ikon 🏠 untuk ubah titik kandang."
            : "Klik peta atau tarik/geser ikon 📍 untuk atur titik rilis."}
        </span>
      </div>

      <div ref={mapContainerRef} className="map-box" />

      {activeSession && activeSession.status === "Aktif" && (
        <>
          <form className="flight-form" onSubmit={handleAddLog}>
            <input
              type="text"
              placeholder="Nama Titik Rilis (mis: Wates)"
              value={releasePoint}
              onChange={(e) => setReleasePoint(e.target.value)}
              required
            />
            <input
              type="number"
              step="0.01"
              placeholder="Jarak otomatis (km)"
              value={distanceKm}
              onChange={(e) => setDistanceKm(e.target.value)}
              required
            />

            <div className="live-time-wrapper">
              <input
                type="time"
                step="1"
                title="Jam Rilis (Live)"
                value={releaseTime}
                onChange={(e) => {
                  setIsManualTime(true);
                  setReleaseTime(e.target.value);
                }}
                required
              />
              {isManualTime ? (
                <button
                  type="button"
                  className="btn-live-toggle"
                  onClick={() => {
                    setIsManualTime(false);
                    setReleaseTime(getCurrentTimeHHMMSS());
                  }}
                >
                  ↺ Live
                </button>
              ) : (
                <span className="live-indicator" title="Mengikuti jam asli">
                  ● LIVE
                </span>
              )}
            </div>

            <div className="multi-select-box" ref={birdDropdownRef}>
              <button
                type="button"
                className="multi-select-trigger"
                onClick={() => setBirdDropdownOpen((prev) => !prev)}
              >
                {selectedBirds.length > 0
                  ? `${selectedBirds.length} merpati dipilih`
                  : "Pilih burung (bisa lebih dari 1)"}
                <span>{birdDropdownOpen ? "▲" : "▼"}</span>
              </button>

              {birdDropdownOpen && (
                <div className="multi-select-menu">
                  <div className="multi-select-actions">
                    <button
                      type="button"
                      className="multi-select-action-btn"
                      onClick={handleSelectAllBirds}
                    >
                      Pilih Semua
                    </button>
                    <button
                      type="button"
                      className="multi-select-action-btn"
                      onClick={() => setSelectedBirds([])}
                    >
                      Reset
                    </button>
                  </div>

                  {pigeons.length === 0 ? (
                    <div className="multi-select-empty">
                      Belum ada data merpati di koloni.
                    </div>
                  ) : (
                    pigeons.map((bird) => {
                      const checked = selectedBirds.includes(bird.name);
                      return (
                        <label
                          key={bird.id}
                          className={`multi-select-option ${
                            checked ? "selected" : ""
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleBirdSelection(bird.name)}
                          />
                          <span>
                            <strong>{bird.name}</strong>{" "}
                            <small>({bird.ring || "-"})</small>
                          </span>
                        </label>
                      );
                    })
                  )}
                </div>
              )}

              {selectedBirds.length > 0 && (
                <div className="selected-birds-chips">
                  {selectedBirds.map((birdName) => (
                    <span key={birdName} className="bird-chip">
                      {birdName}
                      <button
                        type="button"
                        onClick={() => toggleBirdSelection(birdName)}
                        aria-label={`Hapus ${birdName}`}
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            <select value={weather} onChange={(e) => setWeather(e.target.value)}>
              <option value="Cerah">Cerah</option>
              <option value="Cerah Berawan">Cerah Berawan</option>
              <option value="Angin Kencang">Angin Kencang</option>
              <option value="Mendung">Mendung</option>
            </select>
            <input
              type="text"
              placeholder="Catatan kondisi"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
            <button type="submit" className="btn-primary">
              + Mulai Lepas ke {activeSession.name}
            </button>
          </form>

          {estimatedMinutes !== null && (
            <div className="speed-preview">
              Estimasi waktu tempuh (rata-rata 60 km/jam):{" "}
              <strong>± {estimatedMinutes} menit</strong> ({distanceKm} km)
            </div>
          )}
        </>
      )}

      <div className="log-list">
        {activeSession?.logs.length === 0 && (
          <p className="note">Belum ada lepasan di sesi ini.</p>
        )}
        {activeSession?.logs.map((log) => (
          <div key={log.id} className="log-card">
            <div className="log-header">
              <h3>
                {log.releasePoint} ({log.distanceKm} km)
              </h3>
              <span>
                {log.date} • {log.weather}
              </span>
            </div>
            <p className="note">
              <strong>Jam Rilis:</strong> {log.releaseTime || "-"}
              {log.arrivalTime && ` → Sampai: ${log.arrivalTime}`}
            </p>

            {log.speedKmh ? (
              <p className="speed-badge">
                ⏱️ {log.durationMinutes} menit • 🚀 {log.speedKmh} km/jam •{" "}
                Velocity: {log.speedMpm} m/mnt
              </p>
            ) : (
              <div className="arrival-box">
                <input
                  type="time"
                  step="1"
                  value={arrivalInputs[log.id] || getCurrentTimeHHMMSS()}
                  onChange={(e) =>
                    setArrivalInputs((prev) => ({
                      ...prev,
                      [log.id]: e.target.value,
                    }))
                  }
                />
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() =>
                    handleRecordArrival(log, arrivalInputs[log.id])
                  }
                >
                  🏁 Catat Sampai
                </button>
              </div>
            )}

            <p>
              <strong>Burung:</strong>{" "}
              {log.birdsReleasedMeta?.length
                ? log.birdsReleasedMeta
                    .map((b) =>
                      b.ring && b.ring !== "-" ? `${b.name} (${b.ring})` : b.name
                    )
                    .join(", ")
                : log.birdsReleased.join(", ") || "-"}
            </p>
            <p className="note">{log.notes}</p>
            <button
              className="btn-danger"
              onClick={() => onDeleteLogFromSession(activeSession.id, log.id)}
            >
              Hapus Log
            </button>
          </div>
        ))}
      </div>
    </section>
  );
}