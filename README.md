# Kala

Galeri foto di atas peta Jawa dan pulau-pulau yang termasuk wilayah administratifnya, termasuk Madura. Tanpa konfigurasi Firebase, foto mode demo disimpan di IndexedDB di browser yang sama.

## Firebase dan Vercel

1. Firebase Auth dan Firestore menggunakan proyek `kala-me`. Terapkan aturan akses dari repo dengan `npx firebase-tools deploy --only firestore:rules --project kala-me` menggunakan akun yang punya izin. Aturan juga bisa dipublikasikan dari tab Rules di Firebase Console.
2. Impor repo ke Vercel. Konfigurasi buildless di `vercel.json` menyajikan `dist` dan fungsi `/api/photo`, `/api/regions`, serta `/api/cleanup`.
3. Di Vercel, hubungkan satu **Vercel Blob store dengan akses Private**. Pastikan `BLOB_READ_WRITE_TOKEN` tersedia untuk lingkungan Preview dan Production yang akan dipakai. Vercel menyediakan token ketika store disambungkan. Token hanya digunakan oleh fungsi server.
4. Deploy Preview, lalu tambahkan hostname Preview ke **Authentication → Settings → Authorized domains** di Firebase.
5. Uji masuk dengan dua akun, unggah, buka album privat, tandai satu foto publik, terbitkan galeri, dan cek bahwa akses publik berhenti saat foto diprivatkan atau dipindahkan ke tong sampah.

Firebase Cloud Storage dan paket Blaze tidak diperlukan untuk penyimpanan foto. Foto hasil kompresi dibatasi 4 MiB agar bisa dikirim lewat fungsi Vercel.

Galeri yang diterbitkan menampilkan interaksi bagi pengunjung yang sudah masuk. Tayangan unik dihitung sekali per akun per galeri, di luar kunjungan pemilik. Suka bisa dibatalkan. Panel memuat 20 komentar terbaru dan jumlah seluruh komentar. Mode Peta saja tetap berupa tautan tanpa interaksi akun.

## Tautan dan subdomain

Foto bersifat privat secara default. Pengunjung tanpa login hanya melihat wilayah yang ditandai. Pengunjung yang masuk bisa melihat foto dengan opsi “Tampilkan di galeri publik” dan meminta akses ke foto privat. Pemilik bisa menyetujui, menolak, atau mencabut akses melalui **Permintaan akses** di beranda. Persetujuan berlaku pada seluruh foto privat di galeri, termasuk foto baru. API foto memeriksa izin pada setiap permintaan.

Peta anonim mengambil wilayah foto publik saat halaman dibuka. Dokumen lama `galleryMaps` tidak dibaca. Tautan statis `?peta=1` lama tetap memuat penanda dalam fragmen URL yang sudah dibagikan dan tidak dapat ditarik kembali. Tautan baru hanya menyertakan wilayah publik ketika Firebase aktif.

Foto di tong sampah dapat dipulihkan selama 30 hari selama jumlah aktif belum mencapai 100. Mode demo membersihkan sampah saat dibuka. Di server, cron harian memproses hingga 100 entri yang lewat 30 hari mulai sekitar 02.15 UTC. Penghapusan fisik bisa tertunda bila ada antrean atau kegagalan. Pantau log dan dokumen tertua, terutama bila ada entri rusak atau foto aktif dengan ID yang sama. Jangan hapus Blob manual tanpa memeriksa foto aktif.

Domain utama adalah `kala.mamskie.dev`. Setelah DNS, sertifikat wildcard dan Firebase Auth siap, uji `nama.kala.mamskie.dev` serta `/?galeri=nama`. Host lain termasuk Preview tetap menghasilkan tautan kueri. Uji login di host yang dipakai pengunjung.

## Urutan rilis dan uji

1. Gunakan lingkungan tepercaya. Beri fungsi server akses Firestore proyek yang benar melalui identitas aplikasi atau JSON akun layanan khusus di `KALA_SERVICE_ACCOUNT` dengan izin baca/tulis data minimum. SDK server melewati rules. Jangan menaruh kredensial di repo, frontend, log, atau preview dari kode yang belum dipercaya. Tanpa akses ini peta anonim, upload, restore dan cleanup gagal.
2. Tambahkan indeks grup koleksi `trashedPhotos` untuk `deletedAt` naik sesuai `firestore.indexes.json` melalui Firebase Console. Pertahankan indeks lain. Pasang `CRON_SECRET` acak hanya di server produksi setelah memeriksa retensi dan menguji cleanup dengan data sintetis terisolasi. Tanpa secret fungsi menolak semua permintaan.
3. Di checkout uji, jalankan `npm ci`, lalu `npm install --no-save firebase @firebase/rules-unit-testing`. Jalankan `node --test tests/cache.mjs tests/validation.mjs`. Dengan Java 21 dan Firebase CLI, jalankan `firebase emulators:exec --project demo-kala --only firestore 'node tests/rules.mjs && node --test tests/server.mjs'`. Gunakan emulator kosong karena pengujian menghapus data emulator.
4. Siapkan server dan aplikasi sebelum mengaktifkan rules yang menutup create SDK. Koordinasikan rilis dengan deploy rules manual pada langkah Firebase di atas. Uji akun pemilik, anonim, login biasa, disetujui dan dicabut pada tautan lama dan baru. Periksa tab Network dan konsol CSP.
5. Uji batas 10 reservasi unggah per hari WIB per akun, termasuk transfer gagal sesudah reservasi. Cek batas 100 foto aktif saat pemulihan dan upload. Coba komentar kedua dalam 30 detik di galeri sama, hapus sebagai penulis dan pemilik, lalu periksa hitungan. Setelah penolakan atau pencabutan, hanya pemilik yang dapat memberikan akses kembali.


## Data peta

Data mencakup 119 kabupaten dan kota di Banten, Jakarta, Jawa Barat, Jawa Tengah, DI Yogyakarta, dan Jawa Timur. Data berasal dari [KPU OSM Boundaries, versi 2026-10-10b](https://github.com/ahsa29/kpu-osm-boundaries-2026), berdasarkan OpenStreetMap. Geometri disederhanakan dengan Mapshaper menggunakan interval 35 meter. ID album Jawa dari versi sebelumnya dipertahankan.

Peta dunia memakai [Natural Earth Admin 0 Countries 1:110m](https://www.naturalearthdata.com/downloads/110m-cultural-vectors/110m-admin-0-countries/). Provinsi Indonesia yang masih terkunci berasal dari peta nasional pada sumber OSM yang sama. Data gabungan tersedia di `dist/world.json`.

Saat Firebase aktif, pengajuan wilayah tersimpan di Firestore pada `regionRequests/{uid}/places/{place}` dan dapat dilihat melalui Firebase Console. Mode demo menyimpan pengajuan di browser.

© OpenStreetMap contributors. Data turunan tersedia sebagai `dist/regions.json` dengan [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/).

