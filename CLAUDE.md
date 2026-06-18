# LoveKu — CLAUDE.md

## Identitas Produk

- **Nama**: LoveKu — Website Romantis Custom
- **Domain publik**: `loveku.my.id`
- **LoveKu Editor**: digunakan pelanggan untuk mengisi data dan export `.weblove`
- **LoveKu Studio**: digunakan owner (tidak ditampilkan/ditautkan di website publik)

## Alur Bisnis

Pelanggan isi data di Editor → upload foto & musik → lihat preview → export `.weblove`
→ owner import ke Studio → preview final → generate ZIP website statis → upload ke Netlify.

## Struktur Folder

```
apps/
  editor/          — Entry point Editor (main.js, vite.config.js, styles, pages, components)
  studio/          — Entry point Studio (main.js, generator-engine.js, styles, pages, components)
packages/
  core/            — Shared: asset-manager (IndexedDB), event-bus, placeholder-parser,
                     sanitizer, schema-validator, store (localStorage), template-engine, zip-manager
  media/           — image-pipeline (resize→WebP), music-editor
  package-format/  — createPackage / readPackage (.weblove format)
  template-runtime/ — config-injector, preview-engine, site-generator
templates/
  template-001/    — "Royal Valentine Love" (manifest.json, schema.json, index.html, assets/)
src/               — Implementasi lama/alternatif (jangan ubah tanpa alasan)
tests/             — Node test runner (build.test.js, final-zip.test.js, package-format.test.js)
docs/              — SOP_JUALAN.md
assets/            — Asset global (gif, images, lottie, music, video)
```

## Stack Aktual

- **Runtime**: Vanilla JavaScript (ES Modules), tidak ada framework UI
- **Build**: Vite 6.x (dua config: `apps/editor/vite.config.js`, `apps/studio/vite.config.js`)
- **Dependency runtime**: `jszip ^3.10.1` (satu-satunya)
- **Storage**: IndexedDB (asset biner via AssetManager), localStorage (project Studio)
- **Format paket**: `.weblove` = ZIP berisi `project.json`, `manifest.json`, `checksum.sha256`, `assets/images/*.webp`, `assets/audio/*`
- **Vite aliases**: `@core`, `@media`, `@package-format`, `@template-runtime`, `@templates`
- **Test**: `node --test tests/*.test.js`

## Commands

```bash
npm run dev:editor      # http://localhost:3000
npm run dev:studio      # Studio dev server
npm run build           # Build editor + studio
npm run test            # Jalankan semua test
```

## Aturan Coding

- Jangan membuat ulang project dari nol.
- Jangan mengganti framework tanpa instruksi eksplisit.
- Pertahankan kode existing yang masih bekerja.
- Template mentah (`templates/`) tidak boleh berubah saat generate — salin dulu.
- Jangan menyimpan Blob URL pada `.weblove` atau output final.
- Jangan memasukkan foto atau musik besar sebagai base64 ke `project.json`.
- Media harus menjadi file dengan relative path di dalam ZIP.
- Jangan membaca atau mengedit `node_modules/`, `dist/`, `outputs/`.
- Jangan menambah dependency berat tanpa alasan yang jelas.
- Jangan melakukan redesign besar tanpa diminta.
- Editor dan Studio: dominan putih, ringan, mobile-friendly.
- Template romantis boleh memiliki visual premium.
- Jangan mengklaim fitur selesai hanya karena UI/tombol sudah ada — verifikasi fungsional.
- Jalankan test dan build yang relevan setelah perubahan.
- Jangan memasukkan secret atau API key ke frontend.

## Cara Kerja Per Tugas

Setiap menerima tugas:
1. Baca hanya file yang relevan (bukan seluruh repo).
2. Periksa Git status jika ada perubahan.
3. Beri rencana maksimal 5 poin.
4. Implementasikan langsung.
5. Jalankan `npm run test` dan/atau build terkait.
6. Periksa Git diff.
7. Laporkan: file yang diubah, command dijalankan, hasil, masalah tersisa.

## Efisiensi Konteks

- Jangan audit seluruh repository untuk tugas kecil — gunakan pencarian terarah.
- Jangan membaca file hasil build atau file generated.
- Satu sesi fokus pada satu kelompok tugas.
- Jangan mengulang isi CLAUDE.md dalam jawaban.
- Saat konteks panjang: pertahankan bug aktif, keputusan arsitektur, file berubah, hasil test.

## Prioritas Project

1. Format `.weblove` (createPackage / readPackage)
2. Asset foto dan musik (IndexedDB, image-pipeline)
3. Import Studio
4. Generator ZIP final (`apps/studio/generator-engine.js`)
5. Autosave dan IndexedDB
6. Validasi Editor
7. Sistem musik
8. Template #1 (`template-001`) — selesaikan dulu end-to-end
9. Landing page
10. Template tambahan — jangan mulai sebelum alur Template #1 selesai dari Editor sampai ZIP

## Agent Skills (project-level)

| Skill | Gunakan saat |
|---|---|
| `accessibility` | Audit form Editor, image alt text, touch target, keyboard navigation, ARIA, contrast warna |
| `performance` | Optimasi template (LCP, lazy load foto, debounce, rAF), image WebP pipeline, audio loading |
| `modern-javascript-patterns` | Review pola ES6+ di `packages/` atau `apps/`, async/await, destructuring, module patterns |
