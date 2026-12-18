<?php

namespace App\Mail;

use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Queue\SerializesModels;

class OtpMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(
        public string $otp,
        public string $purpose
    ) {}

    public function build(): self
    {
        $subject = $this->purpose === 'register'
            ? 'Verifikasi Email Wicaksono Store'
            : 'Reset Password Wicaksono Store';

        return $this->subject($subject)
            ->view('emails.otp');
    }
}
