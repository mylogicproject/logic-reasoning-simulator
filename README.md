# Logic Reasoning Simulator

Aplikasi web sederhana bertema pendidikan untuk menguji ekspresi logika proposisional dengan fokus pada operator **Implikasi (`→`)** dan **Bi-Implikasi (`↔`)** yang menggunakan **lebih dari 2 operan** (hingga 5 operan unik), dengan studi kasus **Kehadiran Mahasiswa dan Kelulusan Mahasiswa**.

Dibangun menggunakan HTML, CSS, dan JavaScript murni tanpa pustaka eksternal maupun proses *build*, sehingga mudah dibuka langsung di browser dan mudah dijelaskan dalam laporan akademik.

---

## Akun Login Demo

Aplikasi dilengkapi halaman login sederhana (autentikasi simulasi sisi klien):

- **Username:** `admin`
- **Password:** `admin 123` *(perhatikan ada spasi sebelum `123`)*

---

## Cara Menjalankan

1. Buka folder `c:\project A\logic-reasoning-simulator\`.
2. Klik dua kali file `index.html` untuk langsung membukanya di browser (Chrome, Edge, Firefox, dll.).
3. *(Opsional)* Jika ingin dijalankan melalui server lokal, dapat disalin ke `htdocs` XAMPP atau disajikan lewat web server lokal.

---

## Fitur Utama

- **Halaman Login Sederhana** — Autentikasi demo (`admin` / `admin 123`) dengan tombol lihat/sembunyikan password, opsi ingat sesi, dan tombol keluar.
- **Evaluasi Kehadiran & Kelulusan Mahasiswa** — Input nama, NIM, persentase kehadiran, dan nilai akhir dengan aturan tegas **nilai < 80 dinyatakan Tidak Lulus** (dan batas kehadiran default **≥ 75%**). Otomatis memetakan ke proposisi `P`, `Q`, `R` dan mengevaluasi dengan metode **Implikasi (`→`)** atau **Bi-Implikasi (`↔`)**, lengkap dengan ringkasan statistik, rekap data tersimpan (`localStorage`), uji klaim manual `R`, serta tombol **Unduh CSV Rekap**.
- **Simulator Logika Multi-Operan (> 2 Operan)** — Mendukung simbol Unicode maupun ASCII:
  - Implikasi: `→`, `->`, `=>`
  - Bi-Implikasi: `↔`, `<->`, `<=>`
  - Negasi (bantu): `¬`, `~`, `!`, `NOT`
  - Pengelompokan: `(` dan `)`
- **Pilihan Aturan Asosiatif** — Pengelompokan **Asosiatif Kanan** (standar logika) atau **Asosiatif Kiri** untuk rantai tanpa tanda kurung.
- **Perbandingan Kiri vs Kanan** — Membandingkan seluruh baris tabel kebenaran dan langsung menampilkan contoh pembeda (*counterexample*).
- **Langkah Penalaran Bertahap** — Menjelaskan alasan logika di balik setiap tahap evaluasi dari dalam ke luar.
- **Visualisasi Pohon Ekspresi (SVG)** — Menampilkan diagram pohon sintaks dengan status nilai **T** (hijau) / **F** (merah) pada setiap simpul.
- **Tabel Kebenaran Otomatis** — Menampilkan seluruh `2ⁿ` kombinasi, klasifikasi (**Tautologi**, **Kontradiksi**, **Kontingensi**), klik baris untuk menguji, tombol **Unduh CSV**, dan **Cetak Halaman**.
- **Tab Materi & Kerangka Laporan** — Berisi ringkasan tabel kebenaran dasar, penjelasan asosiatif multi-operan, serta draf kerangka laporan siap salin.

---

## Struktur File

| File | Fungsi |
| --- | --- |
| `index.html` | Struktur halaman utama, tab Simulator, serta tab Materi & Kerangka Laporan. |
| `style.css` | Tata letak responsif bertema pendidikan dan gaya cetak (*print-friendly*). |
| `logic-engine.js` | Modul mesin logika murni (*tokenizer*, *recursive descent parser*, evaluator bertahap, generator tabel kebenaran, dan pembanding asosiatif). |
| `app.js` | Pengatur interaksi pengguna, preset kasus, render pohon SVG, dan ekspor CSV. |
| `README.md` | Dokumentasi singkat aplikasi dan bahan acuan laporan. |

---

## Bahan Acuan Laporan

### 1. Identifikasi Masalah
- Penentuan status **kelulusan mahasiswa** berdasarkan syarat **kehadiran** dan **nilai akhir (nilai di bawah 80 tidak lulus)** melibatkan lebih dari dua pernyataan (proposisi), sehingga perlu diuji dengan logika multi-operan.
- Terdapat miskonsepsi bahwa implikasi bersifat asosiatif, padahal `(P → Q) → R` tidak sama dengan `P → (Q → R)` pada aturan akademik berantai.
- Evaluasi manual tabel kebenaran dan rekap data mahasiswa memakan waktu dan rentan kesalahan hitung.
- Dibutuhkan media bantu visual sederhana dengan halaman login agar dosen atau petugas akademik dapat menguji data mahasiswa sekaligus melihat alur penalaran langkah demi langkah.

### 2. Tujuan
- Membangun program web sederhana dengan fitur login untuk mengevaluasi **kehadiran dan kelulusan mahasiswa** dengan aturan **nilai < 80 tidak lulus**.
- Menerapkan metode **Implikasi (`→`)** dan **Bi-Implikasi (`↔`)** multi-operan pada data mahasiswa maupun ekspresi bebas.
- Menampilkan penjelasan penalaran bertahap, diagram pohon ekspresi SVG, dan tabel kebenaran otomatis lengkap beserta klasifikasi *Tautologi*, *Kontradiksi*, atau *Kontingensi*.
- Mendemonstrasikan perbedaan pengelompokan asosiatif kiri dan kanan pada ekspresi berantai tanpa tanda kurung.

### 3. Manfaat
- **Bagi Mahasiswa/Pelajar:** Memahami keterkaitan batas kehadiran, batas nilai 80, dan status kelulusan melalui logika implikasi dan bi-implikasi.
- **Bagi Dosen/Pengajar:** Mempermudah simulasi evaluasi data mahasiswa dan menjadi alat peraga interaktif di kelas untuk menunjukkan *counterexample* secara cepat.
- **Secara Akademik:** Contoh implementasi *recursive descent parser* dan *Abstract Syntax Tree (AST)* sederhana.

### 4. Batasan Masalah
- Aturan kelulusan menetapkan **nilai di bawah 80 (< 80) dinyatakan tidak lulus**, dan batas kehadiran default **75%** (dapat disesuaikan).
- Operator difokuskan pada **Implikasi (`→`)**, **Bi-Implikasi (`↔`)**, **Negasi (`¬`)**, dan tanda kurung `()`.
- Simulator bebas mendukung maksimal **5 operan unik** (hingga 32 baris tabel kebenaran) dalam logika dua nilai (**Benar/T** dan **Salah/F**).
- Fitur login dan penyimpanan rekap data mahasiswa berjalan di sisi klien (*client-side* dengan `localStorage`) tanpa basis data atau server backend.
