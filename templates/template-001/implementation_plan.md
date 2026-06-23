# Redesign template-001 (Warm Personal Scrapbook)

This plan outlines the redesign of the `template-001` UI based on the "Warm Personal Scrapbook" visual direction, maximizing local assets and ensuring responsive, neat, and accessible design without changing underlying logic or the 3D Universe.

## User Review Required
Please review the proposed plan. Note that no external dependencies or large libraries will be added, and all modifications are focused on CSS, HTML layout, and localized SVG assets within `index.html`.

## Open Questions
None at this moment. The requirements are detailed and clear.

## Proposed Changes

### `index.html`

We will perform targeted updates within `index.html` (the primary file containing HTML, CSS, and JS). 

**1. Global Styles & Assets**
- **Reduce Decorations**: Decrease the number and opacity of floating particles (hearts, petals, dust) by 60-70% via CSS adjustments. Ensure they use `z-index` properly so they never overlap text or interactive elements.
- **Icons**: Replace all UI emojis (buttons, navigation, activities) with inline SVG versions from the `assets/icons` directory (e.g., `lock.svg`, `mail.svg`, `calendar-heart.svg`, `coffee.svg`, `ticket.svg`, `map-pin.svg`).
- **Typography & Colors**: Ensure the base font weight is 400-500 for body text with optimized `line-height` for readability. Ensure high contrast. Remove excessive glows.

**2. Intro Section (`#s-intro`)**
- **Remove**: Fake WhatsApp notification bubble.
- **Layout Restructure**: Create a new layout featuring one polaroid of the first photo (`D.page1Photos[0]`), a main letter card containing the receiver label, title, subtitle, and sender name.
- **Desktop**: Apply a maximum width of 900-1000px, centering the composition or using a balanced two-column layout. Remove the empty white back panel.
- **Decorations**: Limit to a maximum of two small decorations (e.g., wax seal/button and one tape).
- **Copy**: Update label, title, subtitle, sender, and CTA.

**3. PIN Section (`#s-pin`)**
- **Icons**: Replace the success emoji with a check/heart SVG. Replace the delete key text with a backspace SVG. Add the `lock.svg` icon to the header.
- **Visuals**: Reduce box-shadow glows. Make the modal background more solid and premium. Stop petals from floating over the numpad.
- **Copy**: Update title and subtitle.

**4. Countdown Section (`#s-countdown`)**
- **Layout**: Change the badges container (`.countdown-badges`) to use a CSS grid (`grid-template-columns: repeat(2, 1fr)` on mobile, `repeat(4, 1fr)` on desktop) to prevent cut-offs.
- **Visuals**: Reduce empty padding. Style the badges to resemble calendar tear-offs or tickets. Insert `calendar-heart.svg`.
- **Copy**: Update title and subtitle.

**5. Scrapbook Opening Section (`#s-scrapbook-open`)**
- **Layout**: Design like a real album cover. Include couple name, a small date, a peeking photo, and a subtle paper texture. 
- **Remove**: Emojis (book, heart, envelope).
- **Copy**: Update title, subtitle, and CTA.

**6. Scrapbook Pages 1 & 2 (`.scrapbook-page-section`)**
- **Layout Differentiation**: Tweak `.layout-s6` and `.layout-s7` to make the two pages visually distinct.
- **Navigation**: Move the "Lanjut" (Next) CTA from a fixed bottom navigation (`.nav-bottom`) to a statically positioned button at the end of the content flow.
- **Decorations**: Limit to one local SVG decoration (tape, paper clip, doodle arrow, stamp) per polaroid, ensuring faces are not covered. Remove particles overlapping photos.
- **Copy**: Update page 1 and page 2 titles and captions. Handle empty captions gracefully without leaving empty gaps.

**7. Timeline Section (`#s-timeline`)**
- **Layout**: Style `.tl-content` to look like memos or diary clippings. Move the CTA to the end of the list instead of fixed positioning.
- **Visuals**: Ensure particles are behind the text cards. Retain the vertical line animation.
- **Copy**: Update header and subtitle.

**8. Letter Section (`#s-love-letter`)**
- **Layout**: Move the CTA to the end of the letter content.
- **Typography**: Adjust `.letter-body` font-weight to 400-500, reduce `line-height`, and preserve user line breaks (`white-space: pre-wrap`).
- **Visuals**: Make the envelope icon simple and tactile. Prevent particles from overlapping the text.
- **Copy**: Update title.

**9. Activity Section (`#s-activity`)**
- **Icons**: Remove emojis from `activityChoices` rendering. Use `coffee.svg`, `ticket.svg`, etc.
- **Layout**: Make `.activity-btn` more compact. Remove the large smile icon. Keep selection logic intact.
- **Copy**: Update title, subtitle, and response format.

**10. Ending Section (`#s-ending`)**
- **Visuals**: Drastically reduce confetti/stars. Ensure no decorations overlap text. Make `.ending-card` compact. Make the main WhatsApp CTA green but with less glow/shadow.
- **Copy**: Update title, message, activity recap, and WA CTA text.

## Verification Plan
1. **Code Audit**: Verify `index.html` is the only modified file, logic remains intact, and Universe is untouched.
2. **Visual Inspection**: Take screenshots of all sections at 390x844 (mobile) and 1440x900 (desktop).
3. **Responsive Checks**: Verify countdown cards are not cut off on mobile, CTAs do not overlap content, and there is no horizontal overflow.
4. **Interactive Checks**: Ensure preview editor works, PIN logic succeeds, lightbox functions, and activities select correctly.
