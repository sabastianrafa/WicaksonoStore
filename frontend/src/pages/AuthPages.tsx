import { useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import type { Page } from '../App'
import { apiFetch } from '../api/client'
import { saveAuthSession } from '../auth/session'

// =========================================================
// TYPES
// =========================================================

interface AuthUser {
  id?: number
  name?: string
  email: string
  phone?: string
  role: string
}

interface AuthPayload {
  user: AuthUser
  token: string
}

interface AuthResponse {
  success?: boolean
  message?: string
  data: AuthPayload
}

interface RegisterResponse {
  success?: boolean
  message?: string
  data: {
    email: string
    requires_verification: boolean
  }
}

interface AuthPageProps {
  navigate: (page: Page) => void
}

// =========================================================
// TAILWIND CLASSES
// Warna utama: #DF401F (hover: #C93619)
// =========================================================

const cx = {
  label: 'mb-2 block text-xs font-medium text-[#3F4650]',

  input:
    'block h-[49px] w-full rounded-[10px] border border-[#E6E7EA] bg-[#FAFAFA] px-[15px] ' +
    'text-xs text-[#252B35] outline-none placeholder:text-[#A7ADB5] ' +
    'transition-[border-color,background-color,box-shadow] duration-200 motion-reduce:transition-none ' +
    'hover:border-[#D5D7DB] ' +
    'focus:border-[#DF401F] focus:bg-white focus:ring-[3px] focus:ring-[#DF401F]/10 ' +
    '[&:-webkit-autofill]:[-webkit-text-fill-color:#252B35] ' +
    '[&:-webkit-autofill]:[transition:background-color_9999s_ease-in-out_0s]',

  link:
    'cursor-pointer border-0 bg-transparent p-0 font-medium text-[#DF401F] ' +
    'hover:text-[#C93619] hover:underline',

  submit:
    'min-h-[50px] w-full cursor-pointer rounded-[10px] bg-[#DF401F] px-4 py-[13px] ' +
    'text-[13px] font-medium text-white transition duration-200 motion-reduce:transition-none ' +
    'enabled:hover:-translate-y-px enabled:hover:bg-[#C93619] ' +
    'enabled:hover:shadow-[0_7px_18px_rgba(223,64,31,0.2)] ' +
    'disabled:cursor-not-allowed disabled:opacity-60',

  form: 'grid gap-[19px] max-[640px]:gap-[17px]',

  footer: 'mt-[5px] text-center text-[11px] leading-[1.8] text-[#818891]',

  message: {
    error:
      'rounded-[10px] border border-[#FECACA] bg-[#FEF2F2] px-[14px] py-3 text-xs leading-[1.6] text-[#991B1B]',
    success:
      'rounded-[10px] border border-[#BBF7D0] bg-[#F0FDF4] px-[14px] py-3 text-xs leading-[1.6] text-[#166534]',
  },
}

// =========================================================
// HELPERS
// =========================================================

function getErrorMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback
}

// =========================================================
// AUTH LAYOUT
// =========================================================

function AuthLayout({
  title,
  subtitle,
  children,
  navigate,
}: {
  title: string
  subtitle: string
  children: ReactNode
  navigate: (page: Page) => void
}) {
  return (
    <div className="grid min-h-screen grid-cols-[46%_54%] bg-[#FFFCFA] font-['Poppins',sans-serif] text-[#252B35] antialiased max-[900px]:grid-cols-[40%_60%] max-[640px]:flex max-[640px]:flex-col">
      {/* ================= LEFT BRAND PANEL ================= */}
      <div className='relative flex min-h-screen items-center justify-center overflow-hidden bg-[linear-gradient(145deg,#FFF8F4_0%,#FFF0E9_55%,#FBE7DE_100%)] px-[45px] py-[55px] text-center max-[900px]:px-6 max-[900px]:py-[30px] max-[640px]:min-h-[225px] max-[640px]:px-5 max-[640px]:py-[25px]'>
        {/* Watermark */}
        <div className="pointer-events-none absolute inset-0 bg-[url('/images/logo/wicaksono_logo_1.webp')] bg-[length:78%_auto] bg-center bg-no-repeat opacity-[0.04] max-[640px]:bg-[length:55%_auto]" />

        {/* Decorative circles */}
        <div className='pointer-events-none absolute -left-[180px] -top-[230px] h-[420px] w-[420px] rounded-full border border-[#DF401F]/[0.12]' />
        <div className='pointer-events-none absolute -bottom-[200px] -right-[150px] h-[350px] w-[350px] rounded-full border border-[#DF401F]/[0.12]' />

        <div className='relative z-[2] w-full max-w-[410px]'>
          <div className='mx-auto mb-[30px] flex min-h-[115px] w-full max-w-[360px] items-center justify-center p-[10px] max-[900px]:max-w-[270px] max-[640px]:mb-3 max-[640px]:min-h-[65px] max-[640px]:max-w-[190px] max-[640px]:px-[14px] max-[640px]:py-[9px]'>
            <img
              src='/images/logo/wicaksono_logo_2.webp'
              alt='Logo Wicaksono Store'
              className='block max-h-[110px] w-full max-w-[340px] object-contain max-[640px]:max-h-[48px]'
            />
          </div>

          <p className='mx-auto max-w-[350px] text-[13px] leading-[1.9] text-[#77716E] max-[640px]:max-w-[300px] max-[640px]:text-[11px] max-[640px]:leading-[1.6]'>
            Temukan berbagai oleh-oleh khas Malang yang lezat dan autentik,
            dikirim langsung ke pintumu.
          </p>

          <div className='mx-auto mt-7 h-[3px] w-[42px] rounded-[10px] bg-[#DF401F] max-[640px]:hidden' />

          <div className='mt-5 text-[10px] font-medium uppercase tracking-[2px] text-[#9A7770] max-[640px]:hidden'>
            Oleh-Oleh Khas Malang
          </div>
        </div>
      </div>

      {/* ================= RIGHT FORM PANEL ================= */}
      <section className='flex min-h-screen min-w-0 items-center justify-center bg-[#FFFCFA] px-[35px] py-[45px] max-[900px]:px-[22px] max-[900px]:py-[30px] max-[640px]:min-h-[calc(100vh-225px)] max-[640px]:items-start max-[640px]:px-4 max-[640px]:pb-[35px] max-[640px]:pt-[22px]'>
        <div className='w-full max-w-[450px] rounded-[20px] border border-[#F0EAE6] bg-white p-[42px] shadow-[0_15px_55px_rgba(65,35,25,0.055)] max-[900px]:px-[27px] max-[900px]:py-8 max-[640px]:max-w-[460px] max-[640px]:rounded-2xl max-[640px]:px-[21px] max-[640px]:py-[25px] max-[640px]:shadow-none max-[360px]:px-[17px] max-[360px]:py-[22px]'>
          <button
            type='button'
            onClick={() => navigate('home')}
            className='mb-[34px] inline-flex cursor-pointer items-center gap-2 border-0 bg-transparent p-0 text-xs font-medium text-[#77716E] transition-colors duration-200 hover:text-[#DF401F] max-[640px]:mb-[25px]'
          >
            <span>&larr;</span>
            <span>Beranda</span>
          </button>

          <h1 className='mb-[9px] text-[29px] font-medium leading-[1.3] tracking-[-0.8px] text-[#252B35] max-[640px]:text-[25px] max-[360px]:text-[23px]'>
            {title}
          </h1>

          <p className='mb-[30px] text-xs leading-[1.8] text-[#858B94] max-[640px]:mb-[25px]'>
            {subtitle}
          </p>

          {children}
        </div>
      </section>
    </div>
  )
}

// =========================================================
// SHARED COMPONENTS
// =========================================================

function Message({
  type,
  children,
}: {
  type: 'error' | 'success'
  children: ReactNode
}) {
  return (
    <div
      role={type === 'error' ? 'alert' : 'status'}
      className={cx.message[type]}
    >
      {children}
    </div>
  )
}

function PasswordField({
  label,
  value,
  onChange,
  placeholder,
  autoComplete,
  show,
  onToggle,
  minLength,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  placeholder: string
  autoComplete: string
  show: boolean
  onToggle: () => void
  minLength?: number
}) {
  return (
    <div className='min-w-0'>
      <label className={cx.label}>{label}</label>

      <div className='relative'>
        <input
          className={`${cx.input} pr-[85px]`}
          type={show ? 'text' : 'password'}
          autoComplete={autoComplete}
          placeholder={placeholder}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          minLength={minLength}
          required
        />

        <button
          type='button'
          onClick={onToggle}
          aria-label={show ? 'Sembunyikan password' : 'Tampilkan password'}
          className='absolute right-[13px] top-1/2 -translate-y-1/2 cursor-pointer border-0 bg-transparent p-[5px] text-[11px] font-medium text-[#DF401F] hover:underline'
        >
          {show ? 'Sembunyikan' : 'Lihat'}
        </button>
      </div>
    </div>
  )
}

// =========================================================
// LOGIN PAGE
// ========================================================= 

export function LoginPage({ navigate }: AuthPageProps) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [remember, setRemember] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleLogin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    setError('')
    setLoading(true)

    try {
      const result = await apiFetch<AuthResponse>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          password,
          remember,
        }),
      })

      saveAuthSession(result.data.user, result.data.token, remember)

      navigate(result.data.user.role === 'admin' ? 'admin' : 'dashboard')
    } catch (err) {
      setError(
        getErrorMessage(
          err,
          'Login gagal. Silakan periksa email dan password.',
        ),
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthLayout
      title='Masuk'
      subtitle='Masuk ke akun Wicaksono Store untuk melanjutkan belanja.'
      navigate={navigate}
    >
      <form
        onSubmit={handleLogin}
        className={cx.form}
      >
        {error && <Message type='error'>{error}</Message>}

        {/* EMAIL */}
        <div className='min-w-0'>
          <label className={cx.label}>Email</label>

          <input
            className={cx.input}
            type='email'
            autoComplete='email'
            placeholder='contoh@email.com'
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>

        {/* PASSWORD */}
        <PasswordField
          label='Password'
          value={password}
          onChange={setPassword}
          placeholder='Masukkan password'
          autoComplete='current-password'
          show={showPassword}
          onToggle={() => setShowPassword((value) => !value)}
        />

        {/* REMEMBER AND FORGOT */}
        <div className='flex flex-wrap items-center justify-between gap-3 max-[360px]:items-start'>
          <label className='inline-flex cursor-pointer items-center gap-2 text-[11px] text-[#626B75]'>
            <input
              type='checkbox'
              checked={remember}
              onChange={(e) => setRemember(e.target.checked)}
              className='m-0 h-[15px] w-[15px] cursor-pointer accent-[#DF401F]'
            />
            Ingat saya
          </label>

          <button
            type='button'
            className={`${cx.link} text-[11px]`}
            onClick={() => navigate('forgot-password')}
          >
            Lupa password?
          </button>
        </div>

        {/* SUBMIT */}
        <button
          className={cx.submit}
          type='submit'
          disabled={loading}
        >
          {loading ? 'Memproses...' : 'Masuk ke Akun'}
        </button>

        {/* REGISTER */}
        <p className={cx.footer}>
          Belum punya akun?{' '}
          <button
            type='button'
            className={cx.link}
            onClick={() => navigate('register')}
          >
            Daftar sekarang
          </button>
        </p>
      </form>
    </AuthLayout>
  )
}

// =========================================================
// REGISTER PAGE
// =========================================================

export function RegisterPage({ navigate }: AuthPageProps) {
  const routerNavigate = useNavigate()

  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    confirm: '',
  })

  const [showPassword, setShowPassword] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const update = (field: keyof typeof form, value: string) => {
    setForm((current) => ({
      ...current,
      [field]: value,
    }))
  }

  const handleRegister = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    setError('')

    if (form.password !== form.confirm) {
      setError('Password dan konfirmasi password tidak cocok.')
      return
    }

    setLoading(true)

    try {
      const result = await apiFetch<RegisterResponse>('/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          name: form.name.trim(),
          email: form.email.trim().toLowerCase(),
          phone: form.phone.trim(),
          password: form.password,
          password_confirmation: form.confirm,
        }),
      })

      const registeredEmail =
        result.data.email || form.email.trim().toLowerCase()

      // Lanjut ke verifikasi OTP
      routerNavigate(`/verify-otp?email=${encodeURIComponent(registeredEmail)}`)
    } catch (err) {
      setError(getErrorMessage(err, 'Registrasi gagal. Silakan coba kembali.'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthLayout
      title='Buat Akun'
      subtitle='Daftar untuk menikmati berbagai produk oleh-oleh khas Malang.'
      navigate={navigate}
    >
      <form
        onSubmit={handleRegister}
        className={cx.form}
      >
        {error && <Message type='error'>{error}</Message>}

        {/* NAME */}
        <div className='min-w-0'>
          <label className={cx.label}>Nama Lengkap</label>

          <input
            className={cx.input}
            type='text'
            autoComplete='name'
            placeholder='Masukkan nama lengkap'
            value={form.name}
            onChange={(e) => update('name', e.target.value)}
            required
          />
        </div>

        {/* EMAIL */}
        <div className='min-w-0'>
          <label className={cx.label}>Email</label>

          <input
            className={cx.input}
            type='email'
            autoComplete='email'
            placeholder='contoh@email.com'
            value={form.email}
            onChange={(e) => update('email', e.target.value)}
            required
          />
        </div>

        {/* PHONE */}
        <div className='min-w-0'>
          <label className={cx.label}>Nomor HP</label>

          <input
            className={cx.input}
            type='tel'
            autoComplete='tel'
            placeholder='08xxxxxxxxxx'
            value={form.phone}
            onChange={(e) => update('phone', e.target.value)}
          />
        </div>

        {/* PASSWORD */}
        <PasswordField
          label='Password'
          value={form.password}
          onChange={(value) => update('password', value)}
          placeholder='Minimal 8 karakter'
          autoComplete='new-password'
          show={showPassword}
          onToggle={() => setShowPassword((value) => !value)}
          minLength={8}
        />

        {/* CONFIRM PASSWORD */}
        <PasswordField
          label='Konfirmasi Password'
          value={form.confirm}
          onChange={(value) => update('confirm', value)}
          placeholder='Masukkan ulang password'
          autoComplete='new-password'
          show={showConfirm}
          onToggle={() => setShowConfirm((value) => !value)}
        />

        {/* SUBMIT */}
        <button
          className={`${cx.submit} mt-1`}
          type='submit'
          disabled={loading}
        >
          {loading ? 'Mengirim...' : 'Daftar dan Kirim OTP'}
        </button>

        {/* LOGIN */}
        <p className={cx.footer}>
          Sudah punya akun?{' '}
          <button
            type='button'
            className={cx.link}
            onClick={() => navigate('login')}
          >
            Masuk di sini
          </button>
        </p>
      </form>
    </AuthLayout>
  )
}
