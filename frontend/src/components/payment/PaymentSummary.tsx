
import { formatPrice } from '../../data'
import type { PaymentOrder, Payment } from '../../types/payment'
import { HiOutlineRefresh } from 'react-icons/hi'
import {
  FiFileText,
  FiCreditCard,
} from 'react-icons/fi'

interface Props {
  order: PaymentOrder
  payment: Payment
  onRefresh: () => void
  refreshing: boolean
}

export default function PaymentSummary({
  order,
  payment,
  onRefresh,
  refreshing,
}: Props) {
  return (
    <section className='overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm'>

      {/* Header */}
      <div className='flex items-center justify-between gap-3 border-b border-gray-100 px-4 py-4 sm:px-5'>
        <div className='flex items-center gap-3'>
          <div className='flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-orange-50'>
            <FiCreditCard className='text-lg text-[#DF401F]' />
          </div>

          <div>
            <h3 className='text-sm font-medium text-gray-900'>
              DETAIL PEMBAYARAN
            </h3>
            <p className='mt-0.5 text-xs text-gray-500'>
              Informasi transaksi Anda
            </p>
          </div>
        </div>
      </div>

      <div className='p-4 sm:p-5'>

        {/* Order Number */}
        <div className='rounded-xl border border-gray-100 bg-gray-50 p-3.5'>
          <div className='flex items-center justify-between gap-3'>
            <div className='min-w-0'>
              <p className='text-xs font-medium text-gray-500'>
                Nomor Pesanan
              </p>

              <p className='mt-1.5 break-all text-sm font-medium tracking-wide text-gray-900'>
                {order.order_number}
              </p>
            </div>

            <div className='flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white'>
              <FiFileText className='text-gray-400' />
            </div>
          </div>
        </div>

        {/* Payment Amount */}
        <div className='mt-5'>
          <p className='text-xs font-medium text-gray-500'>
            Total Pembayaran
          </p>

          <div className='mt-2 flex items-center justify-between gap-3'>
            <div className='min-w-0'>
              <p className='break-words text-2xl font-medium tracking-tight text-[#DF401F] sm:text-3xl'>
                {formatPrice(Number(payment.amount))}
              </p>

              <p className='mt-1 text-xs text-gray-400'>
                Total tagihan pesanan
              </p>
            </div>

            {/* Refresh Button */}
            <button
              type='button'
              onClick={onRefresh}
              disabled={refreshing}
              aria-label='Perbarui status pembayaran'
              title={refreshing ? 'Memperbarui...' : 'Perbarui status'}
              className='flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-gray-200 bg-white text-gray-500 transition hover:border-orange-200 hover:bg-orange-50 hover:text-[#DF401F] disabled:pointer-events-none disabled:opacity-40'
            >
              <HiOutlineRefresh
                className={`h-5 w-5 ${refreshing ? 'animate-spin' : ''}`}
              />
            </button>
          </div>

          {refreshing && (
            <p className='mt-2 text-xs text-gray-400'>
              Memperbarui status pembayaran...
            </p>
          )}
        </div>

        {/* Security Information */}
        <div className='mt-5 flex items-start gap-2.5 border-t border-dashed border-gray-200 pt-4'>
          <p className='text-[11px] leading-relaxed text-gray-500'>
            Transaksi Anda diproses melalui sistem pembayaran Midtrans.
            Status pembayaran diperbarui setelah konfirmasi transaksi diterima.
          </p>
        </div>

      </div>
    </section>
  )
}
