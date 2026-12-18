
import { useState, type FormEvent } from "react"
import { useNavigate } from "react-router-dom"
import { apiFetch } from "../../api/client"

interface ApiResponse {
  success?: boolean
  message?: string
  data?: unknown
}

const PRIMARY = "#DF401F"

export default function ForgotPasswordPage() {
  const navigate = useNavigate()

  const [email, setEmail] = useState("")
  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError("")
    setSuccess("")
    setLoading(true)

    const normalizedEmail = email.trim().toLowerCase()

    try {
      const result = await apiFetch<ApiResponse>("/auth/forgot-password", {
        method: "POST",
        body: JSON.stringify({ email: normalizedEmail }),
      })

      setSuccess(
        result.message ||
          "Jika email terdaftar, kode OTP akan dikirim ke alamat tersebut.",
      )

      navigate(
        `/reset-password?email=${encodeURIComponent(normalizedEmail)}`,
        { state: { message: result.message } },
      )
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Permintaan reset password gagal.",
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
          <div style={{ fontSize: 48, marginBottom: 12 }}>🔐</div>
          <h1 style={{ margin: 0, color: "#1F2937", fontSize: 24 }}>
            Lupa Password?
          </h1>
          <p style={{ color: "#6B7280", fontSize: 13, lineHeight: 1.7 }}>
            Masukkan email akunmu. Kami akan mengirimkan kode OTP untuk
            mengatur ulang password.
          </p>
        </div>

        <form onSubmit={handleSubmit} style={{ display: "grid", gap: 15 }}>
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

          {success && (
            <div
              role="status"
              style={{
                padding: 12,
                borderRadius: 8,
                background: "#DCFCE7",
                color: "#166534",
                fontSize: 12,
              }}
            >
              {success}
            </div>
          )}

          <div>
            <label
              htmlFor="email"
              style={{
                display: "block",
                marginBottom: 7,
                fontSize: 13,
                fontWeight: 600,
                color: "#374151",
              }}
            >
              Email
            </label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              placeholder="contoh@email.com"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
              style={{
                width: "100%",
                boxSizing: "border-box",
                padding: 13,
                border: "1px solid #E5E7EB",
                borderRadius: 9,
                fontFamily: "inherit",
                fontSize: 13,
              }}
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            style={{
              border: 0,
              borderRadius: 9,
              padding: 13,
              background: PRIMARY,
              color: "#FFFFFF",
              fontFamily: "inherit",
              fontWeight: 700,
              cursor: "pointer",
              opacity: loading ? 0.6 : 1,
            }}
          >
            {loading ? "Memproses..." : "Kirim Kode OTP"}
          </button>
        </form>

        <button
          type="button"
          onClick={() => navigate("/login")}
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
          ← Kembali ke Login
        </button>
      </section>
    </main>
  )
}
