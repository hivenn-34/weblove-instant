# Asset Licenses — Template #001 "Sweet Love Scrapbook"

## Summary

All assets in this template are either:
- **ISC-licensed** icons from Lucide (commercial use OK, no UI attribution required)
- **Original handmade SVGs** created by LoveKu (no third-party license)

No AI-generated images are used. No photos from stock sites are bundled (photos are supplied by the customer at runtime).

---

## 1. Lucide Icons (ISC License)

**License:** ISC  
**Source:** https://github.com/lucide-icons/lucide  
**Commercial use:** Yes  
**Attribution in UI required:** No (attribution in LICENSE file only)  
**Full license text:** `assets/licenses/LUCIDE-LICENSE`

| File | Icon name | Used in section |
|------|-----------|----------------|
| `icons/lock.svg` | lock | PIN section |
| `icons/mail.svg` | mail | Love Letter icon |
| `icons/music.svg` | music | Mute button (sound on) |
| `icons/music-off.svg` | volume-x | Mute button (muted) |
| `icons/replay.svg` | rotate-ccw | Ending replay button |
| `icons/calendar-heart.svg` | calendar-heart | Countdown section |
| `icons/coffee.svg` | coffee | Activity button |
| `icons/ticket.svg` | ticket | Activity button |
| `icons/gift.svg` | gift | Intro button area |
| `icons/sparkles.svg` | sparkles | Loading / Intro decor |
| `icons/map-pin.svg` | map-pin | Activity / Timeline |
| `icons/heart.svg` | heart | General decor |
| `icons/camera.svg` | camera | Scrapbook opening |

---

## 2. Handmade SVG Decorations (LoveKu Original)

**License:** Proprietary — LoveKu internal asset  
**Source:** Created by hand (no third-party origin)  
**Attribution:** None required

| File | Description |
|------|-------------|
| `decorations/cherry-pair.svg` | Two cherries with stem and leaf |
| `decorations/daisy.svg` | 8-petal daisy flower |
| `decorations/butterfly.svg` | Butterfly with pink/lavender wings |
| `decorations/bow.svg` | Decorative bow in lavender |
| `decorations/paper-clip.svg` | Paper clip wire shape |
| `decorations/doodle-arrow.svg` | Hand-drawn curved arrow |
| `decorations/confetti.svg` | Confetti burst shapes |
| `decorations/heart-divider.svg` | Row of 7 hearts for section dividers |
| `decorations/small-heart.svg` | Small solid heart (currentColor) |

---

## 3. Placeholder SVGs (LoveKu Original)

**License:** Proprietary — LoveKu internal asset  
**Source:** Created by hand  
**Attribution:** None required

Files: `fallbacks/placeholder-1.svg` through `fallbacks/placeholder-8.svg`  
Purpose: Shown when customer has not yet uploaded their own photos.

---

## 4. UI Sound Effects + demo music (LoveKu Original, synthesized)

**License:** Proprietary — LoveKu internal asset (CC0-equivalent for our use)
**Source:** Generated programmatically (additive synthesis) by `scripts/gen-template001-sfx.mjs`
**Third-party samples:** None. No branded sounds (no WhatsApp/iPhone/etc.). No hotlink.
**Attribution:** None required. Reproducible: `node scripts/gen-template001-sfx.mjs`

| File | Purpose |
|------|---------|
| `audio-ui/ui-tap.wav` | Soft UI tap |
| `audio-ui/notif.wav` | Generic notification "ting" (not a brand sound) |
| `audio-ui/pin-success.wav` | PIN correct chime |
| `audio-ui/pin-error.wav` | PIN wrong (soft) |
| `audio-ui/page-flip.wav` | Scrapbook page flip |
| `audio-ui/envelope-open.wav` | Letter envelope open |
| `audio-ui/activity-select.wav` | Activity choice pop |
| `audio-ui/ending-sparkle.wav` | Ending shimmer |
| `audio-ui/demo-music.wav` | DEMO/EDITOR ONLY pad loop — **not** shipped in the customer package |

Total SFX ≈ 156 KB (under the 250 KB budget). Demo music is excluded from the
UI/SFX budget and from the customer package (customers upload their own track).

## 5. Inline sticker symbols (index.html)

The cute sticker symbols injected at runtime (`sticker-butterfly`, `sticker-daisy`,
`sticker-bow`, `sticker-cherry`, `sticker-spark`, plus reused `icon-heart`) are
defined inline in `index.html` as SVG `<symbol>`s. They are derived from the
handmade decoration SVGs listed in section 2 (LoveKu Original) and carry the same
license. No third-party origin.

---

## Customer-supplied assets (runtime)

Photos and music are uploaded by the customer at runtime via the LoveKu Editor. These are stored in the customer's `.loveku` package and are NOT bundled with the template. License responsibility for those assets lies with the customer.
