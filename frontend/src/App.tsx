
import { useState, useEffect } from "react"
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  Outlet,
  useNavigate,
  useLocation,
} from "react-router-dom"

import "./App.css"

import Navbar from "./components/Navbar"
import Footer from "./components/Footer"

import HomePage from "./pages/navbar/HomePage"
import CatalogPage from "./pages/navbar/CatalogPage"
import AboutPage from "./pages/navbar/AboutPage"
import ContactPage from "./pages/navbar/ContactPage"

import ProductDetailPage from "./pages/ProductDetailPage"
import CartPage from "./pages/CartPage"
import CheckoutPage from "./pages/CheckoutPage"
import PaymentPage from "./pages/PaymentPage"

import { LoginPage, RegisterPage } from "./pages/AuthPages"
import VerifyOtpPage from "./pages/auth/VerifyOtpPage"
import ForgotPasswordPage from "./pages/auth/ForgotPasswordPage"
import ResetPasswordPage from "./pages/auth/ResetPasswordPage"

import DashboardPage from "./pages/navbar/profil/DashboardPage"
import AdminPage from "./pages/AdminPage"

import { apiFetch } from "./api/client"
import {
  clearAuthSession,
  getAuthSessionExpiresAt,
  getAuthToken,
} from "./auth/session"

/* =========================================================
   TYPES & KONSTANTA
========================================================= */

export type Page =
  | "home"
  | "catalog"
  | "about"
  | "contact"
  | "product-detail"
  | "cart"
  | "checkout"
  | "payment"
  | "login"
  | "register"
  | "verify-otp"
  | "forgot-password"
  | "reset-password"
  | "dashboard"
  | "admin"

interface CartItem {
  id: number
  product_id: number
  quantity: number
  subtotal: number
  product: {
    id: number
    name: string
    price: string | number
    stock: number
    weight: number
    image?: string | null
    category?: {
      id: number
      name: string
    }
    images?: {
      id: number
      path: string
      url?: string
      is_primary?: boolean
    }[]
  }
}

interface CartAddProduct {
  id: number
  name: string
  quantity?: number
}

const PATHS: Record<Exclude<Page, "product-detail">, string> = {
  home: "/",
  catalog: "/produk",
  about: "/tentang",
  contact: "/kontak",
  cart: "/keranjang",
  checkout: "/checkout",
  payment: "/pembayaran",
  login: "/login",
  register: "/register",
  "verify-otp": "/verify-otp",
  "forgot-password": "/forgot-password",
  "reset-password": "/reset-password",
  dashboard: "/dashboard",
  admin: "/admin",
}

const NO_NAV_PAGES: Page[] = [
  "login",
  "register",
  "verify-otp",
  "forgot-password",
  "reset-password",
  "admin",
]

const NO_FOOTER_PAGES: Page[] = [
  "cart",
  "checkout",
  "login",
  "register",
  "verify-otp",
  "forgot-password",
  "reset-password",
]

function getPageFromPath(pathname: string): Page {
  const path = pathname.toLowerCase().replace(/\/$/, "") || "/"

  if (path.startsWith("/produk/")) return "product-detail"
  if (path.startsWith("/pembayaran/")) return "payment"

  const keys = Object.keys(PATHS) as (keyof typeof PATHS)[]

  return keys.find((key) => PATHS[key] === path) ?? "home"
}

function isCartAddProduct(value: unknown): value is CartAddProduct {
  const p = value as Partial<CartAddProduct> | null

  return (
    typeof p?.id === "number" &&
    typeof p.name === "string" &&
    (
      p.quantity === undefined ||
      (Number.isInteger(p.quantity) && p.quantity >= 1)
    )
  )
}

/* =========================================================
   ROUTE GUARDS
========================================================= */

const hasToken = () => !!getAuthToken()

function ProtectedRoute({
  adminOnly = false,
}: {
  adminOnly?: boolean
}) {
  const location = useLocation()

  const [status, setStatus] = useState<
    "checking" | "allowed" | "unauthenticated" | "forbidden"
  >(hasToken() ? "checking" : "unauthenticated")

  useEffect(() => {
    if (!hasToken()) {
      setStatus("unauthenticated")
      return
    }

    let active = true

    apiFetch<{
      data: {
        user: {
          role: string
        }
      }
    }>("/auth/me")
      .then(({ data }) => {
        if (!active) return

        localStorage.setItem("user", JSON.stringify(data.user))

        const isAdmin =
          data.user.role?.toLowerCase() === "admin"

        setStatus(
          adminOnly && !isAdmin ? "forbidden" : "allowed",
        )
      })
      .catch(() => {
        if (!active) return

        clearAuthSession()

        setStatus("unauthenticated")
      })

    return () => {
      active = false
    }
  }, [adminOnly, location.pathname])

  if (status === "checking") {
    return <div className="app-loading">Memuat...</div>
  }

  if (status === "allowed") {
    return <Outlet />
  }

  if (status === "forbidden") {
    return <Navigate to="/" replace />
  }

  return (
    <Navigate
      to="/login"
      replace
      state={{ from: location.pathname }}
    />
  )
}

function GuestRoute() {
  return hasToken() ? <Navigate to="/" replace /> : <Outlet />
}

/* =========================================================
   TOAST
========================================================= */

function Toast({
  message,
  visible,
}: {
  message: string
  visible: boolean
}) {
  return (
    <div className={`app-toast ${visible ? "app-toast-visible" : ""}`}>
      <div className="app-toast-icon">✓</div>
      <span className="app-toast-message">{message}</span>
    </div>
  )
}

/* =========================================================
   APP CONTENT
========================================================= */

function AppContent() {
  const routerNavigate = useNavigate()
  const location = useLocation()

  const [cart, setCart] = useState<CartItem[]>([])

  const [toast, setToast] = useState({
    message: "",
    visible: false,
  })

  useEffect(() => {
    const expiresAt = getAuthSessionExpiresAt()
    if (expiresAt === null) return

    const logout = () => {
      clearAuthSession()
      setCart([])
      routerNavigate("/login", { replace: true })
    }

    const timer = window.setTimeout(
      logout,
      Math.max(0, expiresAt - Date.now()),
    )

    return () => window.clearTimeout(timer)
  }, [location.pathname, routerNavigate])

  const currentPage = getPageFromPath(location.pathname)

  const showNav = !NO_NAV_PAGES.includes(currentPage)

  const cartCount = cart.reduce(
    (sum, item) => sum + item.quantity,
    0,
  )

  /* Memuat keranjang */

  useEffect(() => {
    async function loadInitialCart() {
      if (!hasToken()) {
        setCart([])
        return
      }

      try {
        const response = await apiFetch<{
          data?: {
            items?: CartItem[]
          }
        }>("/cart")

        setCart(response.data?.items ?? [])
      } catch (error) {
        console.error("Gagal memuat keranjang awal:", error)
      }
    }

    void loadInitialCart()
  }, [location.pathname])

  /* Toast timer */

  useEffect(() => {
    if (!toast.visible) return

    const timer = window.setTimeout(() => {
      setToast((prev) => ({
        ...prev,
        visible: false,
      }))
    }, 3000)

    return () => window.clearTimeout(timer)
  }, [toast])

  const showToast = (message: string) => {
    setToast({
      message,
      visible: true,
    })
  }

  /* Navigasi */

  const navigate = (page: Page, data?: unknown) => {
    const { id, orderId, categoryId } = (data ?? {}) as {
      id?: number
      orderId?: number
      categoryId?: number
    }

    const target =
      page === "product-detail"
        ? id && `/produk/${id}`
        : page === "payment"
          ? orderId && `/pembayaran/${orderId}`
          : page === "catalog" && categoryId
            ? `${PATHS.catalog}?kategori=${categoryId}`
            : PATHS[page]

    if (!target) return

    routerNavigate(target)

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    })
  }

  /* Tambah ke keranjang */

  const addToCart = async (
    product: unknown,
  ): Promise<boolean> => {
    if (!hasToken()) {
      navigate("login")
      return false
    }

    if (!isCartAddProduct(product)) {
      showToast("Data produk tidak valid.")
      return false
    }

    try {
      await apiFetch("/cart/items", {
        method: "POST",
        body: JSON.stringify({
          product_id: product.id,
          quantity: product.quantity ?? 1,
        }),
      })

      const response = await apiFetch<{
        data?: {
          items?: CartItem[]
        }
      }>("/cart")

      setCart(response.data?.items ?? [])

      const name =
        product.name.length > 28
          ? `${product.name.slice(0, 28)}...`
          : product.name

      showToast(`${name} ditambahkan ke keranjang`)

      return true
    } catch (error) {
      console.error("Gagal menambahkan ke keranjang:", error)

      showToast(
        error instanceof Error
          ? error.message
          : "Gagal menambahkan ke keranjang.",
      )

      return false
    }
  }

  /* =========================================================
     RENDER
  ========================================================= */

  return (
    <div className="app-container">
      {showNav && (
        <Navbar
          currentPage={currentPage}
          navigate={navigate}
          cartCount={cartCount}
        />
      )}

      <main
        key={location.pathname}
        className={
          currentPage === "admin"
            ? undefined
            : "app-main fade-in"
        }
      >
        <Routes>
          {/* PUBLIC PAGES */}

          <Route
            path="/"
            element={
              <HomePage
                navigate={navigate}
                onAddToCart={addToCart}
              />
            }
          />

          <Route
            path="/produk"
            element={
              <CatalogPage
                navigate={navigate}
                onAddToCart={addToCart}
              />
            }
          />

          <Route
            path="/produk/:id"
            element={
              <ProductDetailPage
                navigate={navigate}
                onAddToCart={addToCart}
              />
            }
          />

          <Route
            path="/tentang"
            element={<AboutPage navigate={navigate} />}
          />

          <Route
            path="/kontak"
            element={<ContactPage navigate={navigate} />}
          />

          {/* AUTHENTICATION / GUEST PAGES */}

          <Route element={<GuestRoute />}>
            <Route
              path="/login"
              element={<LoginPage navigate={navigate} />}
            />

            <Route
              path="/register"
              element={<RegisterPage navigate={navigate} />}
            />

            <Route
              path="/verify-otp"
              element={<VerifyOtpPage />}
            />

            <Route
              path="/forgot-password"
              element={<ForgotPasswordPage />}
            />

            <Route
              path="/reset-password"
              element={<ResetPasswordPage />}
            />
          </Route>

          {/* PROTECTED USER PAGES */}

          <Route element={<ProtectedRoute />}>
            <Route
              path="/keranjang"
              element={
                <CartPage
                  cart={cart}
                  setCart={setCart}
                  navigate={navigate}
                />
              }
            />

            <Route
              path="/checkout"
              element={
                <CheckoutPage
                  cart={cart}
                  navigate={navigate}
                  onOrderPlaced={() => setCart([])}
                />
              }
            />

            <Route
              path="/pembayaran/:orderId"
              element={<PaymentPage navigate={navigate} />}
            />

            <Route
              path="/dashboard"
              element={<DashboardPage navigate={navigate} />}
            />
          </Route>

          {/* ADMIN PAGES */}

          <Route element={<ProtectedRoute adminOnly />}>
            <Route
              path="/admin"
              element={<AdminPage navigate={navigate} />}
            />
          </Route>

          {/* NOT FOUND */}

          <Route
            path="*"
            element={<Navigate to="/" replace />}
          />
        </Routes>
      </main>

      {showNav && !NO_FOOTER_PAGES.includes(currentPage) && (
        <Footer navigate={navigate} />
      )}

      <Toast
        message={toast.message}
        visible={toast.visible}
      />
    </div>
  )
}

/* =========================================================
   APP ROOT
========================================================= */

export default function App() {
  return (
    <BrowserRouter>
      <AppContent />
    </BrowserRouter>
  )
}