<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <title>Wicaksono Store</title>
</head>
<body style="font-family: Arial, sans-serif; color: #333;">

    <div style="max-width: 500px; margin: auto; padding: 24px;">

        <h2>Wicaksono Store</h2>

        @if ($purpose === 'register')
            <h3>Verifikasi Email</h3>
            <p>Terima kasih telah mendaftar di Wicaksono Store.</p>
            <p>Masukkan kode berikut untuk memverifikasi akun kamu:</p>
        @else
            <h3>Reset Password</h3>
            <p>Kami menerima permintaan untuk mengatur ulang password akun kamu.</p>
            <p>Gunakan kode berikut untuk melanjutkan:</p>
        @endif

        <div style="
            background: #f5f5f5;
            padding: 24px;
            text-align: center;
            font-size: 32px;
            font-weight: bold;
            letter-spacing: 8px;
            border-radius: 8px;
        ">
            {{ $otp }}
        </div>

        <p>Kode berlaku selama 5 menit.</p>
        <p>Jangan berikan kode ini kepada siapa pun.</p>

        <hr>

        <small>Wicaksono Store - Malang</small>

    </div>

</body>
</html>