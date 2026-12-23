import { useState } from "react";

export default function LoginPage({ onLogin, notice }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!email.trim() || password.length < 4) {
      setError("Masukkan email valid dan password minimal 4 karakter.");
      return;
    }

    const cleanEmail = email.trim().toLowerCase();
    const isAdmin = cleanEmail === "admin@tiketku.com";
    const nameFromEmail = cleanEmail.split("@")[0];

    onLogin({
      email: cleanEmail,
      name: isAdmin ? "Admin" : nameFromEmail,
      role: isAdmin ? "admin" : "user",
    });
  };

  return (
    <section className="auth-wrap">
      <form className="card auth-card" onSubmit={handleSubmit}>
        <h2>Masuk ke Akun</h2>
        <p className="muted">
          Simulasi login lokal—data tersimpan di browser untuk latihan React.
        </p>
        <p className="muted">
          Tip demo: gunakan <strong>admin@tiketku.com</strong> untuk membuka halaman Admin.
        </p>
        {notice && <div className="notice">{notice}</div>}
        {error && <div className="error">{error}</div>}

        <label>
          Email
          <input
            type="email"
            placeholder="nama@email.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>

        <label>
          Password
          <input
            type="password"
            placeholder="••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>

        <button type="submit" className="btn-primary full">
          Masuk & Lanjutkan
        </button>
      </form>
    </section>
  );
}