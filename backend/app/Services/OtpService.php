<?php

namespace App\Services;

use App\Mail\OtpMail;
use App\Models\EmailOtp;
use App\Models\User;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Validation\ValidationException;
use RuntimeException;

class OtpService
{
    /**
     * Membuat dan mengirim OTP.
     */
    public function send(User $user, string $purpose): void
    {
        $lastOtp = EmailOtp::where('user_id', $user->id)
            ->where('purpose', $purpose)
            ->latest()
            ->first();

        // Batasi pengiriman OTP: 60 detik sekali.
        if (
            $lastOtp &&
            $lastOtp->created_at->gt(now()->subSeconds(60))
        ) {
            throw ValidationException::withMessages([
                'email' => [
                    'Silakan tunggu 60 detik sebelum meminta OTP baru.',
                ],
            ]);
        }

        $otp = (string) random_int(100000, 999999);

        // Nonaktifkan OTP sebelumnya.
        EmailOtp::where('user_id', $user->id)
            ->where('purpose', $purpose)
            ->whereNull('used_at')
            ->update([
                'used_at' => now(),
            ]);

        $record = EmailOtp::create([
            'user_id' => $user->id,
            'email' => $user->email,
            'otp_hash' => Hash::make($otp),
            'purpose' => $purpose,
            'attempts' => 0,
            'expires_at' => now()->addMinutes(5),
        ]);

        try {
            Mail::to($user->email)->send(
                new OtpMail($otp, $purpose)
            );
        } catch (\Throwable $e) {
            $record->delete();

            throw new RuntimeException(
                'Email OTP gagal dikirim. Silakan coba kembali.',
                0,
                $e
            );
        }
    }

    /**
     * Memeriksa OTP.
     */
    public function verify(
        User $user,
        string $otp,
        string $purpose
    ): EmailOtp {
        $record = EmailOtp::where('user_id', $user->id)
            ->where('email', $user->email)
            ->where('purpose', $purpose)
            ->whereNull('used_at')
            ->latest()
            ->first();

        if (!$record) {
            throw ValidationException::withMessages([
                'otp' => [
                    'OTP tidak ditemukan atau sudah digunakan.',
                ],
            ]);
        }

        if ($record->expires_at->isPast()) {
            throw ValidationException::withMessages([
                'otp' => [
                    'OTP sudah kedaluwarsa. Silakan minta OTP baru.',
                ],
            ]);
        }

        if ($record->attempts >= 5) {
            throw ValidationException::withMessages([
                'otp' => [
                    'Batas percobaan OTP sudah tercapai.',
                ],
            ]);
        }

        if (!Hash::check($otp, $record->otp_hash)) {
            $record->increment('attempts');

            throw ValidationException::withMessages([
                'otp' => [
                    'Kode OTP yang kamu masukkan salah.',
                ],
            ]);
        }

        return $record;
    }
}
