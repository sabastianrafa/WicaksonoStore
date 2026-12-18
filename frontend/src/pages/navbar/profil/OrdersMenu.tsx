import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import type { FormEvent, ReactNode } from 'react'

import { apiFetch, storageUrl } from '../../../api/client'
import { formatPrice } from '../../../data'
import type { Page } from '../../../App'

import {
  FiShoppingBag,
  FiCalendar,
  FiPackage,
  FiArrowRight,
  FiXCircle,
  FiClock,
  FiCheckCircle,
  FiTruck,
  FiCreditCard,
  FiRefreshCw,
  FiAlertCircle,
  FiShoppingCart,
} from 'react-icons/fi'
import { FaArrowRight } from 'react-icons/fa6'

// ======================================================
// STYLES
// ======================================================

const outlineButton =
  'inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-gray-200 bg-white px-3.5 py-2 text-xs font-semimedium text-gray-600 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-50'

// ======================================================
// TYPES
// ======================================================

interface ProductImage {
  path: string
  url?: string
  is_primary?: boolean
}

interface Product {
  id?: number
  name: string
  image?: string | null
  images?: ProductImage[]
}

interface OrderItem {
  id: number
  product_id?: number | null
  product_name: string
  quantity: number
  price: string | number
  product?: Product | null
}

interface OrderReview {
  product_id: number
}

interface Order {
  id: number
  order_number: string
  order_status: string | { value?: string }
  total: string | number
  created_at: string
  items: OrderItem[]
  reviews?: OrderReview[]
  payment?: {
    status?: string
  } | null
}

interface OrdersMenuProps {
  navigate: (page: Page) => void
}

// ======================================================
// HELPERS
// ======================================================

function getErrorMessage(error: unknown): string {
  return error instanceof Error ?
      error.message
    : 'Terjadi kesalahan. Silakan coba kembali.'
}

function isUnauthorized(error: unknown): boolean {
  return /\b401\b|unauthenticated|unauthorized/i.test(getErrorMessage(error))
}

function getOrderStatus(order: Order): string {
  if (typeof order.order_status === 'string') {
    return order.order_status
  }

  return order.order_status?.value ?? 'pending'
}

function getStatusAppearance(status: string): {
  label: string
  className: string
  icon: ReactNode
} {
  const appearances: Record<
    string,
    { label: string; className: string; icon: ReactNode }
  > = {
    pending: {
      label: 'Menunggu',
      className: 'border-amber-200 bg-amber-50 text-amber-700',
      icon: <FiClock />,
    },
    processing: {
      label: 'Diproses',
      className: 'border-blue-200 bg-blue-50 text-blue-700',
      icon: <FiPackage />,
    },
    confirmed: {
      label: 'Dikonfirmasi',
      className: 'border-blue-200 bg-blue-50 text-blue-700',
      icon: <FiCheckCircle />,
    },
    shipped: {
      label: 'Dikirim',
      className: 'border-indigo-200 bg-indigo-50 text-indigo-700',
      icon: <FiTruck />,
    },
    delivered: {
      label: 'Diterima',
      className: 'border-green-200 bg-green-50 text-green-700',
      icon: <FiCheckCircle />,
    },
    completed: {
      label: 'Selesai',
      className: 'border-green-200 bg-green-50 text-green-700',
      icon: <FiCheckCircle />,
    },
    cancelled: {
      label: 'Dibatalkan',
      className: 'border-gray-200 bg-gray-100 text-gray-600',
      icon: <FiXCircle />,
    },
  }

  return (
    appearances[status] ?? {
      label: status.replace(/_/g, ' '),
      className: 'border-gray-200 bg-gray-50 text-gray-600',
      icon: <FiPackage />,
    }
  )
}

function getProductImage(product?: Product | null): string {
  const images = product?.images ?? []

  const primaryImage = images.find((image) => image.is_primary)

  const imageUrl =
    primaryImage?.url ??
    images[0]?.url ??
    primaryImage?.path ??
    images[0]?.path ??
    product?.image ??
    ''

  return imageUrl ? storageUrl(imageUrl) : ''
}

function getOrderItemProductId(item: OrderItem): number | null {
  return item.product_id ?? item.product?.id ?? null
}

function formatOrderDate(date: string): string {
  const parsedDate = new Date(date)

  if (Number.isNaN(parsedDate.getTime())) {
    return '-'
  }

  return parsedDate.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}

// ======================================================
// REUSABLE COMPONENTS
// ======================================================

function LoadingState({ label = 'Memuat data...' }: { label?: string }) {
  return (
    <div className='flex flex-col items-center justify-center py-12 text-center'>
      <span className='h-8 w-8 animate-spin rounded-full border-2 border-gray-200 border-t-[#DF3E1D]' />

      <p className='mt-4 text-sm font-medium text-gray-700'>{label}</p>

      <p className='mt-1 text-xs text-gray-400'>Mohon tunggu sebentar.</p>
    </div>
  )
}

function ErrorNotice({
  message,
  retry,
}: {
  message: string
  retry?: () => void
}) {
  if (!message) return null

  return (
    <div
      role='alert'
      className='flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4'
    >
      <FiAlertCircle className='mt-0.5 shrink-0 text-lg text-red-600' />

      <div className='min-w-0 flex-1'>
        <p className='text-sm font-semimedium text-red-800'>
          Terjadi Kesalahan
        </p>

        <p className='mt-1 text-sm leading-relaxed text-red-700'>{message}</p>

        {retry && (
          <button
            type='button'
            onClick={retry}
            className='mt-2 text-xs font-semimedium text-red-700 underline'
          >
            Coba lagi
          </button>
        )}
      </div>
    </div>
  )
}

function SuccessNotice({ message }: { message: string }) {
  if (!message) return null

  return (
    <div
      role='status'
      className='flex items-center gap-3 rounded-xl border border-green-100 bg-green-50 p-4'
    >
      <FiCheckCircle className='shrink-0 text-lg text-green-600' />

      <p className='text-sm font-medium text-green-700'>{message}</p>
    </div>
  )
}

// ======================================================
// PAGE HEADER
// ======================================================

function PageHeader({
  total,
  loading,
  onRefresh,
}: {
  total: number
  loading: boolean
  onRefresh: () => void
}) {
  return (
    <section className='overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm'>
      <div className='flex flex-wrap items-center justify-between gap-4 p-5 sm:p-6'>
        <div className='flex items-center gap-3'>
          <div>
            <h1 className='text-xl font-medium tracking-tight text-gray-900'>
              Riwayat Pesanan
            </h1>

            <p className='mt-1 text-sm text-gray-500'>
              Pantau transaksi dan perkembangan pesanan kamu.
            </p>
          </div>
        </div>

        <button
          type='button'
          onClick={onRefresh}
          disabled={loading}
          className='inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-gray-200 bg-white px-3.5 py-2.5 text-sm font-semimedium text-gray-600 transition hover:border-orange-200 hover:bg-orange-50 hover:text-[#DF3E1D] disabled:cursor-not-allowed disabled:opacity-50'
        >
          <FiRefreshCw
            size={15}
            className={loading ? 'animate-spin' : ''}
          />
          Perbarui
        </button>
      </div>

      {!loading && (
        <div className='flex items-center gap-2 border-t border-gray-100 bg-gray-50/70 px-5 py-3 sm:px-6'>
          <FiPackage
            className='text-gray-400'
            size={15}
          />

          <p className='text-xs text-gray-500'>
            Total{' '}
            <span className='font-medium text-gray-800'>{total} pesanan</span>
          </p>
        </div>
      )}
    </section>
  )
}

// ======================================================
// ORDER ITEM
// ======================================================

function OrderItemRow({
  item,
  canReview,
  hasReviewed,
  reviewBusy,
  onSubmitReview,
}: {
  item: OrderItem
  canReview: boolean
  hasReviewed: boolean
  reviewBusy: boolean
  onSubmitReview: (rating: number, comment: string) => Promise<boolean>
}) {
  const image = getProductImage(item.product)
  const [reviewOpen, setReviewOpen] = useState(false)
  const [rating, setRating] = useState(5)
  const [comment, setComment] = useState('')
  const [reviewError, setReviewError] = useState('')

  const submitReview = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setReviewError('')

    const submitted = await onSubmitReview(rating, comment)
    if (submitted) {
      setReviewOpen(false)
      setComment('')
    } else {
      setReviewError('Ulasan belum berhasil dikirim. Silakan coba lagi.')
    }
  }

  return (
    <div className='py-3'>
      <div className='flex items-center gap-3'>
        <div className='relative flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-gray-100 bg-gray-50'>
          <img
            src='/images/logo/wicaksono_logo_1.webp'
            alt=''
            aria-hidden='true'
            className='h-10 w-10 object-contain opacity-40'
          />

          {image && (
            <img
              src={image}
              alt={item.product_name || 'Produk'}
              loading='lazy'
              className='absolute inset-0 h-full w-full object-cover'
              onError={(event) => {
                event.currentTarget.style.display = 'none'
              }}
            />
          )}
        </div>

        <div className='min-w-0 flex-1'>
          <p className='line-clamp-2 text-sm font-semimedium leading-relaxed text-gray-900'>
            {item.product_name || item.product?.name || 'Produk'}
          </p>

          <p className='mt-1 text-xs text-gray-500'>
            {item.quantity} produk × {formatPrice(Number(item.price))}
          </p>
        </div>

        <div className='shrink-0 text-right'>
          <p className='text-sm font-semimedium text-gray-800'>
            {formatPrice(Number(item.price) * item.quantity)}
          </p>
        </div>
      </div>

      {canReview && (
        <div className='ml-[76px] mt-2'>
          {hasReviewed ?
            <span className='inline-flex items-center gap-1.5 text-xs font-medium text-green-700'>
              <FiCheckCircle size={14} />
              Sudah diulas
            </span>
          : <>
              {!reviewOpen ?
                <button
                  type='button'
                  onClick={() => setReviewOpen(true)}
                  className='inline-flex items-center gap-1.5 font-medium text-red-600'
                >
                  Ulasan
                  <FaArrowRight />
                </button>
              : <form
                  onSubmit={submitReview}
                  className='space-y-3 py-2'
                >
                  <fieldset>
                    <legend className='sr-only'>Rating produk</legend>
                    <div className='flex items-center gap-1'>
                      {[1, 2, 3, 4, 5].map((value) => (
                        <button
                          key={value}
                          type='button'
                          aria-label={`${value} bintang`}
                          aria-pressed={rating === value}
                          onClick={() => setRating(value)}
                          className={`text-xl leading-none transition ${
                            value <= rating ? 'text-amber-500' : (
                              'text-gray-200 hover:text-gray-300'
                            )
                          }`}
                        >
                          ★
                        </button>
                      ))}
                    </div>
                  </fieldset>

                  <textarea
                    value={comment}
                    onChange={(event) => setComment(event.target.value)}
                    maxLength={1000}
                    rows={2}
                    aria-label='Komentar (opsional)'
                    placeholder='Tulis ulasan singkat (opsional)...'
                    style={{ outline: 'none', boxShadow: 'none' }}
                    className='w-full resize-none border-0 border-b border-gray-200 bg-transparent py-1.5 text-sm text-gray-800 placeholder:text-gray-400 focus:border-gray-200 focus:!outline-none focus-visible:!outline-none focus:!ring-0'
                  />

                  {reviewError && (
                    <p
                      role='alert'
                      className='text-xs text-red-600'
                    >
                      {reviewError}
                    </p>
                  )}

                  <div className='flex items-center justify-end gap-3'>
                    <button
                      type='button'
                      disabled={reviewBusy}
                      onClick={() => {
                        setReviewOpen(false)
                        setReviewError('')
                      }}
                      className='text-xs font-medium text-gray-500 transition hover:text-gray-800 disabled:opacity-50'
                    >
                      Batal
                    </button>
                    <button
                      type='submit'
                      disabled={reviewBusy}
                      className='rounded-full bg-[#DF3E1D] px-4 py-1.5 text-xs font-medium text-white transition hover:bg-[#C93619] disabled:opacity-50'
                    >
                      {reviewBusy ? 'Mengirim...' : 'Kirim'}
                    </button>
                  </div>
                </form>
              }
            </>
          }
        </div>
      )}
    </div>
  )
}

// ======================================================
// ORDER CARD
// ======================================================

function OrderCard({
  order,
  busy,
  reviewBusyItemId,
  onCancel,
  onSubmitReview,
}: {
  order: Order
  busy: boolean
  reviewBusyItemId: number | null
  onCancel: (order: Order) => void
  onSubmitReview: (
    order: Order,
    item: OrderItem,
    rating: number,
    comment: string,
  ) => Promise<boolean>
}) {
  const status = getOrderStatus(order)
  const appearance = getStatusAppearance(status)

  const canCancel = status === 'pending'
  const canReview = status === 'completed'

  const canPay = order.payment?.status === 'pending' && status !== 'cancelled'

  return (
    <article className='overflow-hidden rounded-2xl border border-gray-200 bg-white'>
      {/* Header */}
      <div className='flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 px-4 py-4 sm:px-5'>
        <div className='flex min-w-0 items-center gap-3'>
          <div className='flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-orange-50'>
            <FiShoppingBag className='text-lg text-[#DF3E1D]' />
          </div>

          <div className='min-w-0'>
            <p className='text-[11px] font-medium uppercase tracking-wider text-gray-400'>
              Nomor Pesanan
            </p>

            <p className='mt-0.5 break-all text-xs font-normal text-gray-900'>
              {order.order_number}
            </p>
          </div>
        </div>

        <span
          className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semimedium ${appearance.className}`}
        >
          {appearance.icon}

          <span className='capitalize'>{appearance.label}</span>
        </span>
      </div>

      {/* Date */}
      <div className='flex items-center gap-2 border-b border-gray-50 px-4 py-3 sm:px-5'>
        <FiCalendar
          className='text-gray-400'
          size={14}
        />

        <p className='text-xs text-gray-500'>
          Dipesan pada {formatOrderDate(order.created_at)}
        </p>
      </div>

      {/* Products */}
      <div className='divide-y divide-gray-100 px-4 sm:px-5'>
        {(order.items ?? []).length > 0 ?
          order.items.map((item) => (
            <OrderItemRow
              key={item.id}
              item={item}
              canReview={canReview && getOrderItemProductId(item) !== null}
              hasReviewed={(order.reviews ?? []).some(
                (review) => review.product_id === getOrderItemProductId(item),
              )}
              reviewBusy={reviewBusyItemId === item.id}
              onSubmitReview={(rating, comment) =>
                onSubmitReview(order, item, rating, comment)
              }
            />
          ))
        : <p className='py-5 text-center text-sm text-gray-400'>
            Tidak ada detail produk.
          </p>
        }
      </div>

      {/* Footer */}
      <div className='border-t border-gray-100 bg-gray-50/70 px-4 py-4 sm:px-5'>
        <div className='flex flex-wrap items-center justify-between gap-3'>
          <div>
            <p className='text-xs text-gray-500'>Total Pembayaran</p>

            <p className='mt-1 text-lg font-medium text-[#DF3E1D]'>
              {formatPrice(Number(order.total))}
            </p>
          </div>

          <div className='flex flex-wrap gap-2'>
            {canCancel && (
              <button
                type='button'
                disabled={busy}
                onClick={() => onCancel(order)}
                className={outlineButton}
              >
                <FiXCircle size={14} />

                {busy ? 'Membatalkan...' : 'Batalkan'}
              </button>
            )}

            {canPay && (
              <Link
                to={`/pembayaran/${order.id}`}
                className='inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-[#DF3E1D] px-4 py-2 text-xs font-semimedium text-white transition hover:bg-[#C93619] active:scale-[0.98]'
              >
                <FiCreditCard size={14} />
                Bayar Sekarang
                <FiArrowRight size={14} />
              </Link>
            )}

            {!canPay && !canCancel && (
              <span className='inline-flex min-h-10 items-center gap-2 rounded-lg border border-gray-200 bg-white px-3.5 text-xs font-medium text-gray-500'>
                <FiPackage size={14} />
                Pesanan
              </span>
            )}
          </div>
        </div>
      </div>
    </article>
  )
}

// ======================================================
// EMPTY STATE
// ======================================================

function EmptyOrders({ onShop }: { onShop: () => void }) {
  return (
    <div className='rounded-2xl border border-gray-200 bg-white px-5 py-14 text-center shadow-sm'>
      <div className='mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-orange-50'>
        <FiShoppingCart className='text-2xl text-[#DF3E1D]' />
      </div>

      <h3 className='mt-4 text-base font-medium text-gray-900'>
        Belum Ada Pesanan
      </h3>

      <p className='mx-auto mt-2 max-w-sm text-sm leading-relaxed text-gray-500'>
        Kamu belum memiliki riwayat transaksi. Yuk, temukan oleh-oleh khas
        Malang favoritmu!
      </p>

      <button
        type='button'
        onClick={onShop}
        className='mt-5 inline-flex items-center gap-2 rounded-lg bg-[#DF3E1D] px-5 py-2.5 text-sm font-semimedium text-white transition hover:bg-[#C93619]'
      >
        Mulai Belanja
        <FiArrowRight size={15} />
      </button>
    </div>
  )
}

// ======================================================
// MAIN COMPONENT
// ======================================================

export default function OrdersMenu({ navigate }: OrdersMenuProps) {
  const navigateRef = useRef(navigate)

  const [orders, setOrders] = useState<Order[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [busyId, setBusyId] = useState<number | null>(null)
  const [reviewBusyItemId, setReviewBusyItemId] = useState<number | null>(null)
  const [reload, setReload] = useState(0)

  // Keep latest navigation callback.
  useEffect(() => {
    navigateRef.current = navigate
  }, [navigate])

  // Fetch order history.
  const load = useCallback(async () => {
    setLoading(true)
    setError('')

    try {
      const response = await apiFetch<{ data: Order[] }>('/orders?per_page=50')

      setOrders(response.data ?? [])
    } catch (err) {
      if (isUnauthorized(err)) {
        navigateRef.current('login')
        return
      }

      setError(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load, reload])

  // Cancel order.
  const cancel = useCallback(async (order: Order) => {
    const confirmed = window.confirm(`Batalkan pesanan ${order.order_number}?`)

    if (!confirmed) return

    setBusyId(order.id)
    setError('')
    setSuccess('')

    try {
      await apiFetch(`/orders/${order.id}/cancel`, {
        method: 'POST',
      })

      setSuccess('Pesanan berhasil dibatalkan.')

      setReload((value) => value + 1)
    } catch (err) {
      if (isUnauthorized(err)) {
        navigateRef.current('login')
      } else {
        setError(getErrorMessage(err))
      }
    } finally {
      setBusyId(null)
    }
  }, [])

  const submitReview = useCallback(
    async (
      order: Order,
      item: OrderItem,
      rating: number,
      comment: string,
    ): Promise<boolean> => {
      const productId = getOrderItemProductId(item)
      if (!productId) {
        setError('Produk pada pesanan ini tidak dapat diidentifikasi.')
        return false
      }

      setReviewBusyItemId(item.id)
      setError('')
      setSuccess('')

      try {
        await apiFetch(`/products/${productId}/reviews`, {
          method: 'POST',
          body: JSON.stringify({
            order_id: order.id,
            rating,
            comment: comment.trim() || null,
          }),
        })

        setOrders((previous) =>
          previous.map((currentOrder) =>
            currentOrder.id === order.id ?
              {
                ...currentOrder,
                reviews: [
                  ...(currentOrder.reviews ?? []),
                  { product_id: productId },
                ],
              }
            : currentOrder,
          ),
        )
        setSuccess('Ulasan berhasil dikirim.')
        return true
      } catch (err) {
        if (isUnauthorized(err)) {
          navigateRef.current('login')
        } else {
          setError(getErrorMessage(err))
        }
        return false
      } finally {
        setReviewBusyItemId(null)
      }
    },
    [],
  )

  // Refresh order history.
  const handleRefresh = () => {
    setReload((value) => value + 1)
  }

  return (
    <div className='space-y-5'>
      {/* Page Header */}
      <PageHeader
        total={orders.length}
        loading={loading}
        onRefresh={handleRefresh}
      />

      {/* Notifications */}
      <ErrorNotice
        message={error}
        retry={() => void load()}
      />

      <SuccessNotice message={success} />

      {/* Main Content */}
      <section className='space-y-4'>
        {loading ?
          <div className='rounded-2xl border border-gray-200 bg-white p-6 shadow-sm'>
            <LoadingState label='Memuat riwayat pesanan...' />
          </div>
        : orders.length === 0 ?
          <EmptyOrders onShop={() => navigate('dashboard')} />
        : <>
            <div className='flex items-center justify-between'>
              <h2 className='text-sm font-medium text-gray-800'>
                Semua Pesanan
              </h2>

              <span className='text-xs text-gray-400'>
                {orders.length} transaksi
              </span>
            </div>

            <div className='space-y-4'>
              {orders.map((order) => (
                <OrderCard
                  key={order.id}
                  order={order}
                  busy={busyId === order.id}
                  reviewBusyItemId={reviewBusyItemId}
                  onCancel={cancel}
                  onSubmitReview={submitReview}
                />
              ))}
            </div>
          </>
        }
      </section>
    </div>
  )
}
