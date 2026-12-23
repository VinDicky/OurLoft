import React, { useState } from "react";

export default function LoginPage({ onLogin, loading, errorMessage }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [localError, setLocalError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!username.trim() || !password) {
      setLocalError("Isi username dan password terlebih dahulu.");
      return;
    }
    setLocalError("");
    await onLogin(username.trim(), password);
  };

  return (
    <div className="login-screen">
      <form className="login-card" onSubmit={handleSubmit}>
        <h2>OurLoft Login</h2>
        <p className="note">
          Masuk dengan akun loft untuk mengakses data koloni dan log latihan.
        </p>

        <input
          type="text"
          placeholder="Username"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          autoComplete="username"
          required
        />

        <input
          type="password"
          placeholder="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="current-password"
          required
        />

        {(localError || errorMessage) && (
          <p className="login-error">{localError || errorMessage}</p>
        )}

        <button type="submit" className="btn-primary" disabled={loading}>
          {loading ? "Memeriksa..." : "Masuk"}
        </button>
      </form>
    </div>
  );
}