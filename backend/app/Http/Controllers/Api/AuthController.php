<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\OtpService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    public function __construct(
        private OtpService $otpService
    ) {}

    /**
     * Registrasi pengguna.
     * POST /api/auth/register
     */
    public function register(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => [
                'required',
                'email',
                'max:255',
                'unique:users,email',
            ],
            'phone' => ['nullable', 'string', 'max:20'],
            'password' => [
                'required',
                'string',
                'min:8',
                'confirmed',
            ],
        ]);

        $user = User::create([
            'name' => $validated['name'],
            'email' => $validated['email'],
            'phone' => $validated['phone'] ?? null,
            'password' => $validated['password'],
            'role' => 'user',
        ]);

        // Akun belum diverifikasi.
        $user->email_verified_at = null;
        $user->save();

        // Kirim OTP registrasi.
        $this->otpService->send($user, 'register');

        // Token belum diberikan.
        return response()->json([
            'success' => true,
            'message' => 'Registrasi berhasil. Silakan periksa email untuk OTP.',
            'data' => [
                'email' => $user->email,
                'requires_verification' => true,
            ],
        ], 201);
    }

    /**
     * Verifikasi OTP registrasi.
     * POST /api/auth/verify-otp
     */
    public function verifyOtp(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'email' => ['required', 'email'],
            'otp' => ['required', 'digits:6'],
        ]);

        $user = User::where('email', $validated['email'])
            ->where('role', 'user')
            ->first();

        if (!$user) {
            throw ValidationException::withMessages([
                'email' => ['Akun tidak ditemukan.'],
            ]);
        }

        if ($user->email_verified_at) {
            throw ValidationException::withMessages([
                'email' => ['Email sudah diverifikasi.'],
            ]);
        }

        $otpRecord = $this->otpService->verify(
            $user,
            $validated['otp'],
            'register'
        );

        // Tandai OTP sudah digunakan.
        $otpRecord->update([
            'used_at' => now(),
        ]);

        // Verifikasi email.
        $user->email_verified_at = now();
        $user->save();

        // Buat token setelah verifikasi berhasil.
        $token = $user->createToken(
            'wicaksono-app',
            ['*'],
            now()->addHours(12)
        )->plainTextToken;

        return response()->json([
            'success' => true,
            'message' => 'Email berhasil diverifikasi.',
            'data' => [
                'user' => $this->userData($user),
                'token' => $token,
            ],
        ]);
    }

    /**
     * Kirim ulang OTP registrasi.
     * POST /api/auth/resend-otp
     */
    public function resendOtp(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'email' => ['required', 'email'],
        ]);

        $user = User::where('email', $validated['email'])
            ->where('role', 'user')
            ->first();

        if (!$user) {
            throw ValidationException::withMessages([
                'email' => ['Akun tidak ditemukan.'],
            ]);
        }

        if ($user->email_verified_at) {
            throw ValidationException::withMessages([
                'email' => ['Email sudah diverifikasi.'],
            ]);
        }

        $this->otpService->send($user, 'register');

        return response()->json([
            'success' => true,
            'message' => 'OTP baru berhasil dikirim.',
        ]);
    }

    /**
     * Login.
     * POST /api/auth/login
     */
    public function login(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'email' => ['required', 'email'],
            'password' => ['required', 'string'],
            'remember' => ['sometimes', 'boolean'],
        ]);

        $user = User::where('email', $validated['email'])
            ->first();

        if (
            !$user ||
            !Hash::check(
                $validated['password'],
                $user->password
            )
        ) {
            throw ValidationException::withMessages([
                'email' => ['Email atau password salah.'],
            ]);
        }

        if (!$user->email_verified_at) {
            throw ValidationException::withMessages([
                'email' => [
                    'Email belum diverifikasi. Silakan verifikasi email terlebih dahulu.',
                ],
            ]);
        }

        $user->tokens()->delete();

        $expiresAt = ($validated['remember'] ?? false)
            ? null
            : now()->addHours(12);

        $token = $user->createToken(
            'wicaksono-app',
            ['*'],
            $expiresAt
        )->plainTextToken;

        return response()->json([
            'success' => true,
            'message' => 'Login berhasil.',
            'data' => [
                'user' => $this->userData($user),
                'token' => $token,
            ],
        ]);
    }

    /**
     * Meminta OTP reset password.
     * POST /api/auth/forgot-password
     */
    public function forgotPassword(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'email' => ['required', 'email'],
        ]);

        $user = User::where('email', $validated['email'])
            ->first();

        // Jangan membocorkan apakah email terdaftar.
        if ($user && $user->email_verified_at) {
            $this->otpService->send(
                $user,
                'reset_password'
            );
        }

        return response()->json([
            'success' => true,
            'message' => 'Jika email terdaftar dan terverifikasi, kode reset akan dikirim.',
        ]);
    }

    /**
     * Verifikasi OTP sekaligus reset password.
     * POST /api/auth/reset-password
     */
    public function resetPassword(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'email' => ['required', 'email'],
            'otp' => ['required', 'digits:6'],
            'password' => [
                'required',
                'string',
                'min:8',
                'confirmed',
            ],
        ]);

        $user = User::where('email', $validated['email'])
            ->first();

        if (!$user || !$user->email_verified_at) {
            throw ValidationException::withMessages([
                'email' => ['Permintaan reset password tidak valid.'],
            ]);
        }

        $otpRecord = $this->otpService->verify(
            $user,
            $validated['otp'],
            'reset_password'
        );

        // Password di-hash otomatis oleh cast User.
        $user->password = $validated['password'];
        $user->save();

        $otpRecord->update([
            'used_at' => now(),
        ]);

        // Cabut semua token lama setelah password diganti.
        $user->tokens()->delete();

        return response()->json([
            'success' => true,
            'message' => 'Password berhasil diperbarui. Silakan login kembali.',
        ]);
    }


    /**
     * Mengubah password pengguna yang sedang login.
     */
    public function updatePassword(Request $request)
    {
        // 1. Validasi input
        $validated = $request->validate([
            'current_password' => [
                'required',
                'string',
            ],
            'password' => [
                'required',
                'string',
                'min:8',
                'confirmed',
            ],
        ], [
            'current_password.required' => 'Password lama wajib diisi.',
            'password.required' => 'Password baru wajib diisi.',
            'password.min' => 'Password baru minimal 8 karakter.',
            'password.confirmed' => 'Konfirmasi password baru tidak cocok.',
        ]);

        // 2. Ambil pengguna yang sedang login
        $user = $request->user();

        // 3. Periksa password lama
        if (!Hash::check(
            $validated['current_password'],
            $user->password
        )) {
            throw ValidationException::withMessages([
                'current_password' => [
                    'Password lama yang kamu masukkan salah.',
                ],
            ]);
        }

        // 4. Pastikan password baru berbeda dari password lama
        if (Hash::check($validated['password'], $user->password)) {
            throw ValidationException::withMessages([
                'password' => [
                    'Password baru harus berbeda dari password lama.',
                ],
            ]);
        }

        // 5. Simpan password baru
        // Model User sudah menggunakan cast password => hashed.
        $user->password = $validated['password'];
        $user->save();

        // 6. Respons berhasil
        return response()->json([
            'success' => true,
            'message' => 'Password berhasil diperbarui.',
        ], 200);
    }


    /**
     * GET /api/auth/me
     */
    public function me(Request $request): JsonResponse
    {
        return response()->json([
            'success' => true,
            'message' => 'Data user berhasil diambil.',
            'data' => [
                'user' => $this->userData($request->user()),
            ],
        ]);
    }

    /**
     * PATCH /api/auth/profile
     */
    public function updateProfile(Request $request): JsonResponse
    {
        $user = $request->user();

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'phone' => ['nullable', 'string', 'max:20'],
        ]);

        $user->name = $validated['name'];
        $user->phone = $validated['phone'] ?? null;

        $user->save();

        return response()->json([
            'success' => true,
            'message' => 'Profil berhasil diperbarui.',
            'data' => [
                'user' => $this->userData($user->fresh()),
            ],
        ]);
    }

    /**
     * POST /api/auth/logout
     */
    public function logout(Request $request): JsonResponse
    {
        $token = $request->user()->currentAccessToken();

        if ($token && method_exists($token, 'delete')) {
            $token->delete();
        }

        return response()->json([
            'success' => true,
            'message' => 'Logout berhasil.',
        ]);
    }

    /**
     * Format data user.
     */
    private function userData(User $user): array
    {
        return [
            'id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'phone' => $user->phone,
            'role' => $user->role->value,
            'email_verified' => (bool) $user->email_verified_at,
        ];
    }
}
