import React from "react";

export default function Navbar({ activePage, setActivePage }) {
  const navItems = [
    { id: "dashboard", label: "Dashboard" },
    { id: "colony", label: "Koloni Merpati" },
    { id: "pedigree", label: "Silsilah Flow" },
    { id: "flights", label: "Sesi Latihan" },
  ];

  return (
    <nav className="navbar">
      <div className="navbar-brand" onClick={() => setActivePage("dashboard")}>
        🕊️ <span>OurLoft</span>
      </div>
      <div className="navbar-links">
        {navItems.map((item) => (
          <button
            key={item.id}
            className={activePage === item.id ? "nav-btn active" : "nav-btn"}
            onClick={() => setActivePage(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>
    </nav>
  );
}