
import { useState, type FormEvent } from "react"
import { useNavigate, useSearchParams } from "react-router-dom"
import { apiFetch } from "../../api/client"
import { saveAuthSession } from "../../auth/session"

interface VerifyResponse {
  success?: boolean
  message?: string
  data: {
    user: {
      name?: string
      email: string
      phone?: string
      role: string
    }
    token: string
  }
}

interface BasicResponse {
  success?: boolean
  message?: string
  data?: unknown
}

const PRIMARY = "#DF401F"

const fieldStyle: React.CSSProperties = {
  width: "100%",
  boxSizing: "border-box",
  padding: "14px",
  border: "1px solid #E5E7EB",
  borderRadius: 9,
  fontFamily: "Poppins, sans-serif",
  fontSize: 18,
  letterSpacing: 8,
  textAlign: "center",
}

export default function VerifyOtpPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()

  const email = (searchParams.get("email") || "").trim().toLowerCase()

  const [otp, setOtp] = useState("")
  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")
  const [loading, setLoading] = useState(false)
  const [resending, setResending] = useState(false)

  const handleVerify = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError("")
    setSuccess("")

    if (!email) {
      setError("Alamat email tidak ditemukan. Silakan ulangi registrasi.")
      return
    }

    if (!/^\d{6}$/.test(otp)) {
      setError("Masukkan kode OTP yang terdiri dari 6 angka.")
      return
    }

    setLoading(true)

    try {
      const result = await apiFetch<VerifyResponse>("/auth/verify-otp", {
        method: "POST",
        body: JSON.stringify({ email, otp }),
      })

      saveAuthSession(result.data.user, result.data.token)

      setSuccess("Email berhasil diverifikasi. Mengarahkan ke dashboard...")

      window.setTimeout(() => {
        navigate(
          result.data.user.role === "admin" ? "/admin" : "/dashboard",
          { replace: true },
        )
      }, 700)
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Verifikasi OTP gagal.",
      )
    } finally {
      setLoading(false)
    }
  }

  const handleResend = async () => {
    setError("")
    setSuccess("")

    if (!email) {
      setError("Alamat email tidak ditemukan.")
      return
    }

    setResending(true)

    try {
      const result = await apiFetch<BasicResponse>("/auth/resend-otp", {
        method: "POST",
        body: JSON.stringify({ email }),
      })

      setSuccess(result.message || "Kode OTP baru berhasil dikirim.")
      setOtp("")
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal mengirim ulang OTP.",
      )
    } finally {
      setResending(false)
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
          <div style={{ fontSize: 48, marginBottom: 12 }}>📩</div>
          <h1 style={{ margin: 0, color: "#1F2937", fontSize: 24 }}>
            Verifikasi Email
          </h1>
          <p style={{ color: "#6B7280", fontSize: 13, lineHeight: 1.7 }}>
            Masukkan kode OTP enam digit yang telah kami kirim ke:
          </p>
          <strong style={{ color: PRIMARY, fontSize: 13 }}>
            {email || "Email tidak tersedia"}
          </strong>
        </div>

        <form onSubmit={handleVerify} style={{ display: "grid", gap: 15 }}>
          {error && (
            <div
              role="alert"
              style={{
                padding: 12,
                background: "#FEE2E2",
                color: "#991B1B",
                borderRadius: 8,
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
                background: "#DCFCE7",
                color: "#166534",
                borderRadius: 8,
                fontSize: 12,
              }}
            >
              {success}
            </div>
          )}

          <label
            htmlFor="otp"
            style={{ fontSize: 13, fontWeight: 600, color: "#374151" }}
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
            style={fieldStyle}
            required
          />

          <p style={{ margin: 0, fontSize: 11, color: "#9CA3AF" }}>
            Kode OTP berlaku selama 5 menit.
          </p>

          <button
            type="submit"
            disabled={loading || !email}
            style={{
              border: 0,
              borderRadius: 9,
              padding: 13,
              background: PRIMARY,
              color: "white",
              fontWeight: 700,
              fontFamily: "inherit",
              cursor: "pointer",
              opacity: loading || !email ? 0.6 : 1,
            }}
          >
            {loading ? "Memverifikasi..." : "Verifikasi Email"}
          </button>
        </form>

        <div
          style={{
            marginTop: 20,
            textAlign: "center",
            fontSize: 12,
            color: "#6B7280",
          }}
        >
          Tidak menerima kode?
          <br />
          <button
            type="button"
            onClick={handleResend}
            disabled={resending || !email}
            style={{
              marginTop: 8,
              border: 0,
              background: "none",
              color: PRIMARY,
              fontWeight: 700,
              cursor: "pointer",
              fontFamily: "inherit",
              opacity: resending || !email ? 0.5 : 1,
            }}
          >
            {resending ? "Mengirim ulang..." : "Kirim ulang OTP"}
          </button>
        </div>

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