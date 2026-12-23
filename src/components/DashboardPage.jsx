import React from "react";

const formatDate = (date) => {
  if (!date) return "Tanggal tidak tersedia";

  const parsedDate = new Date(`${date}T00:00:00`);
  if (Number.isNaN(parsedDate.getTime())) return date;

  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(parsedDate);
};

export default function DashboardPage({ pigeons, flightLogs, onNavigate }) {
  const totalBirds = pigeons.length;
  const readyBirds = pigeons.filter((bird) => bird.status === "Siap Rilis");
  const trainingBirds = pigeons.filter((bird) => bird.status === "Latihan");
  const readyCount = readyBirds.length;
  const readiness = totalBirds ? Math.round((readyCount / totalBirds) * 100) : 0;
  const totalDistance = flightLogs.reduce(
    (total, flight) => total + (Number(flight.distanceKm) || 0),
    0,
  );
  const recentFlights = flightLogs.slice(0, 3);

  return (
    <section className="page dashboard-page">
      <header className="dashboard-hero">
        <div className="dashboard-hero-copy">
          <span className="dashboard-eyebrow">Pusat kendali OurLoft</span>
          <h1>Koloni sehat, penerbangan terpantau.</h1>
          <p>
            Pantau kesiapan merpati dan catatan latihan dari satu tempat.
            Semua data koloni Anda tersimpan di perangkat ini.
          </p>
          <div className="hero-actions">
            <button
              className="btn-primary"
              onClick={() => onNavigate("flights")}
            >
              <span aria-hidden="true">＋</span> Catat rilis baru
            </button>
            <button
              className="btn-secondary"
              onClick={() => onNavigate("colony")}
            >
              Kelola koloni <span aria-hidden="true">→</span>
            </button>
          </div>
        </div>
        <div className="dashboard-hero-mark" aria-hidden="true">
          <span>🕊️</span>
          <small>TERBANG · PULANG · BERKEMBANG</small>
        </div>
        <div className="dashboard-hero-footer">
          <span>Ringkasan koloni Anda</span>
          <span>Data tersimpan otomatis di perangkat ini</span>
        </div>
      </header>

      <div className="dashboard-stats" aria-label="Statistik koloni">
        <article className="dashboard-stat-card">
          <span className="dashboard-stat-icon" aria-hidden="true">🪶</span>
          <div>
            <p>Total koloni</p>
            <strong>{totalBirds}</strong>
            <small>ekor terdaftar</small>
          </div>
          <button onClick={() => onNavigate("colony")} aria-label="Lihat koloni">
            →
          </button>
        </article>
        <article className="dashboard-stat-card">
          <span className="dashboard-stat-icon" aria-hidden="true">✦</span>
          <div>
            <p>Siap rilis</p>
            <strong>{readyCount}</strong>
            <small>dari {totalBirds} ekor</small>
          </div>
          <button onClick={() => onNavigate("colony")} aria-label="Lihat kesiapan koloni">
            →
          </button>
        </article>
        <article className="dashboard-stat-card">
          <span className="dashboard-stat-icon" aria-hidden="true">⌁</span>
          <div>
            <p>Total penerbangan</p>
            <strong>{flightLogs.length}</strong>
            <small>catatan latihan</small>
          </div>
          <button onClick={() => onNavigate("flights")} aria-label="Lihat log latihan">
            →
          </button>
        </article>
        <article className="dashboard-stat-card">
          <span className="dashboard-stat-icon" aria-hidden="true">↗</span>
          <div>
            <p>Jarak tercatat</p>
            <strong>{totalDistance.toLocaleString("id-ID")}</strong>
            <small>kilometer total</small>
          </div>
          <button onClick={() => onNavigate("flights")} aria-label="Lihat jarak penerbangan">
            →
          </button>
        </article>
      </div>

      <div className="dashboard-content-grid">
        <section className="dashboard-panel dashboard-activity">
          <div className="dashboard-panel-heading">
            <div>
              <span className="dashboard-eyebrow">Jejak perjalanan</span>
              <h2>Rilis terbaru</h2>
            </div>
            <button
              className="dashboard-text-button"
              onClick={() => onNavigate("flights")}
            >
              Semua log <span aria-hidden="true">→</span>
            </button>
          </div>

          {recentFlights.length ? (
            <div className="dashboard-flight-list">
              {recentFlights.map((flight) => (
                <article className="dashboard-flight-item" key={flight.id}>
                  <span className="dashboard-flight-icon" aria-hidden="true">⌖</span>
                  <div className="dashboard-flight-details">
                    <h3>{flight.releasePoint || "Titik rilis"}</h3>
                    <p>
                      {formatDate(flight.date)}
                      <span aria-hidden="true"> · </span>
                      {flight.birdsReleased?.length || 0} merpati
                    </p>
                  </div>
                  <strong>{Number(flight.distanceKm) || 0} <small>km</small></strong>
                </article>
              ))}
            </div>
          ) : (
            <div className="dashboard-empty-state">
              <span aria-hidden="true">🕊️</span>
              <h3>Belum ada catatan penerbangan</h3>
              <p>Mulai dokumentasikan latihan pertama koloni Anda.</p>
              <button
                className="btn-secondary"
                onClick={() => onNavigate("flights")}
              >
                Buat catatan pertama
              </button>
            </div>
          )}
        </section>

        <section className="dashboard-panel dashboard-readiness">
          <div className="dashboard-panel-heading">
            <div>
              <span className="dashboard-eyebrow">Persiapan terbang</span>
              <h2>Kesiapan koloni</h2>
            </div>
            <span className="dashboard-readiness-score">{readiness}%</span>
          </div>
          <p className="dashboard-panel-description">
            {readyCount} dari {totalBirds} merpati berstatus siap rilis.
          </p>
          <div
            className="dashboard-progress"
            role="progressbar"
            aria-label="Persentase merpati siap rilis"
            aria-valuenow={readiness}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <span style={{ width: `${readiness}%` }} />
          </div>
          <div className="dashboard-status-breakdown">
            <div><span className="dashboard-status-dot ready" /> Siap rilis <strong>{readyCount}</strong></div>
            <div><span className="dashboard-status-dot training" /> Dalam latihan <strong>{trainingBirds.length}</strong></div>
          </div>
          <button
            className="dashboard-panel-link"
            onClick={() => onNavigate("colony")}
          >
            Periksa daftar koloni <span aria-hidden="true">→</span>
          </button>
        </section>
      </div>

      <section className="dashboard-panel dashboard-roster">
        <div className="dashboard-panel-heading">
          <div>
            <span className="dashboard-eyebrow">Kenali setiap sayap</span>
            <h2>Sorotan koloni</h2>
          </div>
          <button
            className="dashboard-text-button"
            onClick={() => onNavigate("colony")}
          >
            Lihat semua <span aria-hidden="true">→</span>
          </button>
        </div>
        {pigeons.length ? (
          <div className="dashboard-bird-grid">
            {pigeons.slice(0, 3).map((bird) => (
              <article className="dashboard-bird-card" key={bird.id}>
                <div className="dashboard-bird-avatar" aria-hidden="true">🕊</div>
                <div className="dashboard-bird-info">
                  <h3>{bird.name}</h3>
                  <p>{bird.ring}</p>
                </div>
                <span className={`dashboard-bird-status ${bird.status === "Siap Rilis" ? "ready" : "training"}`}>
                  {bird.status}
                </span>
              </article>
            ))}
          </div>
        ) : (
          <div className="dashboard-empty-roster">
            <p>Koloni masih kosong. Tambahkan merpati untuk mulai mengelola kesiapan.</p>
            <button className="btn-secondary" onClick={() => onNavigate("colony")}>
              Tambah merpati
            </button>
          </div>
        )}
      </section>
    </section>
  );
}
