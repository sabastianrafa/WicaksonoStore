<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;
use RuntimeException;

class AdminSeeder extends Seeder
{
    public function run(): void
    {
        $name = env('ADMIN_NAME');
        $email = env('ADMIN_EMAIL');
        $password = env('ADMIN_PASSWORD');

        if (!$name || !$email || !$password) {
            throw new RuntimeException(
                'ADMIN_NAME, ADMIN_EMAIL, dan ADMIN_PASSWORD harus diatur di .env'
            );
        }

        if (strlen($password) < 12) {
            throw new RuntimeException(
                'Password admin minimal 12 karakter.'
            );
        }

        $user = User::firstOrNew([
            'email' => $email,
        ]);

        $user->name = $name;
        $user->password = $password;
        $user->role = 'admin';
        $user->email_verified_at = now();

        $user->save();
    }
}
