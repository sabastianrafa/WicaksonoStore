
import { useEffect, useState } from "react"
import type { CSSProperties } from "react"
import { FiMenu, FiShoppingBag, FiX } from "react-icons/fi"
import type { Page } from "../App"
import { apiFetch } from "../api/client"

interface NavbarProps {
  currentPage: Page
  navigate: (page: Page) => void
  cartCount: number
}

interface User {
  id: number
  name: string
  email: string
  phone?: string | null
  role: string
}

interface MeResponse {
  success: boolean
  message: string
  data: {
    user: User
  }
}

const NAV_LINKS: { label: string; page: Page }[] = [
  { label: "Beranda", page: "home" },
  { label: "Produk", page: "catalog" },
  { label: "Tentang Kami", page: "about" },
  { label: "Kontak", page: "contact" },
]

const clearSession = () => {
  localStorage.removeItem("token")
  localStorage.removeItem("user")
}

const COLORS = {
  primary: "#DF401F",
  primaryHover: "#C9361B",
  text: "#374151",
  muted: "#6B7280",
  border: "#E5E7EB",
  white: "#FFFFFF",
  hover: "#F9FAFB",
}

const styles: Record<string, CSSProperties> = {
  header: {
    position: "sticky",
    top: 0,
    zIndex: 50,
    width: "100%",
    backgroundColor: COLORS.white,
    borderBottom: `1px solid ${COLORS.border}`,
  },

  container: {
    maxWidth: "1280px",
    height: "72px",
    margin: "0 auto",
    padding: "0 24px",
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "16px",
  },

  logoButton: {
    display: "flex",
    alignItems: "center",
    flexShrink: 0,
    border: "none",
    background: "transparent",
    padding: 0,
    cursor: "pointer",
  },

  logo: {
    height: "56px",
    width: "auto",
    objectFit: "contain",
  },

  desktopNav: {
    display: "flex",
    alignItems: "center",
    gap: "4px",
  },

  navButton: {
    padding: "8px 12px",
    border: "none",
    background: "transparent",
    fontSize: "16px",
    fontWeight: 400,
    cursor: "pointer",
    transition: "color 0.2s ease",
  },

  actions: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
  },

  authActions: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
  },

  authButton: {
    display: "inline-flex",
    minHeight: "40px",
    alignItems: "center",
    justifyContent: "center",
    padding: "0 16px",
    borderRadius: "6px",
    fontSize: "14px",
    fontWeight: 500,
    cursor: "pointer",
    transition: "background-color 0.2s ease",
  },

  outlineButton: {
    border: "1px solid #D1D5DB",
    backgroundColor: COLORS.white,
    color: "#1F2937",
  },

  solidButton: {
    border: "1px solid transparent",
    backgroundColor: COLORS.primary,
    color: COLORS.white,
  },

  iconButton: {
    position: "relative",
    display: "flex",
    width: "40px",
    height: "40px",
    alignItems: "center",
    justifyContent: "center",
    border: "none",
    borderRadius: "6px",
    backgroundColor: "transparent",
    color: COLORS.text,
    cursor: "pointer",
  },

  cartBadge: {
    position: "absolute",
    top: "-4px",
    right: "-4px",
    minWidth: "20px",
    height: "20px",
    padding: "0 4px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: "999px",
    backgroundColor: COLORS.primary,
    color: COLORS.white,
    fontSize: "11px",
    fontWeight: 600,
  },

  mobileMenu: {
    borderTop: `1px solid ${COLORS.border}`,
    backgroundColor: COLORS.white,
    padding: "8px 16px 16px",
  },

  mobileNav: {
    display: "flex",
    flexDirection: "column",
  },

  mobileAuthActions: {
    display: "flex",
    flexDirection: "column",
    gap: "8px",
    marginTop: "16px",
  },
}

export default function Navbar({
  currentPage,
  navigate,
  cartCount,
}: NavbarProps) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [user, setUser] = useState<User | null>(null)
  const [authLoading, setAuthLoading] = useState(true)
  const [isDesktop, setIsDesktop] = useState(
    typeof window !== "undefined" ? window.innerWidth >= 1024 : true
  )

  const isAdmin = user?.role?.toLowerCase() === "admin"

  // Deteksi ukuran layar
  useEffect(() => {
    const handleResize = () => {
      const desktop = window.innerWidth >= 1024
      setIsDesktop(desktop)

      if (desktop) {
        setMenuOpen(false)
      }
    }

    window.addEventListener("resize", handleResize)

    return () => {
      window.removeEventListener("resize", handleResize)
    }
  }, [])

  // Periksa autentikasi pengguna
  useEffect(() => {
    let active = true

    const checkAuth = async () => {
      if (!localStorage.getItem("token")) {
        setAuthLoading(false)
        return
      }

      try {
        const { data } = await apiFetch<MeResponse>("/auth/me")

        if (!active) return

        setUser(data.user)
        localStorage.setItem("user", JSON.stringify(data.user))
      } catch (error) {
        console.error("Session login tidak valid:", error)

        clearSession()

        if (active) {
          setUser(null)
        }
      } finally {
        if (active) {
          setAuthLoading(false)
        }
      }
    }

    checkAuth()

    return () => {
      active = false
    }
  }, [])

  const handleNavigate = (page: Page) => {
    navigate(page)
    setMenuOpen(false)
  }

  // Logout pengguna
  const handleLogout = async () => {
    try {
      if (localStorage.getItem("token")) {
        await apiFetch("/auth/logout", {
          method: "POST",
        })
      }
    } catch (error) {
      console.error("Logout API error:", error)
    } finally {
      clearSession()
      setUser(null)
      handleNavigate("home")
    }
  }

  // Styling tombol autentikasi
  const getAuthButtonStyle = (
    type: "outline" | "solid",
    mobile = false
  ): CSSProperties => ({
    ...styles.authButton,
    ...(type === "outline"
      ? styles.outlineButton
      : styles.solidButton),
    ...(mobile ? { width: "100%" } : {}),
  })

  // Tombol autentikasi
  const authActions = (mobile = false) => {
    if (!user) {
      return (
        <>
          <button
            onClick={() => handleNavigate("login")}
            style={getAuthButtonStyle("outline", mobile)}
          >
            Masuk
          </button>

          <button
            onClick={() => handleNavigate("register")}
            style={getAuthButtonStyle("solid", mobile)}
          >
            Daftar
          </button>
        </>
      )
    }

    if (isAdmin) {
      return (
        <button
          onClick={() => handleNavigate("admin")}
          style={getAuthButtonStyle("outline", mobile)}
        >
          Admin
        </button>
      )
    }

    return (
      <>
        <button
          onClick={() => handleNavigate("dashboard")}
          style={getAuthButtonStyle("outline", mobile)}
        >
          Profil
        </button>

        <button
          onClick={handleLogout}
          style={getAuthButtonStyle("solid", mobile)}
        >
          Keluar
        </button>
      </>
    )
  }

  // Navigasi halaman
  const navLinks = (mobile = false) =>
    NAV_LINKS.map(({ label, page }) => {
      const active = currentPage === page

      const navStyle: CSSProperties = {
        ...styles.navButton,
        ...(mobile
          ? {
              width: "100%",
              padding: "12px 4px",
              textAlign: "left",
              borderBottom: "1px solid #F3F4F6",
            }
          : {}),
        color: active ? COLORS.primary : COLORS.muted,
      }

      return (
        <button
          key={page}
          onClick={() => handleNavigate(page)}
          aria-current={active ? "page" : undefined}
          style={navStyle}
          onMouseEnter={(e) => {
            if (!active) {
              e.currentTarget.style.color = "#111827"
            }
          }}
          onMouseLeave={(e) => {
            if (!active) {
              e.currentTarget.style.color = COLORS.muted
            }
          }}
        >
          {label}
        </button>
      )
    })

  return (
    <header style={styles.header}>
      <div
        style={{
          ...styles.container,
          padding: isDesktop ? "0 24px" : "0 16px",
        }}
      >
        {/* Logo */}
        <button
          onClick={() => handleNavigate("home")}
          aria-label="Wicaksono Store, beranda"
          style={styles.logoButton}
        >
          <img
            src="/images/logo/wicaksono_logo_2.webp"
            alt="Wicaksono Store"
            style={styles.logo}
          />
        </button>

        {/* Navigasi Desktop */}
        {isDesktop && (
          <nav
            aria-label="Navigasi utama"
            style={styles.desktopNav}
          >
            {navLinks()}
          </nav>
        )}

        {/* Action Buttons */}
        <div style={styles.actions}>
          {/* Keranjang */}
          <button
            onClick={() => handleNavigate("cart")}
            aria-label={`Keranjang, ${cartCount} produk`}
            style={styles.iconButton}
            onMouseEnter={(e) => {
              e.currentTarget.style.backgroundColor = COLORS.hover
              e.currentTarget.style.color = COLORS.primary
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = "transparent"
              e.currentTarget.style.color = COLORS.text
            }}
          >
            <FiShoppingBag size={20} />

            {cartCount > 0 && (
              <span style={styles.cartBadge}>
                {cartCount > 9 ? "9+" : cartCount}
              </span>
            )}
          </button>

          {/* Autentikasi Desktop */}
          {!authLoading && isDesktop && (
            <div style={styles.authActions}>
              {authActions()}
            </div>
          )}

          {/* Tombol Menu Mobile */}
          {!isDesktop && (
            <button
              onClick={() => setMenuOpen((open) => !open)}
              aria-label={menuOpen ? "Tutup menu" : "Buka menu"}
              aria-expanded={menuOpen}
              style={styles.iconButton}
            >
              {menuOpen ? (
                <FiX size={21} />
              ) : (
                <FiMenu size={21} />
              )}
            </button>
          )}
        </div>
      </div>

      {/* Menu Mobile */}
      {!isDesktop && menuOpen && (
        <div style={styles.mobileMenu}>
          <nav
            aria-label="Navigasi seluler"
            style={styles.mobileNav}
          >
            {navLinks(true)}
          </nav>

          {!authLoading && (
            <div style={styles.mobileAuthActions}>
              {authActions(true)}
            </div>
          )}
        </div>
      )}
    </header>
  )
}
