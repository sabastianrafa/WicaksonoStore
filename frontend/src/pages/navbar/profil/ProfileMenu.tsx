
import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { apiFetch } from '../../../api/client'
import type { Page } from '../../../App'

// Styles
const cardClass = 'rounded-xl border border-gray-200 bg-white p-4 sm:p-5'

const inputClass =
  'mt-1.5 block w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-800 outline-none transition placeholder:text-gray-400 focus:border-[#DF3E1D] focus:ring-2 focus:ring-[#DF3E1D]/15 disabled:bg-gray-50 disabled:text-gray-400'

const primaryButton =
  'inline-flex items-center justify-center rounded-lg bg-[#DF3E1D] px-4 py-2.5 text-sm font-medium text-white transition hover:bg-[#c93418] disabled:cursor-not-allowed disabled:opacity-60'

const outlineButton =
  'inline-flex items-center justify-center rounded-lg border border-gray-200 bg-white px-3.5 py-2 text-sm font-medium text-gray-600 transition hover:border-[#DF3E1D] hover:text-[#DF3E1D] disabled:cursor-not-allowed disabled:opacity-50'

// Types
export interface ProfileFields {
  name: string
  email: string
  phone: string
}

export interface ProfileUser {
  id: number
  name: string
  email: string
  phone: string | null
  role: string
}

interface Props {
  profile: ProfileFields
  loading: boolean
  onUpdated: (profile: ProfileFields, user: ProfileUser) => void
  navigate: (page: Page) => void
}

interface ProfileResponse {
  data?: {
    user?: ProfileUser
  }
  message?: string
}

interface PasswordForm {
  current_password: string
  password: string
  password_confirmation: string
}

type ModalType = 'edit' | 'confirm' | 'password' | null

const emptyPasswordForm: PasswordForm = {
  current_password: '',
  password: '',
  password_confirmation: '',
}

// Helpers
function getErrorMessage(error: unknown): string {
  return error instanceof Error
    ? error.message
    : 'Terjadi kesalahan. Silakan coba kembali.'
}

function isUnauthorized(error: unknown): boolean {
  return /\b401\b|unauthenticated|unauthorized/i.test(
    getErrorMessage(error),
  )
}

// Notifications
function ErrorNotice({ message }: { message: string }) {
  if (!message) return null

  return (
    <div
      role="alert"
      className="mb-4 rounded-lg border border-red-100 bg-red-50 px-3 py-2.5 text-sm text-red-700"
    >
      {message}
    </div>
  )
}

function SuccessNotice({ message }: { message: string }) {
  if (!message) return null

  return (
    <div
      role="status"
      className="mb-4 rounded-lg border border-green-100 bg-green-50 px-3 py-2.5 text-sm text-green-700"
    >
      {message}
    </div>
  )
}

// Modal
function Modal({
  title,
  description,
  children,
  onClose,
  wide = false,
  disabled = false,
}: {
  title: string
  description?: string
  children: ReactNode
  onClose: () => void
  wide?: boolean
  disabled?: boolean
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !disabled) {
          onClose()
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="profile-modal-title"
        className={`max-h-[90vh] w-full ${
          wide ? 'max-w-xl' : 'max-w-md'
        } overflow-y-auto rounded-2xl bg-white shadow-xl`}
      >
        <div className="flex items-start justify-between border-b border-gray-100 px-5 py-4">
          <div>
            <h3
              id="profile-modal-title"
              className="text-lg font-medium text-gray-900"
            >
              {title}
            </h3>

            {description && (
              <p className="mt-1 text-sm text-gray-500">
                {description}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={disabled}
            aria-label="Tutup modal"
            className="rounded-lg p-1.5 text-gray-400 transition hover:bg-gray-100 hover:text-gray-700 disabled:opacity-50"
          >
            <svg
              className="h-5 w-5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path d="m18 6-12 12M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="p-5">{children}</div>
      </div>
    </div>
  )
}

// Password input
function PasswordInput({
  label,
  value,
  onChange,
  placeholder,
  autoComplete,
  disabled,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  placeholder: string
  autoComplete: string
  disabled: boolean
}) {
  const [visible, setVisible] = useState(false)

  return (
    <label className="block text-sm font-medium text-gray-600">
      {label}

      <div className="relative">
        <input
          className={`${inputClass} pr-16`}
          type={visible ? 'text' : 'password'}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          autoComplete={autoComplete}
          placeholder={placeholder}
          disabled={disabled}
          required
        />

        <button
          type="button"
          disabled={disabled}
          onClick={() => setVisible((previous) => !previous)}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-medium text-gray-500 hover:text-[#DF3E1D]"
        >
          {visible ? 'Sembunyikan' : 'Lihat'}
        </button>
      </div>
    </label>
  )
}

// Main Component
export default function ProfileMenu({
  profile,
  loading,
  onUpdated,
  navigate,
}: Props) {
  const [form, setForm] = useState<ProfileFields>(profile)
  const [passwordForm, setPasswordForm] =
    useState<PasswordForm>(emptyPasswordForm)

  const [modal, setModal] = useState<ModalType>(null)
  const [saving, setSaving] = useState(false)
  const [changingPassword, setChangingPassword] = useState(false)

  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const busy = saving || changingPassword

  // Sinkronisasi data profil dari parent
  useEffect(() => {
    if (!modal) {
      setForm(profile)
    }
  }, [profile, modal])

  // Modal
  const closeModal = () => {
    if (busy) return

    setModal(null)
    setError('')
  }

  const openEditModal = () => {
    setForm(profile)
    setError('')
    setSuccess('')
    setModal('edit')
  }

  const openPasswordModal = () => {
    setPasswordForm({ ...emptyPasswordForm })
    setError('')
    setSuccess('')
    setModal('password')
  }

  // Profile form
  const handleProfileChange = (
    field: keyof ProfileFields,
    value: string,
  ) => {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }))
  }

  const handleProfileSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    if (!form.name.trim()) {
      setError('Nama lengkap wajib diisi.')
      return
    }

    setError('')
    setModal('confirm')
  }

  // Save profile
  const saveProfile = async () => {
    if (saving) return

    setSaving(true)
    setError('')

    try {
      const response = await apiFetch<ProfileResponse>(
        '/auth/profile',
        {
          method: 'PATCH',
          body: JSON.stringify({
            name: form.name.trim(),
            phone: form.phone.trim() || null,
          }),
        },
      )

      if (!response.data?.user) {
        throw new Error(
          response.message || 'Respons pembaruan profil tidak valid.',
        )
      }

      const user = response.data.user

      const updatedProfile: ProfileFields = {
        name: user.name ?? '',
        email: user.email ?? '',
        phone: user.phone ?? '',
      }

      onUpdated(updatedProfile, user)
      setForm(updatedProfile)
      setModal(null)
      setSuccess('Profil berhasil diperbarui.')
    } catch (err) {
      if (isUnauthorized(err)) {
        setModal(null)
        navigate('login')
      } else {
        setError(getErrorMessage(err))
      }
    } finally {
      setSaving(false)
    }
  }

  // Password form
  const handlePasswordChange = (
    field: keyof PasswordForm,
    value: string,
  ) => {
    setPasswordForm((previous) => ({
      ...previous,
      [field]: value,
    }))
  }

  // Update password
  const changePassword = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    if (changingPassword) return

    const { current_password, password, password_confirmation } =
      passwordForm

    if (password.length < 8) {
      setError('Password baru minimal 8 karakter.')
      return
    }

    if (password !== password_confirmation) {
      setError('Konfirmasi password baru tidak cocok.')
      return
    }

    if (current_password === password) {
      setError('Password baru harus berbeda dari password lama.')
      return
    }

    setChangingPassword(true)
    setError('')

    try {
      const response = await apiFetch<{ message?: string }>(
        '/auth/password',
        {
          method: 'PATCH',
          body: JSON.stringify(passwordForm),
        },
      )

      setPasswordForm({ ...emptyPasswordForm })
      setModal(null)
      setSuccess(response.message || 'Password berhasil diperbarui.')
    } catch (err) {
      if (isUnauthorized(err)) {
        setModal(null)
        navigate('login')
      } else {
        setError(getErrorMessage(err))
      }
    } finally {
      setChangingPassword(false)
    }
  }

  return (
    <>
      {/* Profile Card */}
      <div className={cardClass}>
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-medium text-gray-900">
              Profil Saya
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              Kelola informasi akun kamu.
            </p>
          </div>

          {!loading && (
            <button
              type="button"
              className={outlineButton}
              onClick={openEditModal}
            >
              Edit Profil
            </button>
          )}
        </div>

        <ErrorNotice message={!modal ? error : ''} />
        <SuccessNotice message={success} />

        {loading ? (
          <div className="flex items-center gap-3 py-8 text-sm text-gray-500">
            <span className="h-5 w-5 animate-spin rounded-full border-2 border-gray-200 border-t-[#DF3E1D]" />
            Memuat profil...
          </div>
        ) : (
          <dl className="grid gap-x-8 sm:grid-cols-2">
            {(
              [
                ['Nama Lengkap', profile.name],
                ['Email', profile.email],
                ['Nomor HP', profile.phone],
              ] as const
            ).map(([label, value]) => (
              <div
                key={label}
                className="border-b border-gray-100 py-4 first:pt-1"
              >
                <dt className="text-xs font-medium uppercase tracking-wide text-gray-500">
                  {label}
                </dt>
                <dd className="mt-2 break-words font-medium text-gray-800">
                  {value || '-'}
                </dd>
              </div>
            ))}
          </dl>
        )}

        {/* Security */}
        {!loading && (
          <div className="mt-6 border-t border-gray-100 pt-5">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              
              <button
                type="button"
                className={outlineButton}
                onClick={openPasswordModal}
              >
                <svg
                  className="mr-2 h-4 w-4"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <rect x="3" y="11" width="18" height="11" rx="2" />
                  <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                </svg>
                Ganti Password
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Edit Profile Modal */}
      {modal === 'edit' && (
        <Modal
          title="Edit Profil"
          description="Perbarui informasi akun kamu."
          onClose={closeModal}
          disabled={busy}
          wide
        >
          <ErrorNotice message={error} />

          <form onSubmit={handleProfileSubmit}>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="text-sm font-medium text-gray-600">
                Nama Lengkap
                <input
                  className={inputClass}
                  type="text"
                  value={form.name}
                  onChange={(event) =>
                    handleProfileChange('name', event.target.value)
                  }
                  autoComplete="name"
                  maxLength={255}
                  required
                  placeholder="Masukkan nama lengkap"
                />
              </label>

              <label className="text-sm font-medium text-gray-600 sm:col-span-2">
                Email
                <input
                  className={`${inputClass} bg-gray-50`}
                  type="email"
                  value={profile.email}
                  disabled
                  readOnly
                />
                <span className="mt-1 block text-xs font-normal text-gray-400">
                  Perubahan email memerlukan verifikasi OTP.
                </span>
              </label>

              <label className="text-sm font-medium text-gray-600 sm:col-span-2">
                Nomor HP
                <input
                  className={inputClass}
                  type="tel"
                  value={form.phone}
                  onChange={(event) =>
                    handleProfileChange('phone', event.target.value)
                  }
                  autoComplete="tel"
                  maxLength={30}
                  placeholder="Masukkan nomor HP"
                />
              </label>
            </div>

            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                className={outlineButton}
                onClick={closeModal}
              >
                Batal
              </button>

              <button type="submit" className={primaryButton}>
                Simpan Perubahan
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Confirmation Modal */}
      {modal === 'confirm' && (
        <Modal
          title="Konfirmasi Perubahan"
          description="Periksa kembali informasi profil kamu."
          onClose={closeModal}
          disabled={busy}
        >
          <ErrorNotice message={error} />

          <div className="rounded-xl bg-gray-50 p-4">
            <p className="text-xs font-medium uppercase text-gray-500">
              Nama Lengkap
            </p>
            <p className="mb-3 mt-1 font-medium text-gray-900">
              {form.name}
            </p>

            <p className="text-xs font-medium uppercase text-gray-500">
              Email
            </p>
            <p className="mb-3 mt-1 break-all font-medium text-gray-900">
              {profile.email}
            </p>

            <p className="text-xs font-medium uppercase text-gray-500">
              Nomor HP
            </p>
            <p className="mt-1 font-medium text-gray-900">
              {form.phone || '-'}
            </p>
          </div>

          <p className="mt-4 text-sm text-gray-600">
            Apakah kamu yakin ingin menyimpan perubahan profil ini?
          </p>

          <div className="mt-6 flex justify-end gap-2">
            <button
              type="button"
              className={outlineButton}
              disabled={saving}
              onClick={() => {
                setError('')
                setModal('edit')
              }}
            >
              Kembali
            </button>

            <button
              type="button"
              className={primaryButton}
              disabled={saving}
              onClick={() => void saveProfile()}
            >
              {saving ? 'Menyimpan...' : 'Ya, Simpan'}
            </button>
          </div>
        </Modal>
      )}

      {/* Change Password Modal */}
      {modal === 'password' && (
        <Modal
          title="Ganti Password"
          description="Masukkan password lama dan tentukan password baru."
          onClose={closeModal}
          disabled={busy}
        >
          <ErrorNotice message={error} />

          <form onSubmit={(event) => void changePassword(event)}>
            <div className="space-y-4">
              <PasswordInput
                label="Password Lama"
                value={passwordForm.current_password}
                onChange={(value) =>
                  handlePasswordChange('current_password', value)
                }
                placeholder="Masukkan password lama"
                autoComplete="current-password"
                disabled={changingPassword}
              />

              <PasswordInput
                label="Password Baru"
                value={passwordForm.password}
                onChange={(value) =>
                  handlePasswordChange('password', value)
                }
                placeholder="Minimal 8 karakter"
                autoComplete="new-password"
                disabled={changingPassword}
              />

              <PasswordInput
                label="Konfirmasi Password Baru"
                value={passwordForm.password_confirmation}
                onChange={(value) =>
                  handlePasswordChange('password_confirmation', value)
                }
                placeholder="Ulangi password baru"
                autoComplete="new-password"
                disabled={changingPassword}
              />
            </div>

            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                className={outlineButton}
                disabled={changingPassword}
                onClick={closeModal}
              >
                Batal
              </button>

              <button
                type="submit"
                className={primaryButton}
                disabled={changingPassword}
              >
                {changingPassword ? 'Memproses...' : 'Ganti Password'}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </>
  )
}
