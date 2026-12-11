# Header menu: "Cost Calculator" button

The client's request (11 Dec 2026): "I need to add this in the menu with a separate styling after contact us and name as Cost Calculator." "This" is the package calculator, https://ledgerplus.ae/cost-calculator/ (page 941).

The change has two parts:

- a menu item **Cost Calculator** in the menu "Invoice Page Header", last, right after Contact Us, with the CSS class `lp-menu-calc`;
- **section 17 of the Customizer CSS** (`menu-button.css`), which turns that item into a blue button.

**Live since 11 Dec 2026.** The menu item is item 996 (page 941, last, after Contact Us, class `lp-menu-calc`), and section 17 is at the end of the Customizer CSS (custom_css post 904), together with the sentence about it in the top note. Both were checked in the live HTML. The steps below record how it was done and how to undo it.

## What it looks like

![Desktop 1440](previews/desktop-1440.png)

- **Desktop (1025px and wider):** a solid blue button at the end of the menu.
  - Blue `#0f5cd8`, white DM Sans 600 text, 10px radius, 40px tall. The text is 15px from 1220px and 14px at 1025-1219px, the same sizes as the other items.
  - 16px of extra space before it (10px at 1025-1219px), so it reads as separate from Contact Us. It has no underline pointer.
  - Hover and keyboard focus: blue-dark `#0b4cb8` with a soft blue shadow. Keyboard focus also gets a 2px navy ring with a 2px gap. On the calculator page itself the button is blue-dark. The text stays white in every state.
  - It is vertically centred on the menu row. The header stays 82px tall: the button is 40px, but 2px negative margins top and bottom keep the 36px menu row, so the other items do not move.
- **Burger menu (1024px and below):** a full-width rounded button under the links, inset 24px like the rows, 44px tall, white 16px/600 text centred, 12px above it and 24px below. Hover, focus and the calculator page: white on blue-dark.
  - On a short window (a laptop at 200% zoom, a phone held sideways) the panel is shorter than its links and scrolls. Pressing Tab to the button scrolls the panel to its end (`scroll-margin-bottom: 24px`), so the whole focus ring and the space under the button show.
- **Only the top-level item is styled**, in both menus. If the item is ever moved under a parent (Products, say), it shows as a normal sub-menu link, the same on desktop and in the burger menu.
- **Reduced motion:** with `prefers-reduced-motion: reduce` the colour and shadow transitions are off.

Screenshots for the client (scale 2) are in `previews/`:

| File | What |
|---|---|
| `desktop-1440.png` | 1440px, default |
| `desktop-1440-hover.png` | 1440px, mouse over the button |
| `desktop-1440-calculator-page.png` | 1440px, on the calculator page (current item) |
| `desktop-1100.png`, `desktop-1025.png` | the compact menu (1025-1219px) |
| `tablet-1024-menu-open.png` | 1024px, burger menu open |
| `phone-390-menu-open.png` | 390px, burger menu open |
| `phone-390-menu-open-calculator-page.png` | 390px, burger menu open on the calculator page |

## The one change to the other menu items (1025-1219px only)

At 1025-1219px Elementor's container CSS already shrinks the items (8px side padding, 14px text). At 1025px that leaves about 126px free in the menu, and only about 109px on Windows, where a 17px scrollbar takes width from the page while the breakpoints still count it. The button needs about 123px plus its space, so without help the menu pushes the cart icon out of the header.

In that range only, section 17 therefore:

- sets the **other** desktop items' side padding from **8px to 6px** (`li:not(.lp-menu-calc) > a.elementor-item`; colour, font and everything else unchanged);
- gives the button **9px** side padding and **10px** space before it (18px and 16px from 1220px).

Result: one row at every width from 1025px, with at least **19.8px** to spare without a scrollbar and **2.8px** with a 17px scrollbar (both at 1025px). From 1220px and in the burger menu, the other items are exactly as before.

These are the settled values. An earlier version of this README gave 29.8px / 12.8px: the width sweep measured right after each resize, before Elementor's 0.3s transition had widened the cart button (42px to 54px at 1025-1219px), so it counted 12px that are not there. With the button's side padding at 10px the real margin with a 17px scrollbar was 0.8px; at 9px it is 2.8px, and a check now requires at least 2px.

## Files

| Path | What |
|---|---|
| `menu-button.css` | Section 17, exactly as it goes at the end of the Customizer CSS. |
| `../../shop/store-css/store.css` | The repo copy of the Customizer CSS: section 17 appended, and one sentence in the top note (section 17 is the only sitewide section). |
| `../../shop/store-css/store-css-selectors.md` | Section F: every selector, its source, and the Elementor rule it outweighs. |
| `preview.js` | Builds the mock header, takes the screenshots, runs the checks. |
| `previews/` | Client screenshots (scale 2). |
| `fixtures/` | The live header markup and CSS, copied from the site on 2026-12-11. The logo is a placeholder of the same size. |
| `test-out/` | Mock pages, extra screenshots (scale 1; the 720x450 keyboard-focus one at scale 2), `results.json`, `style-diffs.txt`. Git-ignored. |

## Going live

1. **Add the menu item** (WP-CLI on the site):

   ```
   wp menu item add-post invoice-page-header 941 --title="Cost Calculator" --classes=lp-menu-calc
   ```

   It becomes the last top-level item, right after Contact Us. Check with `wp menu item list invoice-page-header --fields=db_id,title,position,menu_item_parent`: "Cost Calculator" is last, parent 0.
   In wp-admin the same is Appearance > Menus > Invoice Page Header: add page 941, Navigation Label "Cost Calculator", CSS Classes `lp-menu-calc` (turn on "CSS Classes" under Screen Options), and keep it last.
2. **Add the CSS**: Appearance > Customize > Additional CSS. Paste the whole of `menu-button.css` at the very end, after section 16, and Publish. The Customizer CSS then equals `shop/store-css/store.css`.
   - CSSLint (WordPress's CSSLint 1.0.4 with its rule set) gives section 17 **0 errors and 1 warning**: "Unknown property 'scroll-margin-bottom'" (CSSLint 1.0.4 is from 2016 and does not know the property; every current browser does). A warning does not block Publish: the Customizer only blocks on errors. If the checker shows errors, they come from the earlier sections; see the note at the top of store.css ("Update anyway").
   - Do steps 1 and 2 together. The CSS alone only tightens the other items at 1025-1219px; the item alone shows as a plain link (`test-out/unstyled-item-1440.png`).
3. If the site uses a page cache, purge it (the menu is in the page HTML; the CSS is printed inline).
4. **Check on the live site:**
   - Desktop, wide window: the blue "Cost Calculator" button after Contact Us, everything on one line, header height unchanged. Hover: darker with a shadow. Press Tab until the button: a navy ring.
   - Narrow the window to about 1030px (on Windows, with the scrollbar showing): still one line, and the cart icon still inside the header.
   - Open https://ledgerplus.ae/cost-calculator/: the button is blue-dark with white text.
   - Phone (or a window under 1025px): open the burger menu. The button is the last row, full width, and opens the calculator.
   - Keyboard, short window: zoom the browser to 200% (on a 1440x900 screen the page is then 720px wide and shows the burger menu), open the burger menu and press Tab until the button. The panel scrolls to its end and the navy ring shows all round.

## Undo

1. Delete the item: `wp menu item delete 996` (its `db_id`; check with `wp menu item list invoice-page-header`), or remove it in Appearance > Menus.
2. In Additional CSS, delete from the line `/* 17. Header: Cost Calculator button` to the end, and Publish. In the repo, remove section 17 from `store.css` and the sentence about it in the top note.

Do both: if only the item goes, section 17 still sets the other items to 6px side padding at 1025-1219px.

## Checks

```
node calculator/menu/preview.js
```

It builds the mock from `fixtures/` in the brief's load order (reset, global styles, Elementor frontend, kit, nav menu, cart subset, frontend inline, post-32), then the block last, as `<style id="wp-custom-css">`. The new item is inserted after Contact Us in both menus (`menu-item-1001`; on the calculator page with `current-menu-item`, `elementor-item-active` and `aria-current="page"`). No network: every request that is not `file:` or `data:` is aborted. It prints PASS / FAIL lines, writes `test-out/results.json`, and exits 1 on any FAIL. `MENU_CSS=<file>` tries another stylesheet and writes to `test-out/trial/` only.

Last run (11 Dec 2026): **ALL CHECKS PASSED (39 checks, 111s)**.

- **CSS:** no `:is()`, `:where()`, `:has()`, `@container`; no `!important`; no ids and no `aea11fc` / `elementor-32` / `fc83781`; every selector inside `.elementor-location-header` and keyed on `lp-menu-calc`; Chromium parses all 11 rules (49 declarations). store.css ends with the block verbatim, and its top note names section 17.
- **One row** at every width 1025-1240px (1px steps), 1280, 1366 and 1440, without a scrollbar and with a 17px one: all top-level items share one top, header 82px, the button text on one line and not cut, the cart inside the header. Least free space: 19.8px / 2.8px at 1025px; **headroom** of at least 2px is required at every width.
- **Settled layout:** the width sweeps run with transitions off, and are cross-checked against pages loaded at 1025, 1100, 1219, 1220 and 1440px with transitions on and left to settle: same free space, cart and button position (to 0.05px).
- Button vertically centred on the row (40px tall); the space from "Contact Us" to the button (17-29px) is larger than between any two other items (14-26px).
- **Header height** equal to the baseline (no item, no CSS) at every width 320-1440px, both scrollbar cases.
- **No horizontal overflow** at any width 320-1440px (burger closed) and 320-1024px (burger open), both scrollbar cases.
- **Other items unchanged:** 191,040 computed values of every other header element (colour, font, padding, margin, borders, box size, underline pointer) compared with and without the block, at 10 desktop widths and 5 burger widths, by default, on hover and on keyboard focus. The only differences are the 154 designed paddings (8px to 6px at 1025-1219px, with the 4px narrower box and pointer that follow).
- **Scope:** a copy of the menu in a footer and in a popup, and an `lp-menu-calc` item inside each of the four header sub-menus (the item moved under a parent): 147,300 computed values compared with and without the block at 1440, 1100, 1025 and burger 1024, 390, by default, on hover and on keyboard focus. No differences.
- **States** (default, hover, pressed, focus after a click, keyboard focus, calculator page, calculator page + hover) at desktop 1440, 1100, 1025, 1025 with a scrollbar, and burger 1024x768, 390x844, 320x568 and 720x450 (a 1440x900 window at 200% zoom): white text on `#0f5cd8` / `#0b4cb8`, no border, no underline pointer; contrast at least 5.93:1.
- **Keyboard focus** (reached with Tab): 2px navy ring, 2px offset, not cut by the burger panel, the header or the window; no ring after a mouse click.
- **Short windows:** burger open at 320, 390, 720, 768 and 1024px wide and every 20px from 360 to 880px high, with the header in place and fixed to the top (the live header is sticky): Tab from Contact Us to the button shows the whole ring, and where the panel scrolls (70 of the 270 windows) it scrolls to its end.
- **Burger** at 320, 360, 390, 768 and 1024px (and 768/1024 with a scrollbar): the button inside the window and the panel, inset 24px, text centred on one line, 44px tall.
- **Reduced motion:** no transition (desktop and burger).
- **Whole store.css on a cart page** (`body.woocommerce-cart`): the button computes exactly as with section 17 alone.
- No network requests.

The checks also catch a broken stylesheet. A trial (`MENU_CSS=...`) without the 1025-1219px rule, without the negative margins and with the pointer left on exits 1: one row fails (at 1025px the menu does not wrap, it pushes the cart out of the header), overflow fails with a scrollbar, "other items unchanged" fails (their boxes grow from 36px to 40px), and the underline shows on hover, focus and the calculator page.

The previous version of section 17 (before the review fixes: burger rules matching any `li.lp-menu-calc`, no `scroll-margin-bottom`, 10px button padding at 1025-1219px) also exits 1: headroom (0.81px with a 17px scrollbar), scope (the burger sub-menu item gets 12px 24px 24px padding), keyboard focus at 720x450 (ring cut by the panel and the window) and short windows (ring cut in 40 of the 270 windows, for example 320x420 and 390x420). With the sweeps' transitions left on, the settled-layout check fails (at 1025px the sweep reads 31.8px free, the settled page 19.8px).

### What the mock simulates

- Elementor's JavaScript is not run. When the burger opens, `preview.js` does what Elementor Pro's nav-menu handler does: `elementor-active` and `aria-expanded="true"` on the toggle, `aria-hidden="false"` and focusable links on the panel, the panel stretched to the window width (inline width and a negative left), placed under the toggle, with `--menu-height` set. The panel's own position on the live site may differ by a few pixels; the button's place inside the panel does not depend on it.
- The panel's height: the mock sets `--menu-height` to the window height under the panel, so on a short window the panel scrolls. If Elementor sizes the panel differently on the live site, `scroll-margin-bottom` still applies to whatever scrolls (panel or page).
- The sticky header is emulated by fixing the header container to the top of the window (Elementor's sticky effect does that once the page scrolls).
- The width sweeps, the scope check and the short-window check run with CSS transitions off (test-only style), so every measurement is the settled one; the state checks run with transitions on and wait for them.
- Chromium only, with the DM Sans files from `fixtures/fonts/`. Overlay scrollbars (phones, macOS) and a 17px scrollbar (Windows) are both tested.
