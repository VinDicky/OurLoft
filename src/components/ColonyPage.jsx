import React, { useState } from "react";

const STATUS_OPTIONS = ["Siap Rilis", "Latihan", "Pensiun"];
const FILTER_OPTIONS = ["Semua", "Siap Rilis", "Latihan", "Pensiun"];

function getBadgeClass(status) {
  if (status === "Siap Rilis") return "badge ready";
  if (status === "Pensiun") return "badge retired";
  return "badge training";
}

export default function ColonyPage({
  pigeons,
  sessions = [],
  onAddPigeon,
  onUpdatePigeon,
  onDeletePigeon,
}) {
  const [filter, setFilter] = useState("Semua");
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [detailBird, setDetailBird] = useState(null);

  const [name, setName] = useState("");
  const [ring, setRing] = useState("");
  const [gender, setGender] = useState("Jantan");
  const [bloodline, setBloodline] = useState("");
  const [status, setStatus] = useState("Siap Rilis");
  const [mate, setMate] = useState("-");
  const [sireId, setSireId] = useState("");
  const [damId, setDamId] = useState("");
  const [note, setNote] = useState("");

  const getBirdName = (id) => {
    if (!id) return "-";
    const found = pigeons.find((p) => p.id === Number(id));
    return found ? found.name : "-";
  };

  const normalizeRing = (r) => {
    const clean = (r || "").trim().toLowerCase();
    return !clean || clean === "-" ? null : clean;
  };

  const getBirdFlights = (bird) => {
    const targetName = (bird.name || "").trim().toLowerCase();
    const targetRing = normalizeRing(bird.ring);
    const list = [];

    sessions.forEach((session) => {
      (session.logs || []).forEach((log) => {
        const meta = log.birdsReleasedMeta || [];

        const matchedByMeta = meta.some((m) => {
          const mRing = normalizeRing(m.ring);
          if (targetRing && mRing) return mRing === targetRing;
          if (bird.id && m.id) return m.id === bird.id;
          return (m.name || "").trim().toLowerCase() === targetName;
        });

        const matchedByNameFallback =
          meta.length === 0 &&
          (log.birdsReleased || []).some(
            (b) => b.trim().toLowerCase() === targetName
          );

        if (matchedByMeta || matchedByNameFallback) {
          list.push({
            ...log,
            sessionName: session.name,
            direction: session.direction,
          });
        }
      });
    });

    return list.sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  };

  const resetForm = () => {
    setName("");
    setRing("");
    setGender("Jantan");
    setBloodline("");
    setStatus("Siap Rilis");
    setMate("-");
    setSireId("");
    setDamId("");
    setNote("");
    setEditingId(null);
    setShowForm(false);
  };

  const handleEditClick = (bird) => {
    setEditingId(bird.id);
    setName(bird.name || "");
    setRing(bird.ring === "-" ? "" : bird.ring || "");
    setGender(bird.gender || "Jantan");
    setBloodline(bird.bloodline === "-" ? "" : bird.bloodline || "");
    setStatus(
      STATUS_OPTIONS.includes(bird.status) ? bird.status : "Siap Rilis"
    );
    setMate(bird.mate || "-");
    setSireId(bird.sireId ? String(bird.sireId) : "");
    setDamId(bird.damId ? String(bird.damId) : "");
    setNote(bird.note === "-" ? "" : bird.note || "");
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!name) return;

    const payload = {
      name,
      ring: ring || "-",
      gender,
      bloodline: bloodline || "-",
      status,
      mate: mate || "-",
      sireId: sireId ? Number(sireId) : null,
      damId: damId ? Number(damId) : null,
      note: note || "-",
    };

    if (editingId) {
      onUpdatePigeon(editingId, payload);
    } else {
      onAddPigeon({
        id: Date.now(),
        ...payload,
      });
    }

    resetForm();
  };

  const males = pigeons.filter(
    (p) => p.gender === "Jantan" && p.id !== editingId
  );
  const females = pigeons.filter(
    (p) => p.gender === "Betina" && p.id !== editingId
  );

  const filteredPigeons =
    filter === "Semua" ? pigeons : pigeons.filter((p) => p.status === filter);

  const detailFlights = detailBird ? getBirdFlights(detailBird) : [];
  const farthestFlight = detailFlights.reduce(
    (max, cur) =>
      !max || (Number(cur.distanceKm) || 0) > (Number(max.distanceKm) || 0)
        ? cur
        : max,
    null
  );

  return (
    <section className="page">
      <div className="page-header">
        <h2>Daftar Koloni Merpati ({pigeons.length})</h2>
        <div className="filter-group">
          <button
            className="btn-primary"
            onClick={() => {
              if (showForm) {
                resetForm();
              } else {
                setEditingId(null);
                setShowForm(true);
              }
            }}
          >
            {showForm ? "Tutup Form" : "+ Tambah Merpati"}
          </button>
          {FILTER_OPTIONS.map((st) => (
            <button
              key={st}
              className={filter === st ? "filter-btn active" : "filter-btn"}
              onClick={() => setFilter(st)}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {showForm && (
        <form className="flight-form" onSubmit={handleSubmit}>
          <input
            type="text"
            placeholder="Nama burung (mis: Zeus)"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
          <input
            type="text"
            placeholder="Nomor Ring (mis: ID-2026-010)"
            value={ring}
            onChange={(e) => setRing(e.target.value)}
          />
          <select value={gender} onChange={(e) => setGender(e.target.value)}>
            <option value="Jantan">Jantan</option>
            <option value="Betina">Betina</option>
          </select>
          <input
            type="text"
            placeholder="Trah / Bloodline"
            value={bloodline}
            onChange={(e) => setBloodline(e.target.value)}
          />
          <select value={sireId} onChange={(e) => setSireId(e.target.value)}>
            <option value="">Induk Jantan (Bapak) - Kosong</option>
            {males.map((m) => (
              <option key={m.id} value={m.id}>
                ♂ {m.name} ({m.ring})
              </option>
            ))}
          </select>
          <select value={damId} onChange={(e) => setDamId(e.target.value)}>
            <option value="">Induk Betina (Ibu) - Kosong</option>
            {females.map((f) => (
              <option key={f.id} value={f.id}>
                ♀ {f.name} ({f.ring})
              </option>
            ))}
          </select>
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            {STATUS_OPTIONS.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
          <input
            type="text"
            placeholder="Pasangan"
            value={mate}
            onChange={(e) => setMate(e.target.value)}
          />
          <input
            type="text"
            placeholder="Catatan"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          <div style={{ display: "flex", gap: "0.5rem" }}>
            <button type="submit" className="btn-primary" style={{ flex: 1 }}>
              {editingId ? "Simpan Perubahan" : "Simpan Merpati"}
            </button>
            {editingId && (
              <button
                type="button"
                className="btn-secondary"
                onClick={resetForm}
              >
                Batal
              </button>
            )}
          </div>
        </form>
      )}

      <div className="card-grid">
        {filteredPigeons.map((bird) => {
          const flightCount = getBirdFlights(bird).length;
          const birdStatus = bird.status || "Siap Rilis";
          return (
            <div key={bird.id} className="bird-card">
              <div className="bird-card-header">
                <h3>{bird.name}</h3>
                <span className={getBadgeClass(birdStatus)}>{birdStatus}</span>
              </div>
              <p className="ring-id">Ring: {bird.ring}</p>
              <p>
                <strong>Kelamin:</strong> {bird.gender}
              </p>
              <p>
                <strong>Trah:</strong> {bird.bloodline}
              </p>
              <p>
                <strong>Induk:</strong> ♂ {getBirdName(bird.sireId)} × ♀{" "}
                {getBirdName(bird.damId)}
              </p>
              <p>
                <strong>Pasangan:</strong> {bird.mate}
              </p>
              <p>
                <strong>Total Lepasan:</strong> {flightCount}x
              </p>
              <p className="note">{bird.note}</p>
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  gap: "0.5rem",
                  marginTop: "0.75rem",
                }}
              >
                <button
                  className="btn-primary"
                  style={{ padding: "0.35rem 0.75rem", fontSize: "0.8rem" }}
                  onClick={() => setDetailBird(bird)}
                >
                  Detail
                </button>
                <button
                  className="btn-secondary"
                  style={{ padding: "0.35rem 0.75rem", fontSize: "0.8rem" }}
                  onClick={() => handleEditClick(bird)}
                >
                  Edit
                </button>
                <button
                  className="btn-danger"
                  style={{ marginTop: 0 }}
                  onClick={() => onDeletePigeon(bird.id)}
                >
                  Hapus
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {detailBird && (
        <div className="modal-backdrop" onClick={() => setDetailBird(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="page-header">
              <div>
                <h3>🕊️ Detail & Riwayat: {detailBird.name}</h3>
                <small className="note">
                  Ring: {detailBird.ring} • {detailBird.gender} •{" "}
                  {detailBird.bloodline} • Status:{" "}
                  {detailBird.status || "Siap Rilis"}
                </small>
              </div>
              <button
                className="btn-secondary"
                style={{ padding: "0.35rem 0.75rem" }}
                onClick={() => setDetailBird(null)}
              >
                ✕ Tutup
              </button>
            </div>

            <div className="detail-stats-row">
              <div className="detail-stat-box">
                <small>Total Lepasan</small>
                <strong>{detailFlights.length}x</strong>
              </div>
              <div className="detail-stat-box">
                <small>Jarak Terjauh</small>
                <strong>
                  {farthestFlight ? `${farthestFlight.distanceKm} km` : "-"}
                </strong>
              </div>
              <div className="detail-stat-box">
                <small>Titik Terjauh</small>
                <strong>
                  {farthestFlight ? farthestFlight.releasePoint : "-"}
                </strong>
              </div>
            </div>

            <h4 style={{ margin: "1rem 0 0.5rem" }}>Riwayat Lepasan</h4>
            {detailFlights.length === 0 ? (
              <p className="note">
                Belum ada riwayat lepasan tercatat untuk {detailBird.name} (Ring:{" "}
                {detailBird.ring}).
              </p>
            ) : (
              <div className="detail-flight-list">
                {detailFlights.map((flight) => (
                  <div key={flight.id} className="detail-flight-item">
                    <div
                      className="log-header"
                      style={{ marginBottom: "0.25rem" }}
                    >
                      <strong>
                        {flight.releasePoint} ({flight.distanceKm} km)
                      </strong>
                      <span className="note">{flight.date}</span>
                    </div>
                    <small className="note">
                      Sesi: {flight.sessionName} • Cuaca: {flight.weather}
                    </small>
                    {flight.speedKmh ? (
                      <p
                        className="speed-badge"
                        style={{ marginTop: "0.3rem", fontSize: "0.85rem" }}
                      >
                        ⏱️ {flight.durationMinutes} mnt • 🚀 {flight.speedKmh}{" "}
                        km/jam • Velocity: {flight.speedMpm} m/mnt
                      </p>
                    ) : (
                      <p className="note" style={{ marginTop: "0.25rem" }}>
                        Jam Rilis: {flight.releaseTime || "-"} (belum tercatat
                        sampai)
                      </p>
                    )}
                    {flight.notes && (
                      <p className="note" style={{ marginTop: "0.25rem" }}>
                        {flight.notes}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}