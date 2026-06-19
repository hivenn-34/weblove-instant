# Template #1 — Royal Valentine Journey
# Panduan Asset & Prompt Imagen 4

Dokumen ini berisi rencana asset visual untuk Template #1.
Gunakan prompt di bawah di Google Imagen 4 / Midjourney / Firefly.
SVG fallback sudah tersedia di `templates/template-001/assets/fallbacks/`.

---

## Palette Resmi

| Nama       | Hex       | Fungsi                              |
|------------|-----------|-------------------------------------|
| Burgundy   | `#7B0D1E` | Warna dominan, background utama     |
| Blush Pink | `#FFB7C5` | Aksen, partikel, teks sekunder      |
| Ivory      | `#FFFAF5` | Background scrapbook, teks utama    |
| Warm Gold  | `#C9A84C` | Border, bintang, aksen premium      |

---

## 1. Background Section

### 1a. Intro Card Background
**Ukuran**: 800×600px, PNG/WebP
**Prompt**:
```
Dark burgundy velvet texture, deep wine red fabric with subtle sheen,
luxury romantic background, soft dramatic lighting,
no text, no faces, seamless tile-ready, 8K detail
```

### 1b. Scrapbook Pages Texture
**Ukuran**: 600×800px, PNG
**Prompt**:
```
Aged ivory paper texture, warm cream parchment, subtle watercolor rose
floral border corners in blush pink and dusty rose,
no text, vintage romantic stationery feel, high resolution scan quality
```

### 1c. Countdown Section Background
**Ukuran**: 1200×800px, WebP
**Prompt**:
```
Dark romantic background, deep burgundy midnight sky with scattered
golden stars and rose gold dust particles, dreamy bokeh,
no text, no faces, cinematic photography
```

---

## 2. Decorasi & Frame

### 2a. Gold Ornamental Corner Frame
**Ukuran**: 300×300px, PNG transparansi
**Prompt**:
```
Victorian gold ornamental corner decoration, filigree flourish,
luxury wedding invitation style, isolated on transparent background,
warm gold color #C9A84C, high detail vector illustration style
```

### 2b. Floral Rose Divider
**Ukuran**: 600×120px, PNG transparansi
**Prompt**:
```
Watercolor pink rose and baby's breath floral divider line,
horizontal composition, soft blush and ivory tones,
transparent background, elegant wedding style
```

### 2c. Wax Seal Heart
**Ukuran**: 200×200px, PNG transparansi
**Prompt**:
```
Red wax seal stamp with heart motif, vintage letter aesthetic,
deep burgundy color, gold shimmer edge, isolated on transparent background,
top-down view, detailed texture
```

---

## 3. Scrapbook Tape & Stickers

### 3a. Polaroid Frame Overlay
**Ukuran**: 400×500px, PNG transparansi
**Prompt**:
```
White polaroid photo frame, slightly worn edges, soft shadow,
isolated on transparent background, classic instant photography style
```

### 3b. Washi Tape Strips
**Ukuran**: 200×40px per strip, PNG transparansi
**Prompt**:
```
Washi tape strip with small rose floral pattern, blush pink and ivory,
slightly transparent, slight shadow, isolated on white,
stationery aesthetic, top-down view
```

---

## 4. Universe / 3D Scene Assets

### 4a. Rose Gold Star Particle
**Ukuran**: 64×64px, PNG transparansi
**Prompt**:
```
Single rose gold star particle, soft glow aura,
warm gold and pink tone, radial gradient, isolated on black,
for particle system use, high contrast glow
```

### 4b. Blush Heart 3D
**Ukuran**: 256×256px, PNG transparansi
**Prompt**:
```
Single glossy 3D heart shape, blush pink with rose highlight,
soft studio lighting, isolated on transparent background,
romantic Valentine aesthetic, physically-based rendering style
```

---

## 5. Loading Screen

### 5a. Animated Heart Glow
**Ukuran**: 200×200px, PNG (atau animasi 30fps WebP)
**Prompt**:
```
Glowing red heart icon, deep burgundy center, bright rose gold radiance,
neon valentine aesthetic, isolated on transparent dark background,
pulsing glow effect
```

---

## 6. Audio UI (Placeholder)

Karena tidak ada file musik bawaan, pastikan:
- Demo deployment menggunakan musik bebas royalti
- Rekomendasikan kepada pelanggan: file MP3 < 5MB, 128kbps
- Format yang diterima: `.mp3`, `.m4a`, `.ogg`

Sumber musik bebas royalti:
- [Pixabay Music](https://pixabay.com/music/) — filter "romantic piano"
- [FreePD](https://freepd.com/) — classical romantic
- [Incompetech](https://incompetech.com/) — oleh Kevin MacLeod

---

## 7. Rencana Produksi Asset

| Asset | Status | Prioritas |
|-------|--------|-----------|
| SVG fallbacks (placeholder-1 s/d 8) | ✅ Selesai | — |
| Background intro | 🔴 Belum | Tinggi |
| Scrapbook texture | 🔴 Belum | Tinggi |
| Gold corner frame | 🔴 Belum | Sedang |
| Rose divider | 🔴 Belum | Sedang |
| Floral decorations | 🔴 Belum | Rendah |
| Universe star particle | 🔴 Belum | Rendah (Three.js generate canvas) |

---

## 8. Spesifikasi Output

- **Format foto pelanggan**: WebP, max 1600px di sisi terpanjang, quality 0.82
- **Format musik**: MP3 atau M4A, ≤ 5MB, 128kbps
- **Format asset template**: WebP atau PNG (untuk yang butuh transparansi)
- **Total bundle asset template target**: < 2MB (diluar foto & musik pelanggan)
