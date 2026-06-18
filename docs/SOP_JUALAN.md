# 💝 Panduan Jualan (SOP) LoveKu

Dokumen ini adalah Standar Operasional Prosedur (SOP) lengkap untuk menjalankan bisnis jualan hadiah website LoveKu. 

Ikuti langkah-langkah di bawah ini dari menerima pesanan hingga mengirimkan hasil akhir ke pelanggan.

---

## 1️⃣ Menyiapkan Demo & Landing Page
Website root (di luar folder `apps`) adalah Landing Page `loveku.my.id`.
1. Upload isi folder project (hanya file landing page) ke hosting utama Anda (misal `loveku.my.id`).
2. Ganti link WhatsApp di tombol CTA dengan nomor WA admin Anda.
3. Siapkan satu website hasil generate sebagai "Live Demo" (misal di `demo.loveku.my.id`) dan hubungkan linknya di Landing Page.

---

## 2️⃣ Menerima Order & Mengirim Link Editor (Buyer)
Ketika ada pelanggan yang ingin membeli:
1. Pastikan **LoveKu Editor** sudah di-hosting (misal: Netlify, Vercel, atau di subdomain `editor.loveku.my.id`).
2. Berikan link Editor tersebut kepada pembeli.
3. Pembeli akan mengisi formulir (Nama, PIN, Foto, Musik, Pesan Cinta) secara mandiri lewat HP mereka.
4. Di step terakhir, pembeli akan mengklik tombol **"Download Data (.weblove)"**.
5. Minta pembeli untuk mengirimkan file `.weblove` tersebut ke WhatsApp admin beserta bukti pembayaran.

> [!TIP]
> **Kenapa pakai file `.weblove`?**
> File ini sudah berisi semua foto yang di-crop, dikompres (WebP), dan data teks pelanggan. Admin tidak perlu lagi menagih foto satu-satu lewat chat yang memakan waktu.

---

## 3️⃣ Memproses Order di LoveKu Studio (Owner)
Hanya Anda (Owner) yang memiliki akses ke **LoveKu Studio**.
1. Buka **LoveKu Studio** di komputer Anda (jalankan `npm run dev:studio` atau hosting di server privat yang dipassword).
2. Pergi ke halaman **Import**.
3. Drag & drop file `.weblove` yang dikirim oleh pelanggan.
4. Studio akan memuat semua data pelanggan dan foto-fotonya.
5. Anda bisa mengecek ulang di halaman **Dashboard** atau **Preview** jika ada typo dari pelanggan.
6. Pergi ke halaman **Generate** dan klik tombol **Render Website**.
7. Studio akan memproses dan mengunduh file `.zip` (contoh: `loveku-royallove-164923.zip`).

---

## 4️⃣ Deploy / Hosting Website Pelanggan
Setelah Anda mendapatkan file ZIP, langkah terakhir adalah meng-online-kannya agar bisa dibuka oleh pelanggan.

### Cara Cepat Menggunakan Netlify Drop (Gratis)
1. Buka [app.netlify.com/drop](https://app.netlify.com/drop) (pastikan Anda sudah login akun Netlify).
2. Drag & drop file `.zip` tadi ke dalam kotak Netlify.
3. Tunggu beberapa detik, Netlify akan memberikan URL acak (contoh: `https://cheerful-torte-123.netlify.app`).
4. (Opsional) Pergi ke **Site Settings > Domain Management** di Netlify, lalu klik **Options > Edit site name**. Ubah namanya menjadi lebih personal (contoh: `https://untuk-dinda.netlify.app`).

> [!NOTE]
> Anda juga bisa menggunakan hosting cPanel biasa. Cukup upload file ZIP ke *File Manager* -> *public_html*, lalu Ekstrak.

---

## 5️⃣ Pengiriman ke Pelanggan
Kirimkan pesan template ini ke pelanggan beserta link websitenya:

```text
Halo Kak [Nama Pembeli], pesanan website hadiah LoveKu-nya sudah jadi ya! 🎉

Silakan berikan link ini ke pasangan/orang tersayang kakak:
👉 https://untuk-dinda.netlify.app

Jangan lupa, PIN untuk membukanya adalah: [PIN]

Terima kasih sudah mempercayakan hadiah spesialnya di LoveKu! 💝
Jika ada kendala, bisa langsung hubungi kami ya.
```

---

## FAQ & Troubleshooting

- **Q: Apakah musiknya berukuran besar?**
  A: Musik yang diupload pembeli di-trim maksimal 60 detik oleh Editor. File akan otomatis dikonversi dan disimpan di dalam file `.weblove`.

- **Q: Kenapa saat di Studio fotonya tidak muncul?**
  A: Pastikan file `.weblove` tidak corrupt saat dikirim via WhatsApp. Disarankan pembeli mengirim file sebagai "Document" di WA.

- **Q: Bolehkah pembeli mengisi langsung di Studio?**
  A: Bisa. Jika pembeli kebingungan memakai Editor, admin bisa membuka Studio dan mengisikan data + foto pembeli secara manual.

---
🚀 **Sukses terus jualan instantnya bosku!**
