
import type { PaymentStatusType } from "../../types/payment"
import {
  FiCheckCircle,
  FiClock,
  FiXCircle,
  FiRefreshCw,
  FiAlertCircle,
} from "react-icons/fi"

interface Props {
  paymentStatus: PaymentStatusType
  orderStatus: string
  awaitingConfirmation?: boolean
}

export default function PaymentStatus({
  paymentStatus,
  orderStatus,
  awaitingConfirmation = false,
}: Props) {
  const cancelled = orderStatus === "cancelled"

  const status = cancelled
    ? {
        label: "Dibatalkan",
        description:
          "Pesanan ini sudah dibatalkan dan tidak dapat dibayar kembali.",
        style: "bg-gray-100 text-gray-700 border-gray-200",
        dot: "bg-gray-500",
        icon: FiXCircle,
        iconStyle: "bg-gray-100 text-gray-600",
      }
    : paymentStatus === "paid"
      ? {
          label: "Berhasil",
          description:
            "Pembayaran berhasil dikonfirmasi. Pesanan Anda sedang diproses.",
          style: "bg-green-50 text-green-700 border-green-200",
          dot: "bg-green-500",
          icon: FiCheckCircle,
          iconStyle: "bg-green-100 text-green-600",
        }
      : paymentStatus === "refunded"
        ? {
            label: "Dikembalikan",
            description:
              "Dana pembayaran telah dikembalikan ke metode pembayaran Anda.",
            style: "bg-gray-100 text-gray-700 border-gray-200",
            dot: "bg-gray-500",
            icon: FiRefreshCw,
            iconStyle: "bg-gray-100 text-gray-600",
          }
        : paymentStatus === "partially_refunded"
          ? {
              label: "Refund Sebagian",
              description:
                "Sebagian dana pembayaran telah dikembalikan.",
              style: "bg-blue-50 text-blue-700 border-blue-200",
              dot: "bg-blue-500",
              icon: FiRefreshCw,
              iconStyle: "bg-blue-100 text-blue-600",
            }
            : awaitingConfirmation && paymentStatus === "pending"
              ? {
                  label: "Memverifikasi Pembayaran",
                  description:
                    "Midtrans menerima pembayaran. Sistem sedang memverifikasi transaksi ke server.",
                  style: "bg-blue-50 text-blue-700 border-blue-200",
                  dot: "bg-blue-500",
                  icon: FiRefreshCw,
                  iconStyle: "bg-blue-100 text-blue-600",
                }
          : paymentStatus === "rejected"
            ? {
                label: "Gagal",
                description:
                  "Pembayaran tidak berhasil. Silakan periksa kembali transaksi Anda.",
                style: "bg-red-50 text-red-700 border-red-200",
                dot: "bg-red-500",
                icon: FiXCircle,
                iconStyle: "bg-red-100 text-red-600",
              }
            : {
                label: "Menunggu Pembayaran",
                description:
                  "Silakan selesaikan pembayaran sebelum batas waktu berakhir.",
                style: "bg-amber-50 text-amber-700 border-amber-200",
                dot: "bg-amber-500",
                icon: FiClock,
                iconStyle: "bg-amber-100 text-amber-600",
              }

  const StatusIcon = status.icon

  return (
    <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">

      {/* Header */}
      <div className="flex items-center gap-3 border-b border-gray-100 px-4 py-4 sm:px-5">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-orange-50">
          <FiAlertCircle className="text-lg text-[#DF401F]" />
        </div>

        <div>
          <h3 className="text-sm font-medium text-gray-900">
            STATUS PEMBAYARAN
          </h3>
          <p className="mt-0.5 text-xs text-gray-500">
            Informasi terkini pembayaran Anda
          </p>
        </div>
      </div>

      {/* Status Content */}
      <div className="p-4 sm:p-5">
        <div className="flex items-start gap-3">

          {/* Status Icon */}
          <div
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${status.iconStyle}`}
          >
            <StatusIcon className="text-xl" />
          </div>

          <div className="min-w-0 flex-1">
            {/* Status Badge */}
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-1 text-xs ${status.style}`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${status.dot}`}
                />
                {status.label}
              </span>
            </div>

            {/* Description */}
            <p className="mt-2 pl-2 text-xs leading-relaxed text-gray-600">
              {status.description}
            </p>
          </div>
        </div>
      </div>

    </section>
  )
}
