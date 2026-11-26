# Atomic Quest

Habit tracker bergaya RPG pixel art. Progres 1% per hari jadi grinding buat "main character" kamu.
Terinspirasi dari buku *Atomic Habits* karya James Clear. Proyek ini tidak berafiliasi dengan penulis atau penerbitnya.

![Tampilan game](docs/screenshot.png)

## Fitur

| Konsep | Di game |
|---|---|
| Habit Scorecard (+ − =) | **+** jadi Quest, **−** jadi Monster, **=** dicatat |
| Identitas | Setiap kebiasaan baik yang selesai = 1 suara identitas |
| 4 hukum dan kebalikannya | "Equipment" di tiap quest dan monster |
| Aturan 2 menit | Versi mini quest dan timer |
| Perbaikan 1% | Kurva compounding (model skor untuk motivasi) |
| Review berkala | Review mingguan dan habit tracker 12 minggu |

Ada juga level, perlengkapan karakter, trofi, toko hadiah, suara chiptune, login Google, dan sinkron antar perangkat.

## Teknologi

Vanilla JavaScript + Canvas (semua pixel art digambar lewat kode), Vite, Supabase (Auth + Postgres + RLS), Vercel.

## Arsitektur

- `src/art.js` sprite dan dunia pixel art
- `src/game.js` logika game dan tampilan
- `src/sync.js` sinkron offline-friendly: log digabung per catatan, profil memakai versi terbaru
- `src/store.js` akses tabel `saves`
- `supabase/migrations/` skema dan Row Level Security

Tiap user cuma bisa membaca dan mengubah barisnya sendiri, ditegakkan di database lewat RLS.
Kunci yang dipakai di browser adalah *publishable key*, yang memang aman untuk publik.
Jangan pernah memasukkan secret atau `service_role` key ke repo atau env `VITE_*`.

`delete_my_account()` sengaja `security definer` supaya user bisa menghapus akunnya sendiri.
Fungsi itu hanya menghapus baris milik pemanggil. Security Advisor Supabase akan menandainya sebagai peringatan.

## Jalankan lokal

```bash
npm install
cp .env.example .env.local   # isi URL dan publishable key
npm run dev
```

Tambahkan `http://localhost:5173` di Supabase: Authentication > URL Configuration > Redirect URLs.

## Tes

```bash
npm test          # logika sinkron
npm run test:db   # RLS, butuh server Postgres lokal kosong
```

## Deploy

1. **Supabase**: buat project, jalankan file di `supabase/migrations/` lewat SQL Editor.
2. **Vercel**: import repo ini, lalu isi env `VITE_SUPABASE_URL` dan `VITE_SUPABASE_PUBLISHABLE_KEY`.
3. **Google Cloud Console** (Google Auth Platform): buat OAuth client tipe *Web application*.
   - Authorized JavaScript origins: domain Vercel kamu
   - Authorized redirect URIs: `https://<ref>.supabase.co/auth/v1/callback`
   - Audience: *External*, lalu *Publish app* supaya bukan cuma test user yang bisa login
4. **Supabase** > Authentication > Sign In / Providers > Google: tempel Client ID dan Client Secret.
5. **Supabase** > Authentication > URL Configuration: Site URL dan Redirect URL = domain Vercel.
6. Isi email kontak di `public/privacy.html`.

## Batasan

- XP dihitung di browser, jadi belum cocok untuk leaderboard kompetitif.
- Kalau profil yang sama diubah di dua perangkat saat offline, kolom profil memakai versi terbaru (daftar kebiasaan tetap digabung).
- Paket gratis Vercel (Hobby) hanya untuk pemakaian non-komersial. Pindah paket sebelum memonetisasi.
- Project Supabase gratis dijeda setelah sekitar seminggu tanpa aktivitas.
