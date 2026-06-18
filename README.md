# LoveKu

**Website Romantis Custom** — Sistem produksi website romantis statis.

## Arsitektur

LoveKu terdiri dari 2 aplikasi + shared packages:

```
loveku/
├── apps/editor/       → LoveKu Editor (buyer, online)
├── apps/studio/       → LoveKu Studio (owner, internal)
├── packages/core/     → Shared logic (store, event-bus, dll)
├── packages/media/    → Image pipeline, music editor
├── packages/package-format/  → .weblove format
├── packages/template-runtime/ → Preview & config injection
└── templates/         → Template HTML (readonly!)
```

### LoveKu Editor
- Digunakan oleh **buyer** secara online
- Wizard 7 langkah: Data → Pesan → Foto → Musik → Interaktif → Preview → Export
- Output: file `.weblove` (data + asset, tanpa template HTML)
- Mobile-first, light theme

### LoveKu Studio  
- Digunakan oleh **owner** secara internal
- Import `.weblove` → Preview → Generate Website → Deploy
- Output: ZIP berisi website HTML final siap deploy ke Netlify
- Template mentah **tidak pernah ditimpa**

## Quick Start

```bash
# Install
npm install

# Run Editor (port 3000)
npm run dev:editor

# Run Studio (port 3001)
npm run dev:studio

# Build
npm run build:editor
npm run build:studio
```

## Alur Kerja

```
Buyer → Editor → .weblove → WhatsApp → Owner → Studio → Website ZIP → Netlify
```

1. Buyer buka Editor, pilih template
2. Buyer isi data, upload foto & musik
3. Buyer download file `.weblove`
4. Buyer kirim `.weblove` ke owner via WhatsApp
5. Owner import `.weblove` di Studio
6. Owner klik Generate → download website ZIP
7. Owner deploy ZIP ke Netlify

## Tech Stack

- **Vite** — Build tool
- **Vanilla JS** — No framework
- **IndexedDB** — Asset storage (blob)
- **Canvas API** — Image processing (WebP, resize, EXIF)
- **Web Audio API** — Music waveform & preview
- **JSZip** — Package creation
- **SHA-256** — Package integrity

## Template

Template terletak di `templates/template-{id}/`:
- `manifest.json` — Metadata template
- `schema.json` — Field schema untuk form
- `index.html` — Template HTML (baca `window.__LOVEKU_CONFIG__`)

### Menambah Template Baru

1. Buat folder `templates/template-002/`
2. Buat `manifest.json` dengan `id`, `name`, `version`, `entryFile`
3. Buat `schema.json` dengan array `fields` dan `groups`
4. Buat `index.html` yang membaca `window.__LOVEKU_CONFIG__`
5. Template akan otomatis ter-detect oleh `import.meta.glob`

## Package Format (.weblove)

File `.weblove` adalah ZIP dengan struktur:
```
project.json          → Data pelanggan + referensi media
manifest.json         → Metadata template
checksum.sha256       → SHA-256 hash project.json
assets/images/*.webp  → Foto (sudah diproses)
assets/audio/*        → Musik
```

## License

Proprietary — LoveKu © 2026
