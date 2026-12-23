import React, { useState } from "react";

export default function PedigreePage({ pigeons }) {
  const [selectedId, setSelectedId] = useState(
    pigeons.length > 0 ? pigeons[0].id : null
  );

  const selectedBird = pigeons.find((p) => p.id === selectedId);
  const sire = selectedBird?.sireId
    ? pigeons.find((p) => p.id === selectedBird.sireId)
    : null;
  const dam = selectedBird?.damId
    ? pigeons.find((p) => p.id === selectedBird.damId)
    : null;

  const children = selectedBird
    ? pigeons.filter(
        (p) => p.sireId === selectedBird.id || p.damId === selectedBird.id
      )
    : [];

  if (!selectedBird) {
    return (
      <section className="page">
        <h2>Silsilah / Pedigree Flow</h2>
        <p className="note">Belum ada data merpati di koloni.</p>
      </section>
    );
  }

  return (
    <section className="page">
      <div className="page-header">
        <h2>Silsilah / Pedigree Flow</h2>
        <select
          className="session-select"
          value={selectedId}
          onChange={(e) => setSelectedId(Number(e.target.value))}
        >
          {pigeons.map((p) => (
            <option key={p.id} value={p.id}>
              Lihat Garis Darah: {p.name} ({p.gender})
            </option>
          ))}
        </select>
      </div>

      <div className="pedigree-tree">
        <div className="tree-level-label">Induk (Orang Tua)</div>
        <div className="tree-row">
          <div
            className={`tree-node male ${sire ? "clickable" : "empty"}`}
            onClick={() => sire && setSelectedId(sire.id)}
          >
            <span className="node-role">♂ Bapak (Sire)</span>
            <strong>{sire ? sire.name : "Tidak Tercatat"}</strong>
            <small>{sire ? sire.bloodline : "-"}</small>
          </div>

          <div
            className={`tree-node female ${dam ? "clickable" : "empty"}`}
            onClick={() => dam && setSelectedId(dam.id)}
          >
            <span className="node-role">♀ Ibu (Dam)</span>
            <strong>{dam ? dam.name : "Tidak Tercatat"}</strong>
            <small>{dam ? dam.bloodline : "-"}</small>
          </div>
        </div>

        <div className="tree-connector-vertical" />

        <div className="tree-level-label">Merpati Dipilih</div>
        <div className="tree-row">
          <div className="tree-node focus">
            <span className="node-role">
              {selectedBird.gender === "Jantan" ? "♂" : "♀"} {selectedBird.ring}
            </span>
            <strong>{selectedBird.name}</strong>
            <small>{selectedBird.bloodline}</small>
          </div>
        </div>

        <div className="tree-connector-vertical" />

        <div className="tree-level-label">
          Keturunan Langsung ({children.length})
        </div>
        <div className="tree-row wrap">
          {children.length === 0 ? (
            <div className="tree-node empty">
              <small>Belum ada data anak tercatat.</small>
            </div>
          ) : (
            children.map((child) => (
              <div
                key={child.id}
                className={`tree-node clickable ${
                  child.gender === "Jantan" ? "male" : "female"
                }`}
                onClick={() => setSelectedId(child.id)}
              >
                <span className="node-role">
                  {child.gender === "Jantan" ? "♂ Jantan" : "♀ Betina"}
                </span>
                <strong>{child.name}</strong>
                <small>{child.ring}</small>
              </div>
            ))
          )}
        </div>
      </div>
    </section>
  );
}