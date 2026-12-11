#!/usr/bin/env node
/*
 * "Cost Calculator" header button: mock, screenshots and checks.
 *
 *   node calculator/menu/preview.js
 *
 * Builds the live ledgerplus.ae header (fixtures/, copied from the site on 2026-12-11) with the new
 * menu item inserted after "Contact Us" in both copies of the menu (desktop #menu-1, burger #menu-2),
 * and menu-button.css printed last, as WordPress prints the Customizer CSS (wp-custom-css).
 *
 * - previews/  client screenshots, deviceScaleFactor 2
 * - test-out/  mock pages, extra screenshots (scale 1, one at 2), results.json (git-ignored)
 *
 * Prints PASS / FAIL lines and exits 1 on any FAIL. No network: every request that is not file: or
 * data: is aborted and reported. Set MENU_CSS=<file> to try another stylesheet (output: test-out/trial/).
 */
'use strict';

const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');

const DIR = __dirname;
const FX = path.join(DIR, 'fixtures');
const BLOCK_PATH = process.env.MENU_CSS ? path.resolve(process.env.MENU_CSS) : path.join(DIR, 'menu-button.css');
// A trial stylesheet (MENU_CSS) writes everything under test-out/trial/, so previews/ only ever shows menu-button.css.
const OUT = process.env.MENU_CSS ? path.join(DIR, 'test-out', 'trial') : path.join(DIR, 'test-out');
const PREVIEWS = process.env.MENU_CSS ? path.join(OUT, 'previews') : path.join(DIR, 'previews');
const MOCKS = path.join(OUT, 'mock');
const STORE_CSS = path.join(DIR, '..', '..', 'shop', 'store-css', 'store.css');

const CSS_ORDER = ['reset', 'global-styles-inline', 'frontend-part1', 'frontend-part2', 'post-4', 'widget-nav-menu.min',
	'widget-woocommerce-menu-cart-subset', 'elementor-frontend-inline', 'post-32'];
const FIXTURE_CSS = CSS_ORDER.map((n) => `/* ${n}.css */\n` + fs.readFileSync(path.join(FX, 'css', n + '.css'), 'utf8')).join('\n');
const FONTS = [400, 500, 600, 700].map((w) => `@font-face{font-family:"DM Sans";font-style:normal;font-weight:${w};` +
	`font-display:block;src:url("${pathToFileURL(path.join(FX, 'fonts', `dm-sans-latin-${w}-normal.woff2`)).href}") format("woff2")}`).join('\n');
const HEADER = fs.readFileSync(path.join(FX, 'header-live.html'), 'utf8');
const BLOCK = fs.readFileSync(BLOCK_PATH, 'utf8');
const STORE = fs.readFileSync(STORE_CSS, 'utf8');

const BODY = {
	home: 'home elementor-default elementor-kit-4',
	calc: 'page-template-default page page-id-941 elementor-default elementor-kit-4 elementor-page elementor-page-941',
	cart: 'page-template-default page woocommerce-cart woocommerce-page elementor-default elementor-kit-4',
};
// Test-only: 'none' = overlay scrollbars (phones, macOS), 'classic' = a 17px scrollbar (Windows), which
// takes 17px off the layout width while the media queries still see the full window width.
const SCROLLBAR = {
	none: 'html{scrollbar-width:none}',
	classic: '::-webkit-scrollbar{width:17px;height:17px;background:#f1f1f1}::-webkit-scrollbar-thumb{background:#c1c1c1;border:4px solid #f1f1f1;border-radius:9px}',
};
// Test-only, for the width sweeps: Elementor animates the items (all .4s) and the cart button (padding) when a
// breakpoint is crossed, so a layout measured right after a resize is the old one. Without transitions every
// measurement is the settled layout (cross-checked against pages left to settle, section 3).
const NO_TRANSITIONS = '*,*::before,*::after{transition:none!important}';

const BLUE = 'rgb(15, 92, 216)';
const BLUE_DARK = 'rgb(11, 76, 184)';
const WHITE = 'rgb(255, 255, 255)';
const ROW_WIDTHS = [...range(1025, 1240), 1280, 1366, 1440];
const SETTLE_WIDTHS = [1025, 1100, 1219, 1220, 1440]; // sweep values cross-checked against pages left to settle
const MIN_SPARE = 2; // px the menu row must have left at every width, so sub-pixel differences cannot push the icons out
const DROPDOWN_VIEWPORTS = [[320, 568], [360, 640], [390, 844], [768, 1024], [1024, 768]];

function range(a, b) { const r = []; for (let i = a; i <= b; i++) r.push(i); return r; }

/* ---------- mock page ---------- */

function menuItem(active, dropdown) {
	const tab = dropdown ? ' tabindex="-1"' : '';
	return active
		? '<li class="lp-menu-calc menu-item menu-item-type-post_type menu-item-object-page current-menu-item page_item page-item-941 current_page_item menu-item-1001">' +
			`<a href="https://ledgerplus.ae/cost-calculator/" aria-current="page" class="elementor-item elementor-item-active"${tab}>Cost Calculator</a></li>`
		: '<li class="lp-menu-calc menu-item menu-item-type-post_type menu-item-object-page menu-item-1001">' +
			`<a href="https://ledgerplus.ae/cost-calculator/" class="elementor-item"${tab}>Cost Calculator</a></li>`;
}

// WordPress adds the item as the last top-level item, right after Contact Us (menu-item-122), in both menus.
function insertItem(html, active) {
	let n = 0;
	const out = html.replace(/<li class="[^"]*\bmenu-item-122"><a [^>]*>Contact Us<\/a><\/li>/g, (m) => {
		n++;
		return m + '\n' + menuItem(active, /tabindex="-1"/.test(m));
	});
	if (n !== 2) throw new Error(`"Contact Us" found ${n} times in the header fixture, expected 2`);
	return out;
}

function buildHtml(o) {
	const header = o.item ? insertItem(HEADER, o.page === 'calc') : HEADER;
	return '<!doctype html><html lang="en-US"><head><meta charset="utf-8">' +
		'<meta name="viewport" content="width=device-width, initial-scale=1"><title>Header mock</title>\n' +
		`<style id="mock-fonts">${FONTS}</style>\n<style id="fixture-css">\n${FIXTURE_CSS}\n</style>\n` +
		(o.block ? `<style id="wp-custom-css">\n${o.block === 'store' ? STORE : BLOCK}\n</style>\n` : '') +
		`<style id="mock-scrollbar">${SCROLLBAR[o.scrollbar]}</style>\n` +
		(o.notr ? `<style id="mock-no-transitions">${NO_TRANSITIONS}</style>\n` : '') + '</head>' +
		`<body class="${BODY[o.page]}">${header}\n<main id="content" style="height:1400px;background:#f5f7fb"></main>\n` +
		// test-only: a click on a link must not leave the mock (the links point at ledgerplus.ae)
		'<script>document.addEventListener("click",function(e){if(e.target.closest("a"))e.preventDefault();},true);</script></body></html>';
}

const written = new Set();
async function load(page, opts) {
	const o = { item: true, block: true, page: 'home', scrollbar: 'none', ...opts };
	const key = [o.item ? 'item' : 'noitem', o.block === 'store' ? 'storecss' : o.block ? 'css' : 'nocss', o.page, o.scrollbar].join('-') + (o.notr ? '-notr' : '');
	const file = path.join(MOCKS, key + '.html');
	if (!written.has(key)) { fs.writeFileSync(file, buildHtml(o)); written.add(key); }
	await page.goto(pathToFileURL(file).href);
	const ok = await page.evaluate(async () => {
		await document.fonts.ready;
		await Promise.all([400, 500, 600, 700].map((w) => document.fonts.load(`${w} 15px "DM Sans"`)));
		return [400, 500, 600, 700].every((w) => document.fonts.check(`${w} 15px "DM Sans"`));
	});
	if (!ok) throw new Error('DM Sans did not load in the mock');
	await page.mouse.move(2, 600);
}

// What Elementor Pro's nav-menu handler does when the burger opens (and again on resize): the toggle
// gets .elementor-active and aria-expanded, the panel aria-hidden="false" and focusable links, and the
// panel is stretched to the window width (inline width + negative left) and placed under the toggle.
function elementorBurger(open) {
	const widget = document.querySelector('.elementor-location-header .elementor-widget-nav-menu');
	const toggle = widget.querySelector('.elementor-menu-toggle');
	const panel = widget.querySelector('nav.elementor-nav-menu--dropdown');
	toggle.classList.toggle('elementor-active', open);
	toggle.setAttribute('aria-expanded', String(open));
	panel.setAttribute('aria-hidden', String(!open));
	panel.querySelectorAll('a').forEach((a) => a.setAttribute('tabindex', open ? '0' : '-1'));
	panel.style.width = document.documentElement.clientWidth + 'px';
	panel.style.left = '0px';
	panel.style.left = -panel.getBoundingClientRect().left + 'px';
	panel.style.top = toggle.offsetHeight + 'px';
	panel.style.setProperty('--menu-height', Math.max(0, innerHeight - panel.getBoundingClientRect().top) + 'px');
}

async function openBurger(page) {
	await page.evaluate(elementorBurger, true);
	await page.waitForTimeout(450); // Elementor's .3s open transition
}

/* ---------- page-side measurements ---------- */

const SEL = {
	main: '.elementor-location-header .elementor-nav-menu--main li.lp-menu-calc > a',
	drop: '.elementor-location-header nav.elementor-nav-menu--dropdown li.lp-menu-calc > a',
};

function measureRow() {
	const q = (s, r = document) => r.querySelector(s);
	const R = (e) => { const r = e.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom, w: r.width, h: r.height }; };
	const con = q('.elementor-location-header > .e-con');
	const mainNav = q('.elementor-nav-menu--main', con);
	const ul = q(':scope > .elementor-nav-menu', mainNav);
	const lis = [...ul.children];
	const res = {
		cw: document.documentElement.clientWidth, iw: innerWidth, headerH: R(con).h,
		mainShown: getComputedStyle(mainNav).display !== 'none',
		tops: lis.map((li) => R(li).t), inner: R(q('.e-con-inner', con)), mainNav: R(mainNav), firstLi: lis.length ? R(lis[0]) : null,
		icon: R(q('.elementor-widget-icon', con)), cart: R(q('.elementor-widget-woocommerce-menu-cart', con)),
	};
	const btnLi = q(':scope > li.lp-menu-calc', ul);
	if (btnLi && res.mainShown) {
		const a = btnLi.firstElementChild;
		const rg = document.createRange(); rg.selectNodeContents(a);
		res.lines = new Set([...rg.getClientRects()].filter((r) => r.width > 0).map((r) => Math.round(r.top))).size;
		res.btnText = R(rg);
		res.btn = R(a);
		res.btnClip = a.scrollWidth - a.clientWidth;
		const text = (li) => { const r = document.createRange(); r.selectNodeContents(q(':scope > a', li)); return R(r); };
		const c = q(':scope > li.menu-item-122', ul);
		res.contact = R(c.firstElementChild); res.contactText = text(c);
		res.itemGap = text(q(':scope > li.menu-item-958', ul)).l - text(q(':scope > li.menu-item-288', ul)).r; // Pricing -> Shop
	}
	return res;
}

// Every visible element of the header (and the open burger panel) must sit inside the window.
function measureOverflow() {
	const cw = document.documentElement.clientWidth;
	const bad = [];
	for (const e of document.querySelectorAll('.elementor-location-header, .elementor-location-header *')) {
		if (e.closest('.elementor-menu-cart__container')) continue; // the closed side cart (fixed, off screen by design)
		const r = e.getBoundingClientRect();
		if (r.width < 0.5 || r.height < 0.5) continue;
		if (!e.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
		if (r.left < -0.5 || r.right > cw + 0.5) bad.push(`${e.tagName.toLowerCase()}.${[...e.classList].slice(0, 2).join('.')} ${r.left.toFixed(1)}..${r.right.toFixed(1)}`);
	}
	return { cw, sw: document.documentElement.scrollWidth, headerH: document.querySelector('.elementor-location-header > .e-con').getBoundingClientRect().height, bad };
}

function stateOf(sel) {
	const a = document.querySelector(sel);
	const cs = getComputedStyle(a);
	const pe = (p) => { const s = getComputedStyle(a, p); return { content: s.content, display: s.display, width: s.width, height: s.height, opacity: s.opacity }; };
	const r = a.getBoundingClientRect();
	return {
		color: cs.color, bg: cs.backgroundColor, shadow: cs.boxShadow, fontSize: cs.fontSize, fontWeight: cs.fontWeight,
		border: [cs.borderTopWidth, cs.borderRightWidth, cs.borderBottomWidth, cs.borderLeftWidth].join(' '),
		outlineStyle: cs.outlineStyle, outlineWidth: parseFloat(cs.outlineWidth), outlineColor: cs.outlineColor, outlineOffset: parseFloat(cs.outlineOffset),
		transition: cs.transitionDuration, before: pe('::before'), after: pe('::after'),
		hover: a.matches(':hover'), focus: a.matches(':focus'), focusVisible: a.matches(':focus-visible'), activeClass: a.classList.contains('elementor-item-active'),
		rect: { l: r.left, r: r.right, t: r.top, b: r.bottom, w: r.width, h: r.height },
	};
}

// The focus ring (outline + offset) must not be cut by any ancestor that clips, nor by the window.
function ringClip(sel) {
	const a = document.querySelector(sel);
	const cs = getComputedStyle(a);
	const d = parseFloat(cs.outlineWidth) + parseFloat(cs.outlineOffset);
	const r = a.getBoundingClientRect();
	const ring = { l: r.left - d, r: r.right + d, t: r.top - d, b: r.bottom + d };
	const cut = [];
	if (ring.l < 0 || ring.t < 0 || ring.r > document.documentElement.clientWidth || ring.b > document.documentElement.clientHeight) cut.push('window');
	for (let e = a.parentElement; e && e !== document.documentElement; e = e.parentElement) {
		const s = getComputedStyle(e);
		const clipX = s.overflowX !== 'visible', clipY = s.overflowY !== 'visible';
		if (!clipX && !clipY) continue;
		const b = e.getBoundingClientRect();
		const L = b.left + e.clientLeft, T = b.top + e.clientTop, Rr = L + e.clientWidth, B = T + e.clientHeight;
		if ((clipX && (ring.l < L - 0.01 || ring.r > Rr + 0.01)) || (clipY && (ring.t < T - 0.01 || ring.b > B + 0.01))) {
			cut.push(`${e.tagName.toLowerCase()}.${[...e.classList].slice(0, 2).join('.')}`);
		}
	}
	return { ring, cut };
}

// Computed styles of every header element outside the new item (pass a list of property names).
function snapshot(props) {
	const hdr = document.querySelector('.elementor-location-header');
	const els = [hdr, ...hdr.querySelectorAll('*')].filter((e) => !e.closest('li.lp-menu-calc'));
	const leaf = (e) => e.matches('a, img, svg, .elementor-menu-toggle, .elementor-button-icon-qty');
	return els.map((e, i) => {
		const cs = getComputedStyle(e);
		const o = {
			key: `${i} ${e.tagName.toLowerCase()}${e.id ? '#' + e.id : ''}.${[...e.classList].slice(0, 3).join('.')}` + (e.matches('a') ? ` "${e.textContent.trim()}"` : ''),
			tight: e.matches('.elementor-nav-menu--main > .elementor-nav-menu > li > a.elementor-item'),
			s: {},
		};
		for (const p of props) o.s[p] = cs.getPropertyValue(p);
		if (leaf(e)) { const r = e.getBoundingClientRect(); o.s['(box width)'] = r.width.toFixed(2); o.s['(box height)'] = r.height.toFixed(2); }
		if (e.matches('a.elementor-item, a.elementor-sub-item')) {
			for (const pe of ['::before', '::after']) {
				const ps = getComputedStyle(e, pe);
				for (const p of ['content', 'display', 'width', 'height', 'opacity', 'background-color', 'bottom', 'left']) o.s[pe + ' ' + p] = ps.getPropertyValue(p);
			}
		}
		return o;
	});
}

// Probes for the scope check: the same nav widget printed in a footer and in a popup (same WordPress menu, so
// with the lp-menu-calc item), and an lp-menu-calc item inside every header sub-menu (the item moved under a
// parent; WordPress then prints its link as a.elementor-sub-item). Sub-menus are shown, as SmartMenus does.
function addProbes() {
	const widget = document.querySelector('.elementor-location-header .elementor-widget-nav-menu');
	for (const [where, n] of [['footer', 77], ['popup', 88]]) {
		const wrap = document.createElement('div');
		wrap.className = `elementor elementor-${n} elementor-location-${where}`;
		const copy = widget.cloneNode(true);
		copy.querySelectorAll('[id]').forEach((e) => { e.id += '-' + n; });
		wrap.appendChild(copy);
		document.body.appendChild(wrap);
	}
	let subs = 0;
	document.querySelectorAll('.elementor-location-header ul.sub-menu').forEach((ul) => {
		const li = document.createElement('li');
		li.className = 'lp-menu-calc menu-item menu-item-type-post_type menu-item-object-page menu-item-1001';
		li.dataset.probe = ul.closest('.elementor-nav-menu--main') ? 'main' : 'burger';
		li.innerHTML = '<a href="https://ledgerplus.ae/cost-calculator/" class="elementor-sub-item">Cost Calculator</a>';
		ul.appendChild(li);
		ul.style.display = 'block';
		subs++;
	});
	return {
		copies: document.querySelectorAll('.elementor-location-footer, .elementor-location-popup').length,
		items: document.querySelectorAll('.elementor-location-footer li.lp-menu-calc, .elementor-location-popup li.lp-menu-calc').length, // 2 per copy
		subs,
	};
}

function probeSnapshot([sel, props]) {
	return [...document.querySelectorAll(sel)].map((e, i) => {
		const pr = e.closest('[data-probe]');
		const where = pr ? `${pr.dataset.probe} sub-menu` : e.closest('.elementor-location-footer') ? 'footer' : 'popup';
		const cs = getComputedStyle(e);
		const o = { key: `${i} ${where} ${e.tagName.toLowerCase()}.${[...e.classList].slice(0, 2).join('.')}` + (e.matches('a') ? ` "${e.textContent.trim()}"` : ''), s: {} };
		for (const p of props) o.s[p] = cs.getPropertyValue(p);
		const r = e.getBoundingClientRect();
		o.s['(box width)'] = r.width.toFixed(2); o.s['(box height)'] = r.height.toFixed(2);
		if (e.matches('a')) {
			for (const pe of ['::before', '::after']) {
				const ps = getComputedStyle(e, pe);
				for (const p of ['content', 'display', 'width', 'height', 'opacity']) o.s[pe + ' ' + p] = ps.getPropertyValue(p);
			}
		}
		return o;
	});
}

const STYLE_PROPS = ['color', 'background-color', 'background-image', 'font-family', 'font-size', 'font-weight', 'font-style',
	'line-height', 'letter-spacing', 'text-transform', 'text-decoration-line', 'text-align', 'white-space',
	'padding-top', 'padding-right', 'padding-bottom', 'padding-left', 'margin-top', 'margin-right', 'margin-bottom', 'margin-left',
	'border-top-width', 'border-right-width', 'border-bottom-width', 'border-left-width', 'border-left-style', 'border-left-color',
	'border-top-left-radius', 'box-shadow', 'outline-style', 'outline-width', 'outline-color', 'outline-offset', 'opacity', 'display',
	'position', 'transform', 'visibility', 'justify-content', 'align-items', 'flex-grow', 'flex-wrap', 'z-index', 'transition-duration',
	'transition-property', 'fill', 'overflow-x', 'overflow-y', 'cursor'];

/* ---------- helpers on the Node side ---------- */

const results = [];
function check(name, ok, detail) {
	results.push({ name, ok: !!ok, detail: detail || '' });
	console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ' | ' + detail : ''}`);
}

function rgb(s) {
	const m = String(s).match(/rgba?\(([^)]+)\)/);
	if (!m) return null;
	const p = m[1].split(/[\s,/]+/).filter(Boolean).map(Number);
	return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
}
function over(c, base) { return { r: c.r * c.a + base.r * (1 - c.a), g: c.g * c.a + base.g * (1 - c.a), b: c.b * c.a + base.b * (1 - c.a), a: 1 }; }
function lum(c) { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); }
function contrast(fg, bg) {
	const b = over(rgb(bg), { r: 255, g: 255, b: 255, a: 1 });
	const f = over(rgb(fg), b);
	const [x, y] = [lum(f), lum(b)].sort((p, q) => q - p);
	return (x + 0.05) / (y + 0.05);
}
const pointerShown = (p) => !(p.content === 'none' || p.content === 'normal' || p.display === 'none' || parseFloat(p.width) === 0 || parseFloat(p.height) === 0 || Number(p.opacity) === 0);
const settle = (page) => page.waitForTimeout(320); // the button's .2s colour/shadow transition

async function tabTo(page, sel) {
	await page.evaluate(() => { if (document.activeElement) document.activeElement.blur(); window.scrollTo(0, 0); });
	for (let i = 1; i <= 40; i++) {
		await page.keyboard.press('Tab');
		if (await page.evaluate((s) => document.activeElement === document.querySelector(s), sel)) return i;
	}
	return 0;
}

// default, hover, keyboard focus, pressed (mouse down), focus after a click (mouse gone), active page.
async function collectStates(page, where, loadOpts, prep) {
	const sel = SEL[where];
	const out = {};
	await load(page, loadOpts); if (prep) await prep(page);
	out.default = await page.evaluate(stateOf, sel);
	await page.hover(sel); await settle(page);
	out.hover = await page.evaluate(stateOf, sel);
	await page.mouse.down(); await settle(page);
	out.pressed = await page.evaluate(stateOf, sel);
	await page.mouse.up(); // the click itself is cancelled in the mock
	await page.mouse.move(2, (page.viewportSize().height) - 2); await settle(page);
	out['focus after click'] = await page.evaluate(stateOf, sel);
	await load(page, loadOpts); if (prep) await prep(page);
	out.tabs = await tabTo(page, sel); await settle(page);
	out['keyboard focus'] = await page.evaluate(stateOf, sel);
	out.ring = await page.evaluate(ringClip, sel);
	await load(page, { ...loadOpts, page: 'calc' }); if (prep) await prep(page);
	out.active = await page.evaluate(stateOf, sel);
	await page.hover(sel); await settle(page);
	out['active + hover'] = await page.evaluate(stateOf, sel);
	return out;
}

/* ---------- main ---------- */

(async () => {
	fs.mkdirSync(PREVIEWS, { recursive: true });
	fs.mkdirSync(MOCKS, { recursive: true });
	const started = Date.now();
	const blocked = [];
	// Scrollbars are hidden by Playwright by default; keep them so the 17px case is real.
	const browser = await chromium.launch({ ignoreDefaultArgs: ['--hide-scrollbars'] });
	const newPage = async (opts = {}) => {
		const ctx = await browser.newContext({ viewport: { width: 1440, height: 300 }, deviceScaleFactor: 1, ...opts });
		await ctx.route('**/*', (route) => {
			const u = route.request().url();
			if (u.startsWith('file:') || u.startsWith('data:')) return route.continue();
			blocked.push(u); return route.abort();
		});
		return ctx.newPage();
	};

	try {
		/* 1. The stylesheet itself */
		const code = BLOCK.replace(/\/\*[\s\S]*?\*\//g, '');
		check('CSS: no :is(), :where(), :has() or @container (CSSLint 1.0.4 flags them)', !/:is\(|:where\(|:has\(|@container/.test(code));
		const importants = (code.match(/!important/g) || []).length;
		check('CSS: no !important', importants === 0, `${importants} found`);
		check('CSS: no id selectors, no aea11fc / elementor-32 / fc83781', !/#[a-z_-][\w-]*\s*[,{.:>\s[]/i.test(code.replace(/#[0-9a-f]{3,8}\b/gi, '')) && !/aea11fc|elementor-32\b|fc83781/.test(code));
		check('CSS: every selector is keyed on .lp-menu-calc inside .elementor-location-header',
			(code.match(/[^{}]+\{/g) || []).filter((s) => !/^\s*@/.test(s)).every((s) => s.replace(/\{$/, '').split(',').every((x) => /\.elementor-location-header\b/.test(x) && /lp-menu-calc/.test(x))));
		check('CSS: braces balanced', (code.match(/\{/g) || []).length === (code.match(/\}/g) || []).length);
		const store = fs.readFileSync(STORE_CSS, 'utf8');
		check('store.css ends with menu-button.css verbatim (section 17)', store.trimEnd().endsWith(BLOCK.trim()) && store.includes('/* 17. Header: Cost Calculator button'));
		check('store.css top note names section 17 as the sitewide exception', /section 17[^*]*sitewide|sitewide[^*]*section 17/i.test(store.slice(0, store.indexOf('*/'))));

		const pg = await newPage();
		await load(pg, {});
		const parsed = await pg.evaluate(() => {
			const sheet = document.getElementById('wp-custom-css').sheet;
			let rules = 0, decls = 0; const media = [];
			const walk = (list) => { for (const r of list) { if (r.cssRules && !r.selectorText) { media.push(r.conditionText); walk(r.cssRules); } else if (r.selectorText) { rules++; decls += r.style.length; } } };
			walk(sheet.cssRules);
			return { rules, decls, media };
		});
		const srcRules = (code.match(/\{/g) || []).length - (code.match(/@media/g) || []).length;
		check('CSS: Chromium parses every rule of the block', parsed.rules === srcRules, `${parsed.rules} style rules, ${parsed.decls} longhand declarations, media: ${parsed.media.join(' / ')}`);

		/* 2. Markup of the mock */
		const markup = await pg.evaluate(() => ['#menu-1-aea11fc', '#menu-2-aea11fc'].map((id) => {
			const ul = document.querySelector(id);
			const li = ul.querySelector(':scope > li.lp-menu-calc');
			return { n: ul.querySelectorAll('li.lp-menu-calc').length, last: ul.lastElementChild === li, afterContact: li && li.previousElementSibling.classList.contains('menu-item-122'), text: li && li.textContent.trim() };
		}));
		check('mock: one "Cost Calculator" item in each menu, last, right after Contact Us',
			markup.every((m) => m.n === 1 && m.last && m.afterContact && m.text === 'Cost Calculator'), JSON.stringify(markup));

		/* 3. One row, header height, overflow: every width 320-1440, with and without a 17px scrollbar */
		const sweep = { none: {}, classic: {} };
		for (const sb of ['none', 'classic']) {
			const base = await newPage(); const fin = await newPage();
			await load(base, { item: false, block: false, scrollbar: sb, notr: true });
			await load(fin, { scrollbar: sb, notr: true });
			const f = { row: [], height: [], overflow: [], minSpare: Infinity, minSpareAt: 0, minGap: Infinity, maxGap: 0, gapBad: [], itemGaps: new Set(), btnH: new Set(), centre: [], at: {} };
			for (let w = 320; w <= 1440; w++) {
				await Promise.all([base.setViewportSize({ width: w, height: 300 }), fin.setViewportSize({ width: w, height: 300 })]);
				const [b, m, o] = await Promise.all([base.evaluate(measureRow), fin.evaluate(measureRow), fin.evaluate(measureOverflow)]);
				if (Math.abs(b.headerH - m.headerH) > 0.01) f.height.push(`${w}: ${b.headerH} -> ${m.headerH}`);
				if (o.bad.length || o.sw > o.cw) f.overflow.push(`${w}: ${o.bad.slice(0, 3).join(', ')} sw=${o.sw} cw=${o.cw}`);
				if (!ROW_WIDTHS.includes(w)) continue;
				const errs = [];
				if (!m.mainShown) errs.push('main menu hidden');
				else {
					const t0 = m.tops[0];
					if (m.tops.some((t) => Math.abs(t - t0) > 0.5)) errs.push(`li tops ${[...new Set(m.tops.map((t) => t.toFixed(1)))].join('/')}`);
					if (m.lines !== 1) errs.push(`text on ${m.lines} lines`);
					if (m.btnClip > 0) errs.push(`text clipped ${m.btnClip}px`);
					if (m.btn.l < 0 || m.btn.r > m.cw || m.btn.r > m.icon.l) errs.push(`button ${m.btn.l.toFixed(1)}..${m.btn.r.toFixed(1)} (icon at ${m.icon.l.toFixed(1)})`);
					if (m.cart.r > m.inner.r + 0.5) errs.push(`cart pushed out (${m.cart.r.toFixed(1)} > ${m.inner.r.toFixed(1)})`);
					if (Math.abs(m.headerH - 82) > 0.01) errs.push(`header ${m.headerH}`);
					const spare = m.firstLi.l - m.mainNav.l;
					if (spare < f.minSpare) { f.minSpare = spare; f.minSpareAt = w; }
					if (SETTLE_WIDTHS.includes(w)) f.at[w] = { spare, cart: m.cart.r, btn: m.btn.l };
					const gap = m.btn.l - m.contactText.r;
					f.minGap = Math.min(f.minGap, gap); f.maxGap = Math.max(f.maxGap, gap);
					f.itemGaps.add(m.itemGap.toFixed(0));
					if (gap < m.itemGap + 2) f.gapBad.push(`${w}: ${gap.toFixed(1)} vs ${m.itemGap.toFixed(1)}`);
					f.btnH.add(m.btn.h.toFixed(2));
					const dc = Math.abs((m.btn.t + m.btn.b) / 2 - (m.contact.t + m.contact.b) / 2);
					if (dc > 0.5) f.centre.push(`${w}: ${dc.toFixed(2)}px`);
				}
				if (errs.length) f.row.push(`${w}: ${errs.join('; ')}`);
			}
			sweep[sb] = f;
			const label = sb === 'none' ? 'no scrollbar' : '17px scrollbar';
			check(`one row at 1025-1240 (every px), 1280, 1366, 1440, ${label}: all top-level items share one top, header 82px, text on one line and fully visible`,
				f.row.length === 0, f.row.length ? f.row.slice(0, 6).join(' || ') : `${ROW_WIDTHS.length} widths; least free space ${f.minSpare.toFixed(1)}px at ${f.minSpareAt}px`);
			check(`button vertically centred on the menu row, ${label}`, f.centre.length === 0, f.centre.slice(0, 4).join(', ') || `button height ${[...f.btnH].join('/')}px`);
			check(`extra space before the button: "Contact Us" text to button edge > the gap between two other items, ${label}`, f.gapBad.length === 0,
				f.gapBad.slice(0, 4).join(', ') || `${f.minGap.toFixed(1)}-${f.maxGap.toFixed(1)}px (between other items: ${[...f.itemGaps].join('/')}px)`);
			check(`header height equals the baseline (no item, no CSS) at every width 320-1440, ${label}`, f.height.length === 0, f.height.slice(0, 6).join(', '));
			check(`no horizontal overflow at any width 320-1440, burger closed, ${label}`, f.overflow.length === 0, f.overflow.slice(0, 4).join(' || '));
			check(`headroom: at least ${MIN_SPARE}px left in the menu row at every width 1025-1440, ${label}`, f.minSpare >= MIN_SPARE,
				`least ${f.minSpare.toFixed(2)}px at ${f.minSpareAt}px`);

			// The sweep resizes 1px at a time and measures at once (transitions off). Cross-check it against a page
			// loaded at the width with transitions on and left to settle: same free space, cart and button position.
			{
				const unsettled = [];
				const s = await newPage();
				for (const w of SETTLE_WIDTHS) {
					await s.setViewportSize({ width: w, height: 300 });
					await load(s, { scrollbar: sb });
					await s.waitForTimeout(600);
					const m = await s.evaluate(measureRow);
					const v = { spare: m.firstLi.l - m.mainNav.l, cart: m.cart.r, btn: m.btn.l };
					const sw = f.at[w];
					if (!sw || ['spare', 'cart', 'btn'].some((k) => Math.abs(sw[k] - v[k]) > 0.05)) {
						unsettled.push(`${w}: sweep ${sw ? sw.spare.toFixed(2) : '?'} vs settled ${v.spare.toFixed(2)}px free`);
					}
				}
				await s.context().close();
				check(`the width sweep measures the settled layout (free space, cart and button position equal a page left to settle at ${SETTLE_WIDTHS.join(', ')}), ${label}`,
					unsettled.length === 0, unsettled.join(', ') || `free space ${SETTLE_WIDTHS.map((w) => f.at[w].spare.toFixed(2)).join(' / ')}px`);
			}

			// burger open, every width 320-1024 (Elementor re-stretches the panel on resize)
			await load(fin, { scrollbar: sb, notr: true });
			await fin.setViewportSize({ width: 1024, height: 768 });
			await openBurger(fin);
			const openBad = [];
			for (let w = 320; w <= 1024; w++) {
				await fin.setViewportSize({ width: w, height: 768 });
				await fin.evaluate(elementorBurger, true);
				const o = await fin.evaluate(measureOverflow);
				if (o.bad.length || o.sw > o.cw) openBad.push(`${w}: ${o.bad.slice(0, 3).join(', ')}`);
			}
			check(`no horizontal overflow at any width 320-1024, burger open, ${label}`, openBad.length === 0, openBad.slice(0, 4).join(' || '));
			await base.context().close(); await fin.context().close();
		}

		/* 4. Every other header element: computed styles identical with and without the block */
		{
			const A = await newPage(); const B = await newPage();
			const diffs = []; let compared = 0, tightened = 0;
			const compare = (label, sa, sb, inRange) => {
				if (sa.length !== sb.length) { diffs.push(`${label}: element count ${sa.length} vs ${sb.length}`); return; }
				sa.forEach((ea, i) => {
					const eb = sb[i];
					for (const p of Object.keys(ea.s)) {
						// the menu's auto left margin is a position offset: it shrinks by the button's width by design
						if (p === 'margin-left' && /^\d+ ul#menu-1-aea11fc/.test(ea.key)) continue;
						compared++;
						let want = ea.s[p];
						if (inRange && ea.tight) {
							// the one designed change: 8px -> 6px side padding, so the box is 4px narrower and the
							// pointer (left: 50% / width: 100% of the box) follows it
							if (p === 'padding-left' || p === 'padding-right') { want = '6px'; if (ea.s[p] === '8px') tightened++; }
							const n = parseFloat(ea.s[p]), px = /px$/.test(ea.s[p]);
							if (p === '(box width)') want = (n - 4).toFixed(2);
							if (/::(before|after) left$/.test(p) && px && n !== 0) want = n - 2;
							if (/::(before|after) width$/.test(p) && px && n !== 0) want = n - 4;
						}
						const same = typeof want === 'number' ? Math.abs(parseFloat(eb.s[p]) - want) < 0.01 : eb.s[p] === want;
						if (!same) diffs.push(`${label} ${ea.key} ${p}: ${ea.s[p]} -> ${eb.s[p]}${want !== ea.s[p] ? ` (expected ${want})` : ''}`);
					}
				});
			};
			for (const w of [1440, 1366, 1280, 1240, 1220, 1219, 1180, 1100, 1060, 1025]) {
				for (const [p, o] of [[A, { block: false }], [B, {}]]) { await p.setViewportSize({ width: w, height: 300 }); await load(p, o); }
				const [sa, sb] = await Promise.all([A.evaluate(snapshot, STYLE_PROPS), B.evaluate(snapshot, STYLE_PROPS)]);
				compare(`${w}`, sa, sb, w <= 1219);
				// hover and keyboard focus on another item
				for (const p of [A, B]) { await p.hover('#menu-1-aea11fc > li.menu-item-288 > a'); await p.waitForTimeout(450); }
				const [ha, hb] = await Promise.all([A.evaluate(snapshot, STYLE_PROPS), B.evaluate(snapshot, STYLE_PROPS)]);
				compare(`${w} hover Pricing`, ha, hb, w <= 1219);
				if (w === 1440 || w === 1100) {
					for (const p of [A, B]) { await p.mouse.move(2, 290); await tabTo(p, '#menu-1-aea11fc > li.menu-item-122 > a'); await p.waitForTimeout(450); }
					const [fa, fb] = await Promise.all([A.evaluate(snapshot, STYLE_PROPS), B.evaluate(snapshot, STYLE_PROPS)]);
					compare(`${w} keyboard focus Contact Us`, fa, fb, w <= 1219);
				}
			}
			for (const [w, h] of DROPDOWN_VIEWPORTS) {
				for (const [p, o] of [[A, { block: false }], [B, {}]]) { await p.setViewportSize({ width: w, height: h }); await load(p, o); await openBurger(p); }
				const [sa, sb] = await Promise.all([A.evaluate(snapshot, STYLE_PROPS), B.evaluate(snapshot, STYLE_PROPS)]);
				compare(`${w} burger open`, sa, sb, false);
				for (const p of [A, B]) { await p.hover('#menu-2-aea11fc > li.menu-item-288 > a'); await p.waitForTimeout(450); }
				const [ha, hb] = await Promise.all([A.evaluate(snapshot, STYLE_PROPS), B.evaluate(snapshot, STYLE_PROPS)]);
				compare(`${w} burger open, hover Pricing`, ha, hb, false);
			}
			fs.writeFileSync(path.join(OUT, 'style-diffs.txt'), diffs.join('\n') + '\n');
			check('every other header element keeps its computed style (colour, font, padding, margin, borders, size, pointer), with the block vs without; '
				+ 'only change: desktop items 8px -> 6px side padding at 1025-1219', diffs.length === 0,
				diffs.length ? diffs.slice(0, 8).join(' || ') + (diffs.length > 8 ? ` (+${diffs.length - 8} more)` : '') : `${compared} values compared at 10 desktop widths and 5 burger widths, default + hover + focus; ${tightened} paddings tightened as designed`);
			await A.context().close(); await B.context().close();
		}

		/* 4b. Scope: nothing outside the top-level item of the header menus changes (footer and popup copies of the
		   menu, the item inside a sub-menu), with the block vs without, by default, on hover and on keyboard focus */
		{
			const p = await newPage();
			const cdp = await p.context().newCDPSession(p);
			await cdp.send('DOM.enable'); await cdp.send('CSS.enable');
			const PROBES = '.elementor-location-footer *, .elementor-location-popup *, li[data-probe], li[data-probe] *';
			const diffs = []; let compared = 0, elements = 0, count = null;
			for (const [w, h, burger] of [[1440, 500], [1100, 500], [1025, 500], [1024, 768, true], [390, 844, true]]) {
				await p.setViewportSize({ width: w, height: h });
				await load(p, { notr: true });
				if (burger) await openBurger(p);
				count = await p.evaluate(addProbes);
				// the copied panels start Elementor's .3s open animation (hide-scroll: overflow hidden); end it now
				await p.evaluate(() => document.getAnimations().forEach((a) => a.finish()));
				const { root } = await cdp.send('DOM.getDocument', { depth: -1 });
				const { nodeIds } = await cdp.send('DOM.querySelectorAll', { nodeId: root.nodeId, selector: '.elementor-location-footer a, .elementor-location-popup a, li[data-probe] > a' });
				for (const forced of [[], ['hover'], ['focus', 'focus-visible']]) {
					for (const id of nodeIds) await cdp.send('CSS.forcePseudoState', { nodeId: id, forcedPseudoClasses: forced });
					const on = await p.evaluate(probeSnapshot, [PROBES, STYLE_PROPS]);
					await p.evaluate(() => { document.getElementById('wp-custom-css').disabled = true; });
					const off = await p.evaluate(probeSnapshot, [PROBES, STYLE_PROPS]);
					await p.evaluate(() => { document.getElementById('wp-custom-css').disabled = false; });
					const label = `${w}${burger ? ' burger open' : ''} ${forced.join('+') || 'default'}`;
					elements += on.length;
					if (on.length !== off.length) { diffs.push(`${label}: element count ${off.length} vs ${on.length}`); continue; }
					on.forEach((e, i) => {
						for (const k of Object.keys(e.s)) {
							compared++;
							if (e.s[k] !== off[i].s[k]) diffs.push(`${label} ${e.key} ${k}: ${off[i].s[k]} -> ${e.s[k]}`);
						}
					});
				}
			}
			await p.context().close();
			check('scope: the menu printed in a footer or a popup, and the item inside a sub-menu (desktop and burger), look the same with and without the block (default, hover, keyboard focus)',
				diffs.length === 0 && count.copies === 2 && count.items === 4 && count.subs === 4,
				diffs.length ? diffs.slice(0, 6).join(' || ') + (diffs.length > 6 ? ` (+${diffs.length - 6} more)` : '')
					: `${count.copies} menu copies (${count.items} items), ${count.subs} sub-menu items; ${elements} elements, ${compared} values compared at 1440, 1100, 1025 and burger 1024, 390`);
		}

		/* 5. Button states: white on blue, no underline, contrast, focus ring */
		const stateSets = [];
		{
			const p = await newPage();
			for (const w of [1440, 1100, 1025]) {
				await p.setViewportSize({ width: w, height: 300 });
				stateSets.push({ label: `desktop ${w}`, s: await collectStates(p, 'main', {}) });
			}
			await p.setViewportSize({ width: 1025, height: 300 });
			stateSets.push({ label: 'desktop 1025 17px scrollbar', s: await collectStates(p, 'main', { scrollbar: 'classic' }) });
			// 720x450 = a 1440x900 window at 200% zoom: the panel is shorter than its content and scrolls
			for (const [w, h] of [[1024, 768], [390, 844], [320, 568], [720, 450]]) {
				await p.setViewportSize({ width: w, height: h });
				stateSets.push({ label: `burger ${w}x${h}`, s: await collectStates(p, 'drop', {}, openBurger) });
			}
			await p.context().close();
		}
		const STATES = ['default', 'hover', 'pressed', 'focus after click', 'keyboard focus', 'active', 'active + hover'];
		{
			const bad = [], ptr = [], cons = [];
			for (const { label, s } of stateSets) {
				for (const st of STATES) {
					const v = s[st];
					if (v.color !== WHITE) bad.push(`${label} ${st}: text ${v.color}`);
					if (![BLUE, BLUE_DARK].includes(v.bg)) bad.push(`${label} ${st}: background ${v.bg}`);
					if (v.border !== '0px 0px 0px 0px') bad.push(`${label} ${st}: border ${v.border}`);
					if (pointerShown(v.after) || pointerShown(v.before)) ptr.push(`${label} ${st}`);
					cons.push({ k: `${label} ${st}`, c: contrast(v.color, v.bg) });
				}
				if (!s.hover.hover || !s['keyboard focus'].focusVisible || s['focus after click'].focusVisible || !s['focus after click'].focus || !s.active.activeClass) {
					bad.push(`${label}: state set-up failed`);
				}
			}
			const minC = cons.reduce((m, x) => (x.c < m.c ? x : m));
			check('button text white and background blue (#0f5cd8 / #0b4cb8), no border, in default, hover, pressed, focus, keyboard focus, active page, active + hover; desktop and burger',
				bad.length === 0, bad.slice(0, 6).join(' || ') || `${stateSets.length} layouts x ${STATES.length} states`);
			check('underline pointer of the button not shown in any state', ptr.length === 0, ptr.slice(0, 6).join(', '));
			check('WCAG contrast of the button text >= 4.5:1 in every state', minC.c >= 4.5, `lowest ${minC.c.toFixed(2)}:1 (${minC.k})`);
			const d = stateSets[0].s;
			check('hover and keyboard focus: blue-dark with a soft blue shadow; default without shadow',
				d.hover.bg === BLUE_DARK && d.hover.shadow !== 'none' && d['keyboard focus'].shadow !== 'none' && d.default.shadow === 'none' && d.default.bg === BLUE,
				`default ${d.default.bg}, hover ${d.hover.bg} ${d.hover.shadow}`);
			const font = stateSets.map(({ label, s }) => `${label} ${s.default.fontSize}/${s.default.fontWeight}`);
			check('button type: 15px/600 at 1220+, 14px/600 at 1025-1219, 16px/600 in the burger',
				stateSets[0].s.default.fontSize === '15px' && stateSets[1].s.default.fontSize === '14px' && stateSets[2].s.default.fontSize === '14px'
				&& stateSets[4].s.default.fontSize === '16px' && stateSets.every(({ s }) => s.default.fontWeight === '600'), font.join(', '));
			const ring = [];
			for (const { label, s } of stateSets) {
				const k = s['keyboard focus'];
				const oc = contrast(k.outlineColor, 'rgb(255, 255, 255)');
				if (!s.tabs) ring.push(`${label}: Tab never reached the button`);
				if (k.outlineStyle !== 'solid' || k.outlineWidth < 2 || oc < 3) ring.push(`${label}: outline ${k.outlineStyle} ${k.outlineWidth}px ${k.outlineColor} (${oc.toFixed(1)}:1)`);
				if (s.ring.cut.length) ring.push(`${label}: ring cut by ${s.ring.cut.join(', ')}`);
				if (s['focus after click'].outlineStyle !== 'none') ring.push(`${label}: ring shown after a mouse click`);
			}
			check('keyboard focus (Tab): 2px navy ring, offset 2px, not clipped by the panel, the header or the window; no ring after a mouse click',
				ring.length === 0, ring.slice(0, 6).join(' || ') || stateSets.map(({ label, s }) => `${label}: ${s.tabs} Tabs`).join(', '));
		}

		/* 5b. Burger on short windows: Tab from Contact Us to the button scrolls the panel. The ring must not be cut
		   by the panel or the window, and the panel must scroll to its end (the 24px under the button shows).
		   Also with the header fixed to the top (the live header is sticky: Elementor fixes it once the page scrolls). */
		{
			const p = await newPage();
			const bad = []; let n = 0, scrolled = 0;
			for (const sticky of [false, true]) {
				for (const w of [320, 390, 720, 768, 1024]) {
					await p.setViewportSize({ width: w, height: 800 });
					await load(p, { notr: true });
					if (sticky) {
						await p.evaluate(() => {
							const con = document.querySelector('.elementor-location-header > .e-con');
							Object.assign(con.style, { position: 'fixed', top: '0px', left: '0px', width: document.documentElement.clientWidth + 'px', zIndex: 99 });
						});
					}
					await openBurger(p);
					for (let h = 360; h <= 880; h += 20) {
						await p.setViewportSize({ width: w, height: h });
						await p.evaluate(elementorBurger, true); // as Elementor does on resize (also sets --menu-height)
						await p.evaluate((sel) => {
							const panel = document.querySelector(sel).closest('nav');
							panel.scrollTop = 0; window.scrollTo(0, 0);
							panel.querySelector(':scope > ul > li.menu-item-122 > a').focus();
						}, SEL.drop);
						await p.keyboard.press('Tab');
						const m = await p.evaluate((sel) => {
							const a = document.querySelector(sel), panel = a.closest('nav');
							return { on: document.activeElement === a, fv: a.matches(':focus-visible'), max: panel.scrollHeight - panel.clientHeight, st: panel.scrollTop };
						}, SEL.drop);
						const r = await p.evaluate(ringClip, SEL.drop);
						const tag = `${sticky ? 'sticky ' : ''}${w}x${h}`;
						n++;
						if (m.max > 0) scrolled++;
						if (!m.on || !m.fv) bad.push(`${tag}: Tab did not reach the button`);
						else if (r.cut.length) bad.push(`${tag}: ring cut by ${r.cut.join(', ')} (ring bottom ${r.ring.b.toFixed(1)}, panel scrolled ${m.st}/${m.max}px)`);
						else if (m.max > 0 && Math.abs(m.st - m.max) > 1) bad.push(`${tag}: panel scrolled ${m.st}/${m.max}px`);
					}
				}
			}
			check('burger on short windows (320, 390, 720, 768, 1024 wide; 360-880 high; static and sticky header): Tab to the button shows the whole focus ring and scrolls the panel to its end',
				bad.length === 0, bad.slice(0, 5).join(' || ') + (bad.length > 5 ? ` (+${bad.length - 5} more)` : '') || `${n} windows, ${scrolled} with a scrolling panel`);
			await p.context().close();
		}

		/* 6. Burger panel: the button inside the window and the panel, inset 24px, one line */
		{
			const p = await newPage();
			const bad = []; const info = [];
			for (const sb of ['none', 'classic']) {
				for (const [w, h] of DROPDOWN_VIEWPORTS) {
					if (sb === 'classic' && w < 768) continue;
					await p.setViewportSize({ width: w, height: h });
					await load(p, { scrollbar: sb }); await openBurger(p);
					const m = await p.evaluate((sel) => {
						const a = document.querySelector(sel), panel = a.closest('nav');
						const R = (r) => ({ l: r.left, r: r.right, t: r.top, b: r.bottom, w: r.width, h: r.height });
						const pr = panel.getBoundingClientRect();
						const rg = document.createRange(); rg.selectNodeContents(a);
						const rows = [...panel.querySelectorAll(':scope > ul > li:not(.lp-menu-calc) > a')].map((x) => R(x.getBoundingClientRect()));
						return {
							a: R(a.getBoundingClientRect()), text: R(rg.getBoundingClientRect()), lines: new Set([...rg.getClientRects()].map((r) => Math.round(r.top))).size,
							panel: R(pr), panelClient: { t: pr.top + panel.clientTop, b: pr.top + panel.clientTop + panel.clientHeight }, scrollTop: panel.scrollTop,
							cw: document.documentElement.clientWidth, ch: document.documentElement.clientHeight, lastRow: rows[rows.length - 1], firstRowTextLeft: (() => { const r = document.createRange(); r.selectNodeContents(panel.querySelector(':scope > ul > li > a')); return r.getBoundingClientRect().left; })(),
						};
					}, SEL.drop);
					const tag = `${w}x${h}${sb === 'classic' ? ' 17px scrollbar' : ''}`;
					const e = [];
					if (m.a.l < 0 || m.a.r > m.cw || m.a.t < 0 || m.a.b > m.ch) e.push('outside the window');
					if (m.a.t < m.panelClient.t || m.a.b > m.panelClient.b || m.scrollTop !== 0) e.push('cut by the panel');
					if (Math.abs(m.a.l - m.panel.l - 24) > 0.5 || Math.abs(m.panel.r - m.a.r - 24) > 0.5) e.push(`inset ${(m.a.l - m.panel.l).toFixed(1)}/${(m.panel.r - m.a.r).toFixed(1)}`);
					if (Math.abs(m.a.l - m.firstRowTextLeft) > 0.5) e.push(`button edge ${m.a.l.toFixed(1)} vs row text ${m.firstRowTextLeft.toFixed(1)}`);
					if (m.lines !== 1) e.push(`${m.lines} lines`);
					if (Math.abs((m.text.l + m.text.r) / 2 - (m.a.l + m.a.r) / 2) > 0.75) e.push('text not centred');
					if (m.a.h < 44) e.push(`only ${m.a.h}px tall`);
					if (e.length) bad.push(`${tag}: ${e.join(', ')}`);
					info.push(`${tag}: ${m.a.w.toFixed(0)}x${m.a.h.toFixed(0)} at y ${m.a.t.toFixed(0)}, ${(m.a.t - m.lastRow.b).toFixed(0)}px under the last row, ${(m.panel.b - m.a.b).toFixed(0)}px to the panel edge`);
				}
			}
			check('burger: button fully inside the window and the panel at 320, 360, 390, 768, 1024 (and 768/1024 with a scrollbar), inset 24px like the rows, text centred on one line, >= 44px tall',
				bad.length === 0, bad.join(' || ') || info.join('; '));
			await p.context().close();
		}

		/* 7. Reduced motion */
		{
			const p = await newPage({ reducedMotion: 'reduce' });
			const q = await newPage();
			await load(p, {}); await load(q, {});
			const [r, n] = await Promise.all([p.evaluate(stateOf, SEL.main), q.evaluate(stateOf, SEL.main)]);
			await p.setViewportSize({ width: 390, height: 844 }); await load(p, {}); await openBurger(p);
			const rd = await p.evaluate(stateOf, SEL.drop);
			check('prefers-reduced-motion: no transition on the button (desktop and burger)', r.transition === '0s' && rd.transition === '0s' && n.transition !== '0s',
				`reduce: ${r.transition} / ${rd.transition}, default: ${n.transition}`);
			await p.context().close(); await q.context().close();
		}

		/* 7b. The whole store.css (as it will be in the Customizer) on a WooCommerce page: same button */
		{
			const p = await newPage();
			const pick = (v) => JSON.stringify([v.color, v.bg, v.shadow, v.fontSize, v.fontWeight, v.outlineStyle, v.outlineWidth, v.outlineColor, v.outlineOffset, v.rect]);
			const diff = [];
			for (const [where, vp, prep] of [['main', [1440, 300]], ['main', [1100, 300]], ['drop', [390, 844], openBurger]]) {
				await p.setViewportSize({ width: vp[0], height: vp[1] });
				const got = {};
				for (const variant of ['block', 'store']) {
					const o = variant === 'store' ? { block: 'store', page: 'cart' } : {};
					await load(p, o); if (prep) await prep(p);
					got[variant] = [await p.evaluate(stateOf, SEL[where])];
					await p.hover(SEL[where]); await settle(p); got[variant].push(await p.evaluate(stateOf, SEL[where]));
					await p.mouse.move(2, vp[1] - 2);
					await load(p, o); if (prep) await prep(p);
					await tabTo(p, SEL[where]); await settle(p); got[variant].push(await p.evaluate(stateOf, SEL[where]));
				}
				['default', 'hover', 'keyboard focus'].forEach((st, i) => { if (pick(got.block[i]) !== pick(got.store[i])) diff.push(`${where} ${vp[0]} ${st}: ${pick(got.block[i])} vs ${pick(got.store[i])}`); });
			}
			check('whole store.css on a cart page (body.woocommerce-cart): the button looks the same as with section 17 alone (default, hover, keyboard focus)',
				diff.length === 0, diff.slice(0, 3).join(' || '));
			await p.context().close();
		}

		/* 8. Screenshots */
		{
			const shots = [];
			const shoot = async (dir, scale, name, vp, opts, how) => {
				const p = await newPage({ viewport: { width: vp[0], height: vp[1] }, deviceScaleFactor: scale });
				await load(p, opts);
				const clip = how ? await how(p) : null;
				const file = path.join(dir, name + '.png');
				await p.screenshot({ path: file, ...(clip ? { clip } : {}) });
				shots.push(path.relative(path.join(DIR, '..', '..'), file));
				await p.context().close();
			};
			const top = (w, h = 132) => async () => ({ x: 0, y: 0, width: w, height: h });
			const hover = (w) => async (p) => { await p.hover(SEL.main); await settle(p); return top(w)(); };
			const burger = async (p) => { await openBurger(p); return null; };
			const burgerHover = async (p) => { await openBurger(p); await p.hover(SEL.drop); await settle(p); return null; };
			const burgerFocus = async (p) => { await openBurger(p); await tabTo(p, SEL.drop); await settle(p); return null; };
			const focus = (w) => async (p) => { await tabTo(p, SEL.main); await settle(p); return top(w)(); };

			// client screenshots (scale 2)
			await shoot(PREVIEWS, 2, 'desktop-1440', [1440, 300], {}, top(1440));
			await shoot(PREVIEWS, 2, 'desktop-1440-hover', [1440, 300], {}, hover(1440));
			await shoot(PREVIEWS, 2, 'desktop-1440-calculator-page', [1440, 300], { page: 'calc' }, top(1440));
			await shoot(PREVIEWS, 2, 'desktop-1100', [1100, 300], {}, top(1100));
			await shoot(PREVIEWS, 2, 'desktop-1025', [1025, 300], {}, top(1025));
			await shoot(PREVIEWS, 2, 'tablet-1024-menu-open', [1024, 768], {}, burger);
			await shoot(PREVIEWS, 2, 'phone-390-menu-open', [390, 844], {}, burger);
			await shoot(PREVIEWS, 2, 'phone-390-menu-open-calculator-page', [390, 844], { page: 'calc' }, burger);

			// extra shots for review (scale 1)
			await shoot(OUT, 1, 'baseline-1440', [1440, 300], { item: false, block: false }, top(1440));
			await shoot(OUT, 1, 'baseline-1025', [1025, 300], { item: false, block: false }, top(1025));
			await shoot(OUT, 1, 'unstyled-item-1440', [1440, 300], { block: false }, top(1440));
			await shoot(OUT, 1, 'desktop-1440-keyboard-focus', [1440, 300], {}, focus(1440));
			await shoot(OUT, 1, 'desktop-1025-keyboard-focus', [1025, 300], {}, focus(1025));
			await shoot(OUT, 1, 'desktop-1025-17px-scrollbar', [1025, 300], { scrollbar: 'classic' }, top(1025));
			await shoot(OUT, 1, 'desktop-1100-calculator-page', [1100, 300], { page: 'calc' }, top(1100));
			await shoot(OUT, 1, 'desktop-1219', [1219, 300], {}, top(1219));
			await shoot(OUT, 1, 'desktop-1220', [1220, 300], {}, top(1220));
			await shoot(OUT, 1, 'desktop-1220-17px-scrollbar', [1220, 300], { scrollbar: 'classic' }, top(1220));
			await shoot(OUT, 1, 'desktop-1440-hover', [1440, 300], {}, hover(1440));
			await shoot(OUT, 1, 'menu-320-open', [320, 568], {}, burger);
			await shoot(OUT, 1, 'menu-360-open', [360, 640], {}, burger);
			await shoot(OUT, 1, 'menu-768-open', [768, 1024], {}, burger);
			await shoot(OUT, 1, 'menu-390-open-hover', [390, 844], {}, burgerHover);
			await shoot(OUT, 1, 'menu-390-open-keyboard-focus', [390, 844], {}, burgerFocus);
			await shoot(OUT, 1, 'menu-1024-open-keyboard-focus', [1024, 768], {}, burgerFocus);
			await shoot(OUT, 2, 'menu-720x450-open-keyboard-focus-scale2', [720, 450], {}, burgerFocus); // 1440x900 at 200% zoom
			check('screenshots written', shots.length === 26, `${shots.length} files: previews/ x8 (scale 2), test-out/ x18 (scale 1, one at 2)`);
		}
	} catch (err) {
		check('script ran to the end', false, err && err.stack ? err.stack.split('\n').slice(0, 3).join(' ') : String(err));
	} finally {
		await browser.close();
	}

	check('no network requests (all requests are file: or data:)', blocked.length === 0, blocked.slice(0, 3).join(', '));
	const failed = results.filter((r) => !r.ok);
	fs.writeFileSync(path.join(OUT, 'results.json'), JSON.stringify({ css: path.relative(DIR, BLOCK_PATH), seconds: Math.round((Date.now() - started) / 1000), results }, null, '\t') + '\n');
	console.log(failed.length ? `${failed.length} CHECK(S) FAILED (${results.length} checks)` : `ALL CHECKS PASSED (${results.length} checks, ${Math.round((Date.now() - started) / 1000)}s)`);
	process.exit(failed.length ? 1 : 0);
})();
