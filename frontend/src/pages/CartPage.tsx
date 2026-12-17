import { useEffect, useMemo, useState } from 'react'
import type { Dispatch, SetStateAction, CSSProperties } from 'react'
import {
  FiArrowLeft,
  FiArrowRight,
  FiLoader,
  FiMinus,
  FiPackage,
  FiPlus,
  FiShoppingCart,
  FiTrash2,
} from 'react-icons/fi'

import { formatPrice } from '../data'
import { apiFetch, storageUrl } from '../api/client'
import type { Page } from '../App'

interface CartProduct {
  id: number
  name: string
  price: string | number
  stock: number
  /** Berat satu produk dalam gram. */
  weight: number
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
  image?: string | null
}

interface CartItem {
  id: number
  product_id: number
  quantity: number
  subtotal: number
  product: CartProduct
}

interface CartResponse {
  success: boolean
  message: string
  data: {
    id: number
    user_id: number
    items: CartItem[]
    total_items: number
    subtotal: number
  }
}

interface CartItemResponse {
  success: boolean
  message: string
  data: CartItem
}

interface CartActionResponse {
  success: boolean
  message: string
}

interface CartPageProps {
  cart: CartItem[]
  setCart: Dispatch<SetStateAction<CartItem[]>>
  navigate: (page: Page) => void
}

const getProductImage = (item: CartItem): string => {
  const imageUrl =
    item.product.images?.find((image) => image.is_primary)?.url ??
    item.product.images?.[0]?.url ??
    item.product.images?.find((image) => image.is_primary)?.path ??
    item.product.images?.[0]?.path ??
    item.product.image ??
    ''

  return storageUrl(imageUrl)
}

const getErrorMessage = (error: unknown, fallback: string): string =>
  error instanceof Error ? error.message : fallback

function CartItemImage({ src, name }: { src: string; name: string }) {
  const [failed, setFailed] = useState(false)

  return src && !failed ?
      <img
        src={src}
        alt={name}
        loading='lazy'
        style={{
          width: 64,
          height: 64,
          flexShrink: 0,
          borderRadius: 8,
          background: '#f9fafb',
          objectFit: 'cover',
        }}
        onError={() => setFailed(true)}
      />
    : <div
        role='img'
        aria-label={name}
        style={{
          display: 'flex',
          width: 64,
          height: 64,
          flexShrink: 0,
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: 8,
          background: '#f9fafb',
        }}
      >
        <FiPackage
          style={{ width: 28, height: 28, color: '#d1d5db' }}
          aria-hidden='true'
        />
      </div>
}

const formatWeight = (weightInGrams: number): string => {
  if (!Number.isFinite(weightInGrams) || weightInGrams <= 0) {
    return '0 g'
  }

  if (weightInGrams >= 1000) {
    const kilograms = weightInGrams / 1000
    return `${kilograms.toLocaleString('id-ID', {
      maximumFractionDigits: 2,
    })} kg (${weightInGrams.toLocaleString('id-ID')} g)`
  }

  return `${weightInGrams.toLocaleString('id-ID')} g`
}

export default function CartPage({ cart, setCart, navigate }: CartPageProps) {
  const [loading, setLoading] = useState(true)
  const [updatingIds, setUpdatingIds] = useState<Set<number>>(() => new Set())
  const [isClearing, setIsClearing] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let isActive = true

    const loadCart = async () => {
      try {
        setError('')
        const response = await apiFetch<CartResponse>('/cart')

        if (isActive) {
          setCart(response.data.items ?? [])
        }
      } catch (err) {
        console.error('Gagal mengambil keranjang:', err)

        if (isActive) {
          setError(getErrorMessage(err, 'Gagal mengambil data keranjang.'))
        }
      } finally {
        if (isActive) setLoading(false)
      }
    }

    loadCart()

    return () => {
      isActive = false
    }
  }, [setCart])

  const validItems = useMemo(
    () => cart.filter((item) => Boolean(item?.product)),
    [cart],
  )

  const totalItems = useMemo(
    () =>
      validItems.reduce((total, item) => total + Number(item.quantity || 0), 0),
    [validItems],
  )

  const subtotal = useMemo(
    () =>
      validItems.reduce((total, item) => {
        const serverSubtotal = Number(item.subtotal)

        const itemTotal =
          item.subtotal != null && Number.isFinite(serverSubtotal) ?
            serverSubtotal
          : Number(item.product.price || 0) * Number(item.quantity || 0)

        return total + itemTotal
      }, 0),
    [validItems],
  )

  // Berat produk dikalikan jumlah unit yang ada di keranjang.
  const totalWeight = useMemo(
    () =>
      validItems.reduce((total, item) => {
        const productWeight = Number(item.product.weight || 0)
        const quantity = Number(item.quantity || 0)

        return total + productWeight * quantity
      }, 0),
    [validItems],
  )

  const setItemUpdating = (itemId: number, isUpdating: boolean) => {
    setUpdatingIds((previous) => {
      const next = new Set(previous)

      if (isUpdating) {
        next.add(itemId)
      } else {
        next.delete(itemId)
      }

      return next
    })
  }

  const updateQty = async (item: CartItem, quantity: number) => {
    if (updatingIds.has(item.id) || isClearing) return

    if (quantity <= 0) {
      await removeItem(item.id)
      return
    }

    if (quantity > item.product.stock) {
      setError('Jumlah produk melebihi stok yang tersedia.')
      return
    }

    try {
      setItemUpdating(item.id, true)
      setError('')

      const response = await apiFetch<CartItemResponse>(
        `/cart/items/${item.id}`,
        {
          method: 'PUT',
          body: JSON.stringify({ quantity }),
        },
      )

      setCart((previous) =>
        previous.map((cartItem) =>
          cartItem.id === item.id ? response.data : cartItem,
        ),
      )
    } catch (err) {
      console.error('Gagal memperbarui quantity:', err)
      setError(getErrorMessage(err, 'Gagal memperbarui jumlah produk.'))
    } finally {
      setItemUpdating(item.id, false)
    }
  }

  const removeItem = async (itemId: number) => {
    if (updatingIds.has(itemId) || isClearing) return

    try {
      setItemUpdating(itemId, true)
      setError('')

      await apiFetch<CartActionResponse>(`/cart/items/${itemId}`, {
        method: 'DELETE',
      })

      setCart((previous) => previous.filter((item) => item.id !== itemId))
    } catch (err) {
      console.error('Gagal menghapus item:', err)
      setError(getErrorMessage(err, 'Gagal menghapus produk.'))
    } finally {
      setItemUpdating(itemId, false)
    }
  }

  const clearCart = async () => {
    if (validItems.length === 0 || isClearing) return

    const confirmed = window.confirm(
      'Apakah kamu yakin ingin menghapus semua produk dari keranjang?',
    )

    if (!confirmed) return

    try {
      setIsClearing(true)
      setError('')

      await apiFetch<CartActionResponse>('/cart', {
        method: 'DELETE',
      })

      setCart([])
    } catch (err) {
      console.error('Gagal mengosongkan keranjang:', err)
      setError(getErrorMessage(err, 'Gagal mengosongkan keranjang.'))
    } finally {
      setIsClearing(false)
    }
  }

  const isBusy = updatingIds.size > 0 || isClearing

  const [isMobile, setIsMobile] = useState(() => window.innerWidth < 768)
  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 768)
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  const styles: Record<string, CSSProperties> = {
    page: {
      width: '100%',
      maxWidth: 1280,
      boxSizing: 'border-box',
      margin: '0 auto',
      padding: '24px 16px',
    },
    loading: {
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      textAlign: 'center',
      padding: '96px 24px',
    },
    breadcrumb: {
      display: 'flex',
      alignItems: 'center',
      gap: 8,
      marginBottom: 24,
      fontSize: 14,
    },
    breadcrumbButton: {
      border: 0,
      borderRadius: 4,
      padding: 0,
      background: 'transparent',
      color: '#DF401F',
      fontWeight: 500,
      cursor: 'pointer',
    },
    headingRow: {
      display: 'flex',
      flexWrap: 'wrap',
      alignItems: 'flex-end',
      justifyContent: 'space-between',
      gap: 12,
      marginBottom: 24,
    },
    title: {
      margin: 0,
      color: '#111827',
      fontSize: 24,
      fontWeight: 700,
      letterSpacing: '-.02em',
    },
    subtitle: { margin: '4px 0 0', color: '#6b7280', fontSize: 14 },
    itemBadge: {
      borderRadius: 999,
      background: '#fff7ed',
      padding: '4px 12px',
      color: '#DF401F',
      fontSize: 14,
      fontWeight: 500,
    },
    error: {
      display: 'flex',
      alignItems: 'flex-start',
      justifyContent: 'space-between',
      gap: 12,
      marginBottom: 20,
      border: '1px solid #fecaca',
      borderRadius: 12,
      background: '#fef2f2',
      padding: '12px 16px',
      color: '#b91c1c',
      fontSize: 14,
    },
    empty: {
      border: '1px solid #f3f4f6',
      borderRadius: 16,
      background: '#fff',
      padding: '80px 20px',
      textAlign: 'center',
      boxShadow: '0 1px 2px rgba(0,0,0,.04)',
    },
    emptyIcon: {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      width: 80,
      height: 80,
      margin: '0 auto 20px',
      borderRadius: '50%',
      background: '#f9fafb',
      color: '#d1d5db',
    },
    emptyTitle: {
      margin: '0 0 8px',
      color: '#111827',
      fontSize: 20,
      fontWeight: 700,
    },
    emptyText: {
      maxWidth: 380,
      margin: '0 auto 28px',
      color: '#6b7280',
      fontSize: 14,
      lineHeight: 1.6,
    },
    primaryButton: {
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      border: 0,
      borderRadius: 12,
      background: '#DF401F',
      padding: '12px 24px',
      color: '#fff',
      fontSize: 14,
      fontWeight: 600,
      cursor: 'pointer',
    },
    contentGrid: {
      display: 'grid',
      gridTemplateColumns: isMobile ? 'minmax(0, 1fr)' : 'minmax(0, 1fr) 360px',
      alignItems: 'start',
      gap: 24,
    },
    cartList: {
      display: 'flex',
      flexDirection: 'column',
      gap: 16,
      minWidth: 0,
    },
    listHeader: {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      border: '1px solid #f3f4f6',
      borderRadius: 12,
      background: '#fff',
      padding: '12px 16px',
      boxShadow: '0 1px 2px rgba(0,0,0,.04)',
    },
    sectionTitle: {
      margin: 0,
      color: '#1f2937',
      fontSize: 14,
      fontWeight: 600,
    },
    mutedSmall: { margin: '2px 0 0', color: '#6b7280', fontSize: 12 },
    textButton: {
      display: 'inline-flex',
      alignItems: 'center',
      gap: 6,
      border: 0,
      borderRadius: 8,
      background: 'transparent',
      padding: '8px',
      color: '#dc2626',
      fontSize: 14,
      fontWeight: 500,
      cursor: 'pointer',
    },
    item: {
      display: 'grid',
      gridTemplateColumns:
        isMobile ? '64px minmax(0,1fr)' : '96px minmax(0,1fr) auto',
      alignItems: 'start',
      gap: 16,
      border: '1px solid #f3f4f6',
      borderRadius: 12,
      background: '#fff',
      padding: isMobile ? 12 : 20,
      boxShadow: '0 1px 2px rgba(0,0,0,.04)',
    },
    productInfo: { minWidth: 0 },
    category: {
      margin: '0 0 4px',
      color: '#9ca3af',
      fontSize: 12,
      textTransform: 'capitalize',
    },
    productName: {
      margin: 0,
      color: '#111827',
      fontSize: 15,
      fontWeight: 600,
      lineHeight: 1.4,
      overflowWrap: 'anywhere',
    },
    detail: { margin: '6px 0 0', color: '#6b7280', fontSize: 12 },
    price: {
      margin: '8px 0 0',
      color: '#DF401F',
      fontSize: 14,
      fontWeight: 700,
    },
    stockWarning: { margin: '4px 0 0', color: '#d97706', fontSize: 12 },
    actions: {
      gridColumn: isMobile ? '1 / -1' : 'auto',
      display: 'flex',
      flexDirection: isMobile ? 'row' : 'column',
      alignItems: isMobile ? 'center' : 'flex-end',
      justifyContent: 'space-between',
      gap: 12,
      width: isMobile ? '100%' : 'auto',
    },
    iconButton: {
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      border: 0,
      borderRadius: 8,
      background: 'transparent',
      padding: 8,
      color: '#9ca3af',
      cursor: 'pointer',
    },
    quantity: {
      display: 'flex',
      alignItems: 'center',
      overflow: 'hidden',
      border: '1px solid #e5e7eb',
      borderRadius: 8,
    },
    quantityButton: {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      width: 36,
      height: 36,
      border: 0,
      background: '#f9fafb',
      color: '#4b5563',
      cursor: 'pointer',
    },
    quantityValue: {
      minWidth: 40,
      padding: '0 8px',
      color: '#111827',
      textAlign: 'center',
      fontSize: 14,
      fontWeight: 600,
      fontVariantNumeric: 'tabular-nums',
    },
    lineTotal: {
      margin: 0,
      color: '#111827',
      textAlign: 'right',
      fontSize: 14,
      fontWeight: 700,
    },
    summaryAside: { position: isMobile ? 'static' : 'sticky', top: 96 },
    summary: {
      border: '1px solid #f3f4f6',
      borderRadius: 16,
      background: '#fff',
      padding: isMobile ? 20 : 24,
      boxShadow: '0 1px 2px rgba(0,0,0,.04)',
    },
    summaryTitle: {
      margin: 0,
      color: '#111827',
      fontSize: 18,
      fontWeight: 700,
    },
    summaryIntro: { margin: '4px 0 0', color: '#6b7280', fontSize: 14 },
    summaryRows: {
      display: 'flex',
      flexDirection: 'column',
      gap: 16,
      margin: '20px 0',
    },
    summaryRow: {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 12,
      color: '#6b7280',
      fontSize: 14,
    },
    summaryValue: {
      color: '#111827',
      fontWeight: 600,
      fontVariantNumeric: 'tabular-nums',
    },
    totalBlock: { borderTop: '1px dashed #e5e7eb', paddingTop: 16 },
    totalRow: {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 12,
      marginBottom: 20,
    },
    totalLabel: { color: '#1f2937', fontWeight: 600 },
    totalValue: {
      color: '#DF401F',
      fontSize: 20,
      fontWeight: 700,
      fontVariantNumeric: 'tabular-nums',
    },
    checkoutButton: {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      width: '100%',
      boxSizing: 'border-box',
      border: 0,
      borderRadius: 12,
      background: '#DF401F',
      padding: '14px 16px',
      color: '#fff',
      fontSize: 14,
      fontWeight: 600,
      cursor: 'pointer',
    },
    continueButton: {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      width: '100%',
      marginTop: 8,
      border: 0,
      borderRadius: 12,
      background: 'transparent',
      padding: '12px 16px',
      color: '#6b7280',
      fontSize: 14,
      fontWeight: 500,
      cursor: 'pointer',
    },
    footnote: {
      margin: '16px 0 0',
      color: '#9ca3af',
      textAlign: 'center',
      fontSize: 12,
      lineHeight: 1.6,
    },
  }

  if (loading) {
    return (
      <main
        style={styles.loading}
        aria-live='polite'
      >
        <FiLoader
          style={{
            width: 36,
            height: 36,
            marginBottom: 16,
            color: '#DF401F',
            animation: 'cart-spin 1s linear infinite',
          }}
          aria-hidden='true'
        />
        <h2
          style={{
            margin: '0 0 8px',
            color: '#1f2937',
            fontSize: 18,
            fontWeight: 600,
          }}
        >
          Memuat keranjang...
        </h2>
        <p style={{ margin: 0, color: '#6b7280', fontSize: 14 }}>
          Mengambil data keranjang belanja.
        </p>
      </main>
    )
  }

  return (
    <main style={styles.page}>
      <nav
        aria-label='Breadcrumb'
        style={styles.breadcrumb}
      >
        <button
          type='button'
          onClick={() => navigate('home')}
          style={styles.breadcrumbButton}
        >
          Beranda
        </button>
        <span
          style={{ color: '#d1d5db' }}
          aria-hidden='true'
        >
          /
        </span>
        <span
          style={{ color: '#374151', fontWeight: 500 }}
          aria-current='page'
        >
          Keranjang Belanja
        </span>
      </nav>

      <div style={styles.headingRow}>
        <div>
          <h1 style={styles.title}>Keranjang Belanja</h1>
          <p style={styles.subtitle}>
            Periksa produk dan jumlah pesanan sebelum melanjutkan.
          </p>
        </div>
        {validItems.length > 0 && (
          <span style={styles.itemBadge}>{totalItems} item</span>
        )}
      </div>

      {error && (
        <div
          role='alert'
          style={styles.error}
        >
          <p style={{ margin: 0 }}>{error}</p>
          <button
            type='button'
            onClick={() => setError('')}
            aria-label='Tutup pesan error'
            style={{ ...styles.iconButton, color: '#dc2626' }}
          >
            ×
          </button>
        </div>
      )}

      {validItems.length === 0 ?
        <section style={styles.empty}>
          <div style={styles.emptyIcon}>
            <FiShoppingCart
              style={{ width: 36, height: 36 }}
              aria-hidden='true'
            />
          </div>
          <h2 style={styles.emptyTitle}>Keranjang masih kosong</h2>
          <p style={styles.emptyText}>
            Belum ada produk yang ditambahkan. Yuk, temukan oleh-oleh favoritmu!
          </p>
          <button
            type='button'
            onClick={() => navigate('catalog')}
            style={styles.primaryButton}
          >
            <FiShoppingCart aria-hidden='true' /> Mulai Belanja
          </button>
        </section>
      : <div style={styles.contentGrid}>
          <section
            aria-label='Daftar produk di keranjang'
            style={styles.cartList}
          >
            <div style={styles.listHeader}>
              <div>
                <h2 style={styles.sectionTitle}>Produk pilihanmu</h2>
                <p style={styles.mutedSmall}>
                  {validItems.length} jenis produk
                </p>
              </div>
              <button
                type='button'
                onClick={clearCart}
                disabled={isBusy}
                style={{ ...styles.textButton, opacity: isBusy ? 0.5 : 1 }}
              >
                {isClearing ?
                  <FiLoader />
                : <FiTrash2 />}
                {isClearing ? 'Menghapus...' : 'Hapus semua'}
              </button>
            </div>

            {validItems.map((item) => {
              const isUpdating = updatingIds.has(item.id)
              const isOutOfStock = item.product.stock <= 0
              const isMaxStock =
                item.quantity >= item.product.stock || isOutOfStock
              const imageUrl = getProductImage(item)

              return (
                <article
                  key={item.id}
                  aria-busy={isUpdating}
                  style={{ ...styles.item, opacity: isUpdating ? 0.6 : 1 }}
                >
                  <CartItemImage
                    src={imageUrl}
                    name={item.product.name}
                  />
                  <div style={styles.productInfo}>
                    {item.product.category?.name && (
                      <p style={styles.category}>
                        {item.product.category.name}
                      </p>
                    )}
                    <h3 style={styles.productName}>{item.product.name}</h3>
                    <p style={styles.detail}>
                      Berat satuan:{' '}
                      {formatWeight(Number(item.product.weight || 0))}
                    </p>
                    <p style={styles.price}>
                      {formatPrice(Number(item.product.price))}
                    </p>
                    {isMaxStock && (
                      <p style={styles.stockWarning}>
                        {isOutOfStock ?
                          'Stok sedang habis'
                        : 'Stok maksimum tercapai'}
                      </p>
                    )}
                  </div>

                  <div style={styles.actions}>
                    <button
                      type='button'
                      onClick={() => removeItem(item.id)}
                      disabled={isUpdating || isBusy}
                      aria-label={`Hapus ${item.product.name} dari keranjang`}
                      title='Hapus produk'
                      style={styles.iconButton}
                    >
                      <FiTrash2 />
                    </button>
                    <div style={styles.quantity}>
                      <button
                        type='button'
                        onClick={() => updateQty(item, item.quantity - 1)}
                        disabled={isUpdating || isBusy}
                        aria-label={`Kurangi jumlah ${item.product.name}`}
                        style={{
                          ...styles.quantityButton,
                          opacity: isUpdating || isBusy ? 0.4 : 1,
                        }}
                      >
                        {isUpdating ?
                          <FiLoader />
                        : <FiMinus />}
                      </button>
                      <span
                        style={styles.quantityValue}
                        aria-live='polite'
                        aria-label={`Jumlah ${item.quantity}`}
                      >
                        {item.quantity}
                      </span>
                      <button
                        type='button'
                        onClick={() => updateQty(item, item.quantity + 1)}
                        disabled={isUpdating || isBusy || isMaxStock}
                        aria-label={`Tambah jumlah ${item.product.name}`}
                        title={
                          isMaxStock ?
                            'Stok maksimum tercapai'
                          : 'Tambah jumlah'
                        }
                        style={{
                          ...styles.quantityButton,
                          opacity: isUpdating || isBusy || isMaxStock ? 0.4 : 1,
                        }}
                      >
                        <FiPlus />
                      </button>
                    </div>
                    <p style={styles.lineTotal}>
                      {formatPrice(
                        Number(item.subtotal) ||
                          Number(item.product.price) * item.quantity,
                      )}
                    </p>
                  </div>
                </article>
              )
            })}
          </section>

          <aside style={styles.summaryAside}>
            <section
              aria-labelledby='order-summary-title'
              style={styles.summary}
            >
              <h2
                id='order-summary-title'
                style={styles.summaryTitle}
              >
                Ringkasan Pesanan
              </h2>
              <p style={styles.summaryIntro}>Periksa kembali pesananmu.</p>

              <div style={styles.summaryRows}>
                <div style={styles.summaryRow}>
                  <span>Subtotal ({totalItems} item)</span>
                  <span style={styles.summaryValue}>
                    {formatPrice(subtotal)}
                  </span>
                </div>
                <div style={styles.summaryRow}>
                  <span
                    style={{ display: 'flex', alignItems: 'center', gap: 8 }}
                  >
                    <FiPackage aria-hidden='true' /> Total berat
                  </span>
                  <span style={{ ...styles.summaryValue, textAlign: 'right' }}>
                    {formatWeight(totalWeight)}
                  </span>
                </div>
              </div>

              <div style={styles.totalBlock}>
                <div style={styles.totalRow}>
                  <span style={styles.totalLabel}>Total belanja</span>
                  <span style={styles.totalValue}>{formatPrice(subtotal)}</span>
                </div>
                <button
                  type='button'
                  onClick={() => navigate('checkout')}
                  disabled={isBusy || validItems.length === 0}
                  style={{
                    ...styles.checkoutButton,
                    opacity: isBusy || validItems.length === 0 ? 0.5 : 1,
                    cursor:
                      isBusy || validItems.length === 0 ?
                        'not-allowed'
                      : 'pointer',
                  }}
                >
                  {isBusy ?
                    <>
                      <FiLoader /> Memproses...
                    </>
                  : <>
                      Lanjut ke Pembayaran <FiArrowRight />
                    </>
                  }
                </button>
                <button
                  type='button'
                  onClick={() => navigate('catalog')}
                  style={styles.continueButton}
                >
                  <FiArrowLeft /> Lanjut Belanja
                </button>
              </div>
              <p style={styles.footnote}>
                Biaya pengiriman akan dihitung pada tahap checkout.
              </p>
            </section>
          </aside>
        </div>
      }
      <style>{`@keyframes cart-spin { to { transform: rotate(360deg); } }`}</style>
    </main>
  )
}
