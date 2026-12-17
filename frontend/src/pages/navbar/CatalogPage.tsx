import { useEffect, useMemo, useState } from "react"
import type { CSSProperties } from "react"
import { useSearchParams } from "react-router-dom"
import {
  FaSearch,
  FaStar,
  FaChevronLeft,
  FaChevronRight,
  FaChevronUp,
  FaChevronDown,
  FaTimes,
  FaCheck,
} from "react-icons/fa"

import { formatPrice } from "../../data"
import ProductCard from "../../components/ProductCard"
import { apiFetch, storageUrl } from "../../api/client"
import type { Page } from "../../App"

/* =========================================================
 * TYPES
 * ======================================================= */

interface Product {
  id: number
  name: string
  category: string
  categoryId: number
  price: number
  originalPrice: number
  rating: number
  reviews: number
  sold: number
  stock: number
  weight: number
  discount: number
  image: string
  description: string
  tags: string[]
}

interface CatalogCategory {
  id: number
  slug: string
  name: string
  products_count?: number
}

interface CategoryOption {
  id: number | null
  name: string
  count: number
}

interface Filters {
  search: string
  category: number | null
  minPrice: number
  maxPrice: number
  minRating: number
  sort: string
}

interface ProductResponse {
  data?: Record<string, any>[]
  meta?: {
    current_page?: number
    last_page?: number
    per_page?: number
    total?: number
  }
}

interface CategoryResponse {
  data?: CatalogCategory[]
}

interface CatalogPageProps {
  navigate: (page: Page, data?: unknown) => void
  onAddToCart: (product: unknown) => void
}

/* =========================================================
 * CONSTANTS
 * ======================================================= */

const PER_PAGE = 16
const CATEGORY_PREVIEW_LIMIT = 6

const DEFAULT_FILTERS: Filters = {
  search: "",
  category: null,
  minPrice: 0,
  maxPrice: 0,
  minRating: 0,
  sort: "terlaris",
}

const SORT_OPTIONS = [
  ["terlaris", "Terlaris"],
  ["termurah", "Harga Terendah"],
  ["termahal", "Harga Tertinggi"],
  ["rating", "Rating Tertinggi"],
  ["terbaru", "Terbaru"],
] as const

const RATING_OPTIONS = [4.5, 4, 3.5, 0] as const

/* =========================================================
 * HELPERS
 * ======================================================= */

function toNumber(value: unknown, fallback = 0): number {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : fallback
}

function normalizeProduct(item: Record<string, any>): Product {
  const primaryImage = item.images?.find((image: any) => image?.is_primary)?.url
  const firstImage = item.images?.[0]?.url
  const rawImage = primaryImage ?? firstImage ?? item.image ?? ""
  const imageUrl = typeof rawImage === "string" ? rawImage.trim() : ""

  return {
    id: toNumber(item.id),
    name: item.name ?? "",
    categoryId: toNumber(item.category_id ?? item.category?.id),
    category:
      item.category?.slug ??
      item.category?.name ??
      (typeof item.category === "string" ? item.category : "lainnya"),
    price: toNumber(item.price),
    originalPrice: toNumber(item.original_price ?? item.price),
    rating: toNumber(item.rating ?? item.average_rating),
    reviews: toNumber(item.review_count ?? item.reviews_count),
    sold: toNumber(item.sold),
    stock: toNumber(item.stock),
    weight: toNumber(item.weight),
    discount: toNumber(item.discount),
    image: imageUrl
      ? /^https?:\/\//i.test(imageUrl)
        ? imageUrl
        : storageUrl(imageUrl)
      : "",
    description: item.description ?? "",
    tags: Array.isArray(item.tags) ? item.tags : [],
  }
}

/** Nomor halaman yang ditampilkan; -1 berarti ellipsis (...). */
function getPaginationPages(current: number, last: number): number[] {
  if (last <= 7) {
    return Array.from({ length: last }, (_, index) => index + 1)
  }

  const start = Math.max(2, current - 1)
  const end = Math.min(last - 1, current + 1)

  return [
    1,
    ...(current > 4 ? [-1] : []),
    ...Array.from({ length: end - start + 1 }, (_, index) => start + index),
    ...(current < last - 3 ? [-1] : []),
    last,
  ]
}

function getErrorMessage(error: unknown): string {
  if (error instanceof Error) return error.message
  return "Terjadi kesalahan saat memuat data. Silakan coba lagi."
}

/* =========================================================
 * COMPONENT
 * ======================================================= */

export default function CatalogPage({
  navigate,
  onAddToCart,
}: CatalogPageProps) {
  const [searchParams, setSearchParams] = useSearchParams()

  const [filters, setFilters] = useState<Filters>(() => {
    const categoryId = Number(searchParams.get("kategori"))
    return {
      ...DEFAULT_FILTERS,
      category: categoryId > 0 ? categoryId : null,
    }
  })

  const [page, setPage] = useState(1)
  const [lastPage, setLastPage] = useState(1)
  const [products, setProducts] = useState<Product[]>([])
  const [total, setTotal] = useState(0)
  const [categories, setCategories] = useState<CatalogCategory[]>([])
  const [catalogMaxPrice, setCatalogMaxPrice] = useState<number | null>(null)
  const [loading, setLoading] = useState(true)
  const [categoryLoading, setCategoryLoading] = useState(true)
  const [priceLimitError, setPriceLimitError] = useState("")
  const [productError, setProductError] = useState("")
  const [reloadKey, setReloadKey] = useState(0)
  const [showAllCategories, setShowAllCategories] = useState(false)
  const [showMobileFilters, setShowMobileFilters] = useState(false)

  const updateFilters = (patch: Partial<Filters>) => {
    setFilters((previous) => ({ ...previous, ...patch }))
    setPage(1)
  }

  const changeCategory = (category: number | null) => {
    updateFilters({ category })
    setSearchParams(category === null ? {} : { kategori: String(category) }, {
      replace: true,
    })
  }

  const resetFilters = () => {
    setFilters({ ...DEFAULT_FILTERS, maxPrice: catalogMaxPrice ?? 0 })
    setPage(1)
    setSearchParams({}, { replace: true })
    setShowAllCategories(false)
  }

  const goToPage = (target: number) => {
    if (target < 1 || target > lastPage || target === page) return
    setPage(target)
    window.scrollTo({ top: 0, behavior: "smooth" })
  }

  /* -------------------------------------------------------
   * FETCH PRODUCTS
   * Filtering and pagination are handled by Laravel.
   * ----------------------------------------------------- */

  useEffect(() => {
    let cancelled = false
    const { search, category, minPrice, maxPrice, minRating, sort } = filters

    const params = new URLSearchParams({
      page: String(page),
      per_page: String(PER_PAGE),
      sort,
    })

    if (search.trim()) params.set("search", search.trim())
    if (category !== null) params.set("category_id", String(category))
    if (minPrice > 0) params.set("min_price", String(minPrice))
    if (catalogMaxPrice !== null && maxPrice < catalogMaxPrice) {
      params.set("max_price", String(maxPrice))
    }
    if (minRating > 0) params.set("min_rating", String(minRating))

    setLoading(true)
    setProductError("")

    apiFetch<ProductResponse>(`/products?${params.toString()}`)
      .then((response) => {
        if (cancelled) return

        const normalizedProducts = (response.data ?? []).map(normalizeProduct)
        const responseLastPage = Math.max(
          1,
          toNumber(response.meta?.last_page, 1),
        )

        setProducts(normalizedProducts)
        setTotal(toNumber(response.meta?.total, normalizedProducts.length))
        setLastPage(responseLastPage)

        // Jika data berubah dan halaman aktif tidak lagi tersedia,
        // kembalikan ke halaman terakhir yang valid.
        if (page > responseLastPage) setPage(responseLastPage)
      })
      .catch((error: unknown) => {
        if (cancelled) return
        console.error("Gagal memuat produk katalog:", error)
        setProducts([])
        setTotal(0)
        setLastPage(1)
        setProductError(getErrorMessage(error))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [filters, page, reloadKey, catalogMaxPrice])

  useEffect(() => {
    let cancelled = false

    setPriceLimitError("")
    apiFetch<ProductResponse>("/products?page=1&per_page=1&sort=termahal")
      .then((response) => {
        if (cancelled) return

        const highestPrice = toNumber(response.data?.[0]?.price)
        setCatalogMaxPrice(highestPrice)
        setFilters((previous) => ({
          ...previous,
          maxPrice:
            previous.maxPrice === 0
              ? highestPrice
              : Math.min(previous.maxPrice, highestPrice),
        }))
      })
      .catch((error: unknown) => {
        if (cancelled) return
        console.error("Gagal memuat harga produk tertinggi:", error)
        setPriceLimitError(getErrorMessage(error))
      })

    return () => {
      cancelled = true
    }
  }, [reloadKey])

  /* -------------------------------------------------------
   * FETCH CATEGORIES
   * ----------------------------------------------------- */

  useEffect(() => {
    let cancelled = false

    apiFetch<CategoryResponse>("/categories")
      .then((response) => {
        if (!cancelled) setCategories(response.data ?? [])
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          console.error("Gagal memuat kategori:", error)
        }
      })
      .finally(() => {
        if (!cancelled) setCategoryLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [])

  /* -------------------------------------------------------
   * DERIVED DATA
   * ----------------------------------------------------- */

  const categoryOptions = useMemo<CategoryOption[]>(() => {
    const allProductCount = categories.reduce(
      (sum, category) => sum + toNumber(category.products_count),
      0,
    )

    return [
      {
        id: null,
        name: "Semua Kategori",
        count: allProductCount,
      },
      ...categories.map((category) => ({
        id: category.id,
        name: category.name,
        count: toNumber(category.products_count),
      })),
    ]
  }, [categories])

  const selectedCategoryName = categories.find(
    (category) => category.id === filters.category,
  )?.name

  const visibleCategories = useMemo(() => {
    if (showAllCategories) return categoryOptions

    const preview = categoryOptions.slice(0, CATEGORY_PREVIEW_LIMIT)
    const selectedCategory = categoryOptions.find(
      (category) => category.id === filters.category,
    )

    // Kategori terpilih tetap terlihat meskipun berada di luar preview.
    if (
      selectedCategory &&
      !preview.some((category) => category.id === selectedCategory.id)
    ) {
      return [...preview, selectedCategory]
    }

    return preview
  }, [categoryOptions, filters.category, showAllCategories])

  const hasActiveFilters =
    filters.search.trim() !== "" ||
    filters.category !== null ||
    filters.minPrice !== DEFAULT_FILTERS.minPrice ||
    (catalogMaxPrice !== null && filters.maxPrice !== catalogMaxPrice) ||
    filters.minRating !== DEFAULT_FILTERS.minRating ||
    filters.sort !== DEFAULT_FILTERS.sort

  const activeFilterCount = [
    filters.search.trim() !== "",
    filters.category !== null,
    filters.minPrice !== DEFAULT_FILTERS.minPrice ||
      (catalogMaxPrice !== null && filters.maxPrice !== catalogMaxPrice),
    filters.minRating !== DEFAULT_FILTERS.minRating,
  ].filter(Boolean).length

  const [isMobile, setIsMobile] = useState(() => window.innerWidth < 1024)
  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 1024)
    window.addEventListener("resize", handleResize)
    return () => window.removeEventListener("resize", handleResize)
  }, [])

  const styles: Record<string, CSSProperties> = {
    page: { boxSizing: "border-box", width: "100%", maxWidth: 1280, margin: "0 auto", padding: isMobile ? "20px 16px" : "32px 24px", color: "#1f2937" },
    breadcrumb: { display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8, marginBottom: isMobile ? 16 : 24, color: "#9ca3af", fontSize: 12 },
    linkButton: { cursor: "pointer", border: 0, background: "transparent", padding: 0, color: "#DF401F", font: "inherit" },
    heading: { margin: "0 0 18px", fontSize: isMobile ? "1.45rem" : "1.8rem", fontWeight: 800, color: "#1f2937" },
    searchRow: { display: "flex", flexWrap: "wrap", gap: 10, marginBottom: isMobile ? 18 : 24 },
    searchWrap: { position: "relative", minWidth: 200, flex: "1 1 200px" },
    searchIcon: { position: "absolute", left: 14, top: "50%", transform: "translateY(-50%)", color: "#9ca3af", fontSize: 14, pointerEvents: "none" },
    field: { boxSizing: "border-box", width: "100%", minHeight: 42, border: "1px solid #e5e7eb", borderRadius: 6, background: "#fff", padding: "9px 12px", color: "#111827", fontSize: 14, outline: "none" },
    select: { minHeight: 42, width: isMobile ? "100%" : "auto", minWidth: isMobile ? undefined : 170, border: "1px solid #e5e7eb", borderRadius: 6, background: "#fff", padding: "9px 12px", fontSize: 14, color: "#111827" },
    layout: { display: "grid", gridTemplateColumns: isMobile ? "minmax(0, 1fr)" : "250px minmax(0, 1fr)", alignItems: "start", gap: isMobile ? 18 : 24 },
    sidebar: { minWidth: 0, height: "fit-content", overflow: "hidden", border: "1px solid #e5e7eb", borderRadius: 12, background: "#fff", position: isMobile ? "static" : "sticky", top: 88 },
    filterHeader: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, padding: 16 },
    filterTitle: { margin: 0, fontSize: 14, fontWeight: 600, color: "#111827" },
    activeBadge: { borderRadius: 999, background: "rgba(223,64,31,.1)", padding: "2px 8px", fontSize: 10, fontWeight: 600, color: "#DF401F" },
    smallButton: { border: 0, background: "transparent", color: "#DF401F", fontSize: 12, cursor: "pointer", padding: 0 },
    toggleButton: { display: isMobile ? "inline-flex" : "none", alignItems: "center", gap: 6, border: 0, borderRadius: 8, background: "#f9fafb", padding: "8px 12px", color: "#374151", fontSize: 12, fontWeight: 600, cursor: "pointer" },
    filterContent: { display: !isMobile || showMobileFilters ? "block" : "none", borderTop: "1px solid #f3f4f6", padding: 16 },
    section: { borderBottom: "1px solid #f3f4f6", paddingBottom: 20, marginBottom: 20 },
    sectionLast: { paddingTop: 0 },
    sectionTitle: { margin: "0 0 12px", fontSize: 12, fontWeight: 600, color: "#1f2937" },
    categoryList: { display: "flex", flexDirection: "column", gap: 4 },
    categoryLabel: { display: "flex", alignItems: "center", gap: 10, padding: "6px 0", cursor: "pointer", fontSize: 14 },
    muted: { color: "#6b7280" },
    count: { color: "#9ca3af", fontSize: 11, fontVariantNumeric: "tabular-nums" },
    moreButton: { display: "inline-flex", alignItems: "center", gap: 6, marginTop: 12, border: 0, background: "transparent", color: "#DF401F", fontSize: 14, cursor: "pointer", padding: 0 },
    priceLine: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12, fontSize: 12 },
    range: { width: "100%", accentColor: "#DF401F", cursor: "pointer" },
    rangeEnds: { display: "flex", justifyContent: "space-between", marginTop: 4, color: "#9ca3af", fontSize: 10 },
    ratingList: { display: "flex", flexDirection: "column", gap: 8 },
    ratingButton: { display: "flex", alignItems: "center", gap: 8, border: 0, background: "transparent", padding: 0, cursor: "pointer", textAlign: "left" },
    stars: { display: "flex", alignItems: "center", gap: 2, color: "#facc15" },
    summary: { display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 10, marginBottom: 16, fontSize: 14, color: "#6b7280" },
    categoryChip: { display: "inline-flex", alignItems: "center", gap: 7, border: 0, borderRadius: 999, background: "#FFF1ED", padding: "5px 11px", color: "#DF401F", fontSize: 12, fontWeight: 600, cursor: "pointer" },
    productGrid: { display: "grid", gridTemplateColumns: isMobile ? "repeat(2, minmax(0, 1fr))" : "repeat(auto-fill, minmax(min(100%, 200px), 1fr))", gap: isMobile ? 12 : 18 },
    skeleton: { minHeight: isMobile ? 260 : 310, border: "1px solid #e5e7eb", borderRadius: 14, background: "#f3f4f6" },
    messageBox: { border: "1px solid #e5e7eb", borderRadius: 14, background: "#fff", padding: "64px 20px", textAlign: "center" },
    messageIcon: { marginBottom: 14, fontSize: 48 },
    messageTitle: { margin: "0 0 8px", color: "#1f2937" },
    messageText: { margin: "0 0 20px", color: "#6b7280", fontSize: 14 },
    primaryButton: { minHeight: 40, border: "1px solid transparent", borderRadius: 6, background: "#DF401F", padding: "10px 24px", color: "#fff", fontSize: 14, fontWeight: 500, cursor: "pointer" },
    pagination: { display: "flex", flexWrap: "wrap", justifyContent: "center", alignItems: "center", gap: 6, marginTop: 32 },
    pageButton: { display: "inline-flex", alignItems: "center", justifyContent: "center", width: 38, height: 38, border: "1px solid #e5e7eb", borderRadius: 8, background: "#fff", color: "#374151", cursor: "pointer" },
  }

  return (
    <div style={styles.page}>
      <nav style={styles.breadcrumb} aria-label="Breadcrumb">
        <button type="button" onClick={() => navigate("home")} style={styles.linkButton}>Beranda</button>
        <span aria-hidden="true">/</span>
        <span style={{ fontWeight: 600, color: "#1f2937" }}>Katalog Produk</span>
      </nav>

      <h1 style={styles.heading}>Katalog Produk</h1>

      <div style={styles.searchRow}>
        <div style={styles.searchWrap}>
          <FaSearch aria-hidden="true" style={styles.searchIcon} />
          <input
            type="search"
            style={{ ...styles.field, paddingLeft: 40 }}
            placeholder="Cari produk oleh-oleh..."
            aria-label="Cari produk"
            value={filters.search}
            onChange={(event) => updateFilters({ search: event.target.value })}
          />
        </div>
        <select
          style={styles.select}
          aria-label="Urutkan produk"
          value={filters.sort}
          onChange={(event) => updateFilters({ sort: event.target.value })}
        >
          {SORT_OPTIONS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </div>

      <div style={styles.layout}>
        <aside style={styles.sidebar} aria-label="Filter produk">
          <div style={styles.filterHeader}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
              <h2 style={styles.filterTitle}>Filter Produk</h2>
              {activeFilterCount > 0 && <span style={styles.activeBadge}>{activeFilterCount} aktif</span>}
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 12, flexShrink: 0 }}>
              <button type="button" onClick={resetFilters} disabled={!hasActiveFilters} style={{ ...styles.smallButton, opacity: hasActiveFilters ? 1 : .4, cursor: hasActiveFilters ? "pointer" : "not-allowed" }}>Reset</button>
              <button
                type="button"
                onClick={() => setShowMobileFilters((previous) => !previous)}
                aria-expanded={showMobileFilters}
                aria-controls="catalog-filter-content"
                style={styles.toggleButton}
              >
                {showMobileFilters ? "Tutup" : "Tampilkan Filter"}
                {showMobileFilters ? <FaChevronUp size={10} /> : <FaChevronDown size={10} />}
              </button>
            </div>
          </div>

          <div id="catalog-filter-content" style={styles.filterContent}>
            <section style={styles.section}>
              <h3 style={styles.sectionTitle}>Kategori</h3>
              <div style={styles.categoryList} aria-busy={categoryLoading}>
                {visibleCategories.map(({ id, name, count }) => {
                  const active = filters.category === id
                  return (
                    <label key={id ?? "all"} style={styles.categoryLabel}>
                      <input
                        type="radio"
                        name="catalog-category"
                        value={id ?? "all"}
                        checked={active}
                        onChange={() => changeCategory(id)}
                        style={{ width: 16, height: 16, flexShrink: 0, accentColor: "#DF401F", cursor: "pointer" }}
                      />
                      <span style={{ minWidth: 0, flex: 1, color: active ? "#DF401F" : "#4b5563" }}>{name}</span>
                      <span style={styles.count}>{count}</span>
                    </label>
                  )
                })}
              </div>
              {!categoryLoading && categoryOptions.length > CATEGORY_PREVIEW_LIMIT && (
                <button type="button" onClick={() => setShowAllCategories((previous) => !previous)} aria-expanded={showAllCategories} style={styles.moreButton}>
                  {showAllCategories ? "Show less" : "Show more"}
                  {showAllCategories ? <FaChevronUp size={10} /> : <FaChevronDown size={10} />}
                </button>
              )}
            </section>

            <section style={styles.section}>
              <h3 style={styles.sectionTitle}>Rentang Harga</h3>
              <div style={styles.priceLine}>
                <span style={{ color: "#6b7280" }}>Maksimal</span>
                <strong style={{ color: "#111827" }}>{formatPrice(filters.maxPrice)}</strong>
              </div>
              <input
                id="catalog-max-price"
                type="range"
                min={0}
                max={catalogMaxPrice ?? 0}
                step={5000}
                value={filters.maxPrice}
                disabled={catalogMaxPrice === null || catalogMaxPrice === 0}
                onChange={(event) => updateFilters({ minPrice: 0, maxPrice: Number(event.target.value) })}
                style={{ ...styles.range, opacity: catalogMaxPrice === null || catalogMaxPrice === 0 ? .4 : 1 }}
                aria-label="Harga maksimal"
              />
              <div style={styles.rangeEnds}>
                <span>Rp 0</span>
                <span>{formatPrice(catalogMaxPrice ?? 0)}</span>
              </div>
            </section>

            <section style={styles.sectionLast}>
              <h3 style={styles.sectionTitle}>Rating Produk</h3>
              <div style={styles.ratingList}>
                {RATING_OPTIONS.map((rating) => {
                  const active = filters.minRating === rating
                  return (
                    <button key={rating} type="button" onClick={() => updateFilters({ minRating: rating })} aria-pressed={active} style={styles.ratingButton}>
                      <span style={styles.stars}>
                        {Array.from({ length: 5 }, (_, index) => (
                          <FaStar key={index} size={11} style={{ opacity: rating === 0 || index < Math.floor(rating) ? 1 : .25 }} />
                        ))}
                      </span>
                      <span style={{ fontSize: 12, color: active ? "#DF401F" : "#6b7280" }}>{rating === 0 ? "Semua rating" : `${rating}+`}</span>
                      {active && <span style={{ marginLeft: "auto", color: "#DF401F" }}><FaCheck size={11} /></span>}
                    </button>
                  )
                })}
              </div>
            </section>
          </div>
        </aside>

        <section aria-label="Daftar produk">
          <div style={styles.summary}>
            <p style={{ margin: 0 }}>
              Menampilkan <strong style={{ color: "#1f2937" }}>{total}</strong> produk
              {activeFilterCount > 0 && <span style={{ marginLeft: 6, fontSize: 12, color: "#9ca3af" }}>({activeFilterCount} filter aktif)</span>}
            </p>
            {filters.category !== null && (
              <button type="button" style={styles.categoryChip} onClick={() => changeCategory(null)} title="Hapus filter kategori">
                {selectedCategoryName ?? "Kategori dipilih"} <FaTimes aria-hidden="true" />
              </button>
            )}
          </div>

          {loading ? (
            <div style={styles.productGrid} aria-label="Memuat produk">
              {Array.from({ length: PER_PAGE }, (_, index) => <div style={styles.skeleton} key={index} />)}
            </div>
          ) : productError ? (
            <div style={styles.messageBox} role="alert">
              <div style={styles.messageIcon}>⚠️</div>
              <h3 style={styles.messageTitle}>Gagal memuat produk</h3>
              <p style={styles.messageText}>{productError}</p>
              <button type="button" style={styles.primaryButton} onClick={() => setReloadKey((current) => current + 1)}>Coba lagi</button>
            </div>
          ) : products.length > 0 ? (
            <>
              <div style={styles.productGrid}>
                {products.map((product) => (
                  <ProductCard key={product.id} product={product} navigate={navigate} onAddToCart={onAddToCart} />
                ))}
              </div>

              {lastPage > 1 && (
                <nav style={styles.pagination} aria-label="Pagination produk">
                  <button
                    type="button"
                    onClick={() => goToPage(page - 1)}
                    disabled={page === 1}
                    style={{ ...styles.pageButton, background: page === 1 ? "#f9fafb" : "#fff", color: page === 1 ? "#d1d5db" : "#374151", cursor: page === 1 ? "not-allowed" : "pointer" }}
                    aria-label="Halaman sebelumnya"
                  ><FaChevronLeft aria-hidden="true" /></button>

                  {getPaginationPages(page, lastPage).map((pageNumber, index) =>
                    pageNumber === -1 ? (
                      <span key={`ellipsis-${index}`} style={{ display: "inline-flex", width: 30, justifyContent: "center", color: "#9ca3af" }}>…</span>
                    ) : (
                      <button
                        type="button"
                        key={pageNumber}
                        onClick={() => goToPage(pageNumber)}
                        style={{
                          ...styles.pageButton,
                          borderColor: pageNumber === page ? "#DF401F" : "#e5e7eb",
                          background: pageNumber === page ? "#DF401F" : "#fff",
                          color: pageNumber === page ? "#fff" : "#374151",
                          fontWeight: pageNumber === page ? 700 : 400,
                        }}
                        aria-current={pageNumber === page ? "page" : undefined}
                        aria-label={`Halaman ${pageNumber}`}
                      >{pageNumber}</button>
                    ),
                  )}

                  <button
                    type="button"
                    onClick={() => goToPage(page + 1)}
                    disabled={page === lastPage}
                    style={{ ...styles.pageButton, background: page === lastPage ? "#f9fafb" : "#fff", color: page === lastPage ? "#d1d5db" : "#374151", cursor: page === lastPage ? "not-allowed" : "pointer" }}
                    aria-label="Halaman berikutnya"
                  ><FaChevronRight aria-hidden="true" /></button>
                </nav>
              )}
            </>
          ) : (
            <div style={styles.messageBox}>
              <div style={styles.messageIcon}>🔍</div>
              <h3 style={styles.messageTitle}>Produk tidak ditemukan</h3>
              <p style={{ ...styles.messageText, color: "#9ca3af" }}>Coba kata kunci lain atau ubah filter pencarian.</p>
              <button type="button" style={styles.primaryButton} onClick={resetFilters}>Reset Filter</button>
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
