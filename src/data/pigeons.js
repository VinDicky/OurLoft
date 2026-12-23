export const pigeons = [
  {
    id: 1,
    name: "Athena",
    ring: "ID-2025-001",
    gender: "Betina",
    bloodline: "Van Loon x Grizzle",
    status: "Siap Rilis",
    mate: "Gladiator",
    sireId: null,
    damId: null,
    note: "Stabil di jarak menengah hingga jauh (Sambungmacan)."
  },
  {
    id: 2,
    name: "Gladiator",
    ring: "ID-2025-002",
    gender: "Jantan",
    bloodline: "Megan x Tritis",
    status: "Siap Rilis",
    mate: "Athena",
    sireId: null,
    damId: null,
    note: "Daya pulang kuat, sudah tembus rilis Sambungmacan, Sragen."
  },
  {
    id: 3,
    name: "Jalik",
    ring: "ID-2026-008",
    gender: "Betina",
    bloodline: "Jawa Sungut x Culik (x Tinggian)",
    status: "Latihan",
    mate: "-",
    sireId: 2,
    damId: 1,
    note: "Dipasang sawangan untuk latihan pengenalan area."
  }
];

export const initialSessions = [
  {
    id: 1,
    name: "Sesi 1 - Jalur Timur",
    direction: "Timur (Klaten - Solo - Sragen)",
    status: "Aktif",
    logs: [
      {
        id: 101,
        date: "2026-12-18",
        releasePoint: "Klaten",
        distanceKm: 17,
        durationMinutes: 18,
        speedKmh: 56.67,
        speedMpm: 944.4,
        birdsReleased: ["Athena", "Gladiator", "Jalik"],
        weather: "Cerah Berawan",
        notes: "Semua masuk kandang lancar dengan pancingan jagung kaleng."
      }
    ]
  }
];