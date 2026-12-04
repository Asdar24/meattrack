# MeatTrack

## Konfigurasi
1. Firebase Console: buat project, aktifkan **Authentication (Email/Password)** dan **Firestore**.
2. Tambah Web App, salin config ke `firebase-config.js`.
3. Buat akun owner: Authentication > Users > Add user. Salin UID-nya.
4. Firestore > koleksi `users` > dokumen ber-ID UID tadi: `{name:"Pemilik", role:"owner", active:true}`.
5. Akun kasir dibuat dengan cara sama (`role:"cashier"`). Nonaktifkan dengan `active:false`.
   Pembuatan akun dari frontend tanpa backend tidak aman, jadi sengaja dilakukan lewat Console.
6. Edit nama/alamat toko di konstanta `STORE` pada `app.js`.

## Jalankan lokal
`npx serve .` lalu buka http://localhost:3000 (modul ES butuh server, bukan file://).

## Deploy
`npm i -g firebase-tools && firebase login && firebase init` (pilih Hosting + Firestore, pakai file yang ada) lalu `firebase deploy`.
Rules wajib ikut ter-deploy.

## Batasan keamanan
Tanpa Cloud Functions, aturan bisnis (harga, total, pengurangan stok) divalidasi di klien. Rules hanya membatasi akses per role,
mencegah stok negatif, mencegah ubah/hapus nota, dan mencegah naik role sendiri. Pengguna aktif yang berniat jahat masih bisa
memalsukan nilai transaksi baru. Mitigasi: batasi akun kasir yang dipercaya, audit `sales` dan `stock_movements`.

## Tambahan
- Aktifkan **Storage** di Firebase Console (foto produk, maks 1 MB, hanya Owner).
- Deploy rules dan indeks: `firebase deploy --only firestore,storage`. Indeks komposit butuh beberapa menit sampai aktif.
- Menu *Kasir & akun*: kasir baru dibuat lewat instance Firebase kedua agar sesi Owner tidak terputus; peran selalu `cashier`.
  Penghapusan akun Authentication tetap lewat Console; gunakan Nonaktifkan.
- Nama toko, alamat, dan telepon nota diatur di menu *Pengaturan*.

## Halaman
`index.html` mengarahkan ke `login.html`. Setelah login berhasil pengguna dipindahkan ke `dashboard.html` (aplikasi). Jika belum login, `dashboard.html` otomatis kembali ke `login.html`.
