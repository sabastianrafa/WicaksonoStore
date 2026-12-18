
import { useState, type FormEvent } from "react"
import { useNavigate, useSearchParams } from "react-router-dom"
import { apiFetch } from "../../api/client"
import { clearAuthSession } from "../../auth/session"

interface ApiResponse {
  success?: boolean
  message?: string
  data?: unknown
}

const PRIMARY = "#DF401F"

const inputStyle: React.CSSProperties = {
  width: "100%",
  boxSizing: "border-box",
  padding: 13,
  border: "1px solid #E5E7EB",
  borderRadius: 9,
  fontFamily: "Poppins, sans-serif",
  fontSize: 13,
}

export default function ResetPasswordPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()

  const email = (searchParams.get("email") || "").trim().toLowerCase()

  const [otp, setOtp] = useState("")
  const [password, setPassword] = useState("")
  const [confirmation, setConfirmation] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(false)

  const handleReset = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError("")

    if (!email) {
      setError("Email tidak ditemukan. Silakan ulangi proses lupa password.")
      return
    }

    if (!/^\d{6}$/.test(otp)) {
      setError("Kode OTP harus terdiri dari 6 angka.")
      return
    }

    if (password.length < 8) {
      setError("Password minimal terdiri dari 8 karakter.")
      return
    }

    if (password !== confirmation) {
      setError("Password dan konfirmasi password tidak cocok.")
      return
    }

    setLoading(true)

    try {
      const result = await apiFetch<ApiResponse>("/auth/reset-password", {
        method: "POST",
        body: JSON.stringify({
          email,
          otp,
          password,
          password_confirmation: confirmation,
        }),
      })

      // Backend menghapus token lama setelah reset password.
      clearAuthSession()

      window.alert(result.message || "Password berhasil diperbarui.")
      navigate("/login", { replace: true })
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Reset password gagal.",
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <main
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 24,
        background: "#F9FAFB",
        fontFamily: "Poppins, sans-serif",
      }}
    >
      <section
        style={{
          width: "100%",
          maxWidth: 430,
          padding: 30,
          background: "#FFFFFF",
          borderRadius: 16,
          boxShadow: "0 10px 35px rgba(0,0,0,.06)",
        }}
      >
        <div style={{ textAlign: "center", marginBottom: 25 }}>
          <div style={{ fontSize: 48, marginBottom: 12 }}>🔑</div>
          <h1 style={{ margin: 0, color: "#1F2937", fontSize: 24 }}>
            Atur Password Baru
          </h1>
          <p style={{ color: "#6B7280", fontSize: 13, lineHeight: 1.7 }}>
            Masukkan kode OTP yang dikirim ke email berikut:
          </p>
          <strong style={{ color: PRIMARY, fontSize: 13 }}>
            {email || "Email tidak tersedia"}
          </strong>
        </div>

        <form onSubmit={handleReset} style={{ display: "grid", gap: 15 }}>
          {error && (
            <div
              role="alert"
              style={{
                padding: 12,
                borderRadius: 8,
                background: "#FEE2E2",
                color: "#991B1B",
                fontSize: 12,
              }}
            >
              {error}
            </div>
          )}

          <div>
            <label
              htmlFor="otp"
              style={{
                display: "block",
                marginBottom: 7,
                fontSize: 13,
                fontWeight: 600,
                color: "#374151",
              }}
            >
              Kode OTP
            </label>
            <input
              id="otp"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              placeholder="000000"
              value={otp}
              onChange={(event) =>
                setOtp(event.target.value.replace(/\D/g, "").slice(0, 6))
              }
              style={{
                ...inputStyle,
                fontSize: 18,
                letterSpacing: 8,
                textAlign: "center",
              }}
              required
            />
          </div>

          <div>
            <label
              htmlFor="password"
              style={{
                display: "block",
                marginBottom: 7,
                fontSize: 13,
                fontWeight: 600,
                color: "#374151",
              }}
            >
              Password Baru
            </label>
            <div style={{ position: "relative" }}>
              <input
                id="password"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                placeholder="Minimal 8 karakter"
                minLength={8}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                style={{ ...inputStyle, paddingRight: 65 }}
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword((value) => !value)}
                style={{
                  position: "absolute",
                  right: 10,
                  top: "50%",
                  transform: "translateY(-50%)",
                  border: 0,
                  background: "none",
                  color: PRIMARY,
                  cursor: "pointer",
                  fontSize: 11,
                }}
              >
                {showPassword ? "Sembunyikan" : "Lihat"}
              </button>
            </div>
          </div>

          <div>
            <label
              htmlFor="confirmation"
              style={{
                display: "block",
                marginBottom: 7,
                fontSize: 13,
                fontWeight: 600,
                color: "#374151",
              }}
            >
              Konfirmasi Password Baru
            </label>
            <input
              id="confirmation"
              type="password"
              autoComplete="new-password"
              placeholder="Ulangi password baru"
              value={confirmation}
              onChange={(event) => setConfirmation(event.target.value)}
              style={inputStyle}
              required
            />
          </div>

          <button
            type="submit"
            disabled={loading || !email}
            style={{
              border: 0,
              borderRadius: 9,
              padding: 13,
              background: PRIMARY,
              color: "#FFFFFF",
              fontFamily: "inherit",
              fontWeight: 700,
              cursor: "pointer",
              opacity: loading || !email ? 0.6 : 1,
            }}
          >
            {loading ? "Memproses..." : "Simpan Password Baru"}
          </button>
        </form>

        <button
          type="button"
          onClick={() => navigate("/forgot-password")}
          style={{
            display: "block",
            margin: "22px auto 0",
            border: 0,
            background: "none",
            color: "#6B7280",
            cursor: "pointer",
            fontFamily: "inherit",
            fontSize: 12,
          }}
        >
          Kirim ulang permintaan OTP
        </button>
      </section>
    </main>
  )
}
