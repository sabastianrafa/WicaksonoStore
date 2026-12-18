<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\Mail;

class TestMail extends Command
{
    protected $signature = 'mail:test {email}';

    protected $description = 'Test pengiriman email SMTP';

    public function handle(): int
    {
        $destination = $this->argument('email');

        try {
            Mail::raw(
                'Email SMTP Wicaksono Store berhasil dikonfigurasi.',
                function ($message) use ($destination) {
                    $message
                        ->to($destination)
                        ->subject('Tes Email Wicaksono Store');
                }
            );

            $this->info('Email berhasil dikirim.');

            return self::SUCCESS;
        } catch (\Throwable $e) {
            $this->error('Gagal mengirim email: ' . $e->getMessage());

            return self::FAILURE;
        }
    }
}