import { expect, type Page } from '@playwright/test';

/**
 * Hosted accessibility gate, run on every screen of the core journey in light AND dark mode, at rest AND with
 * each control focused: every control at least 44px tall (links inside a sentence excepted, WCAG 2.5.8), no text under 14px, every piece of text (including placeholders, links,
 * disabled controls and drawn icons) at least 4.5:1 against what is actually painted behind it. Added after independent verification found
 * these classes of defect three rounds running; it checks the class, not the instances.
 */
/**
 * Colours are measured in their final state. Instead of sleeping a fixed time, wait for the transitions and
 * animations that will end (a colour change after switching scheme or moving focus) to finish, then for two frames
 * to paint. Nothing is switched off, so what is measured is what a person sees once the page is still; endless
 * animations are not waited for, and nothing waits longer than two seconds.
 */
const settled = (page: Page) => page.evaluate(async () => {
  const ending = document.getAnimations().filter((a) => Number.isFinite(Number(a.effect?.getComputedTiming().endTime)));
  await Promise.race([Promise.all(ending.map((a) => a.finished.catch(() => undefined))), new Promise((resolve) => setTimeout(resolve, 2000))]);
  await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
});

export async function expectAccessible(page: Page, screen: string) {
  const problems: string[] = [];
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme });
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    await settled(page);
    problems.push(...(await audit(page)).map((p) => `${colorScheme}: ${p}`));
    const count = await page.locator('a, button:not([disabled]), input:not([type=hidden]), select, textarea, summary').count();
    for (let i = 0; i < count; i++) {
      const control = page.locator('a, button:not([disabled]), input:not([type=hidden]), select, textarea, summary').nth(i);
      if (!(await control.isVisible())) continue;
      await page.keyboard.press('Tab'); // real keyboard focus, so :focus-visible applies
      await control.focus();
      await settled(page);
      problems.push(...(await focusIndicator(page)).map((p) => `${colorScheme}, focused: ${p}`));
      problems.push(...(await audit(page, true)).map((p) => `${colorScheme}, focused: ${p}`));
      if (colorScheme === 'light') problems.push(...(await focusObscured(page, control)));
    }
  }
  await page.emulateMedia({ colorScheme: null });
  expect([...new Set(problems)], `${screen}: accessibility problems`).toEqual([]);
}

/**
 * The focus style: the focused control has a solid outline of at least 2px (or sits in a list row that shows an inset
 * outline). The ring must reach 3:1 against what is painted behind it, and where the control's own fill is close to
 * the ring's colour (a dark button on a light panel) the ring must stand at least 3px clear of it, so the gap shows
 * and the ring does not read as a thicker edge. Anything else (browser default, translucent rings, no indicator) is reported.
 */
function focusIndicator(page: Page) {
  return page.evaluate(() => {
    const el = document.activeElement as HTMLElement | null;
    if (!el || el === document.body) return [];
    const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
    const rgb = (c: string) => { ctx.clearRect(0, 0, 1, 1); ctx.fillStyle = '#000'; ctx.fillStyle = c; ctx.fillRect(0, 0, 1, 1); const d = ctx.getImageData(0, 0, 1, 1).data; return [d[0]!, d[1]!, d[2]!, d[3]! / 255] as const; };
    const lum = (c: readonly number[]) => { const [r, g, b] = [c[0]!, c[1]!, c[2]!].map((v) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!; };
    const contrast = (a: readonly number[], b: readonly number[]) => { const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x); return (hi! + 0.05) / (lo! + 0.05); };
    const cs = getComputedStyle(el);
    const name = (el.getAttribute('aria-label') || el.textContent || el.tagName).trim().slice(0, 32);
    const outlined = cs.outlineStyle === 'solid' && parseFloat(cs.outlineWidth) >= 2 && rgb(cs.outlineColor)[3] === 1;
    const row = el.closest('[class*="shadow-[inset"]');
    const inRow = Boolean(row) && /inset/.test(getComputedStyle(row!).boxShadow);
    if (outlined && inRow) return [`two focus indicators (outline and row): ${name}`];
    if (!outlined) return inRow ? [] : [`no solid focus ring (${cs.outlineStyle} ${cs.outlineWidth} ${cs.outlineColor}): ${name}`];
    const ring = rgb(cs.outlineColor);
    const problems: string[] = [];
    // What the ring is drawn on: the control's own band when it draws one (a solid box-shadow at least as wide as
    // the ring's reach), otherwise the nearest painted ancestor.
    const reach = parseFloat(cs.outlineOffset) + parseFloat(cs.outlineWidth);
    const band = /^(rgba?\([^)]+\)|#[0-9a-f]+|[a-z]+\([^)]+\))\s+0px\s+0px\s+0px\s+([\d.]+)px$/i.exec(cs.boxShadow);
    let under: readonly number[] | null = band && parseFloat(band[2]!) >= reach && rgb(band[1]!)[3] === 1 ? rgb(band[1]!) : null;
    for (let node: Element | null = el.parentElement; !under && node; node = node.parentElement) { const bg = rgb(getComputedStyle(node).backgroundColor); if (bg[3] === 1) under = bg; }
    under ??= [255, 255, 255, 1];
    // The whole ring must be on screen: an ancestor that clips its overflow (a rounded card with overflow hidden)
    // can cut it off, leaving a line on one side only (found on a collapsed "Show more" row in Skill label, 6 Dec).
    const box = el.getBoundingClientRect();
    for (let node: Element | null = el.parentElement; node && node !== document.body; node = node.parentElement) {
      const style = getComputedStyle(node);
      if (style.overflowX === 'visible' && style.overflowY === 'visible') continue;
      // Overflow is clipped at the padding box: inside the borders.
      const outer = node.getBoundingClientRect();
      const clip = { left: outer.left + parseFloat(style.borderLeftWidth), top: outer.top + parseFloat(style.borderTopWidth), right: outer.right - parseFloat(style.borderRightWidth), bottom: outer.bottom - parseFloat(style.borderBottomWidth) };
      const cut = Math.max(clip.left - (box.left - reach), clip.top - (box.top - reach), (box.right + reach) - clip.right, (box.bottom + reach) - clip.bottom);
      if (cut > 0.5) { problems.push(`focus ring cut off by ${cut.toFixed(1)}px (overflow ${style.overflowX}/${style.overflowY}): ${name}`); break; }
    }
    const behind = contrast(ring, under);
    if (behind < 3) problems.push(`focus ring ${behind.toFixed(2)}:1 against what is behind it: ${name}`);
    // The gap: a ring the colour of the control it surrounds must stand clear of it.
    const own = rgb(cs.backgroundColor);
    if (own[3] === 1 && contrast(ring, own) < 3 && parseFloat(cs.outlineOffset) < 3) problems.push(`focus ring touches a control of its own colour (offset ${cs.outlineOffset}): ${name}`);
    return problems;
  });
}

/**
 * Focus must never land under a sticky or fixed bar (WCAG 2.4.11). The page is scrolled to its end and then to its
 * start before the control is focused again and scrolled into view as keyboard focus does, so the browser has to
 * scroll up to it (as with Shift+Tab) and down to it; each time no sticky or fixed element may cover any part of the control or its ring. Found on 6 Dec: the kit's
 * sticky top bar hid controls reached by tabbing backwards.
 */
async function focusObscured(page: Page, control: ReturnType<Page['locator']>) {
  const problems: string[] = [];
  for (const end of ['bottom', 'top'] as const) {
    await page.evaluate((to) => { (document.activeElement as HTMLElement | null)?.blur(); window.scrollTo(0, to === 'bottom' ? document.documentElement.scrollHeight : 0); }, end);
    // Keyboard focus scrolls the control only as far as needed (to the nearest edge, minus the page's scroll
    // padding); a programmatic focus() may centre it instead, which would hide the problem.
    await control.evaluate((el) => { (el as HTMLElement).focus({ preventScroll: true }); el.scrollIntoView({ block: 'nearest', inline: 'nearest' }); });
    await page.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
    problems.push(...(await page.evaluate((from) => {
      const el = document.activeElement as HTMLElement | null;
      if (!el || el === document.body) return [];
      const cs = getComputedStyle(el);
      const reach = cs.outlineStyle === 'none' ? 0 : parseFloat(cs.outlineOffset) + parseFloat(cs.outlineWidth);
      const box = el.getBoundingClientRect();
      const ring = { left: box.left - reach, top: box.top - reach, right: box.right + reach, bottom: box.bottom + reach };
      const name = (el.getAttribute('aria-label') || el.textContent || el.tagName).trim().replace(/\s+/g, ' ').slice(0, 32);
      const out: string[] = [];
      for (const other of document.querySelectorAll('body *')) {
        const position = getComputedStyle(other).position;
        if ((position !== 'sticky' && position !== 'fixed') || other.contains(el)) continue;
        const r = other.getBoundingClientRect();
        if (r.width === 0 || r.height === 0 || getComputedStyle(other).visibility === 'hidden') continue;
        // A sticky element only covers anything once it is stuck; otherwise it is in the flow above the control.
        const overlap = Math.min(r.right, ring.right) - Math.max(r.left, ring.left) > 0.5 && Math.min(r.bottom, ring.bottom) - Math.max(r.top, ring.top) > 0.5;
        if (overlap) out.push(`focus hidden under a ${position} element (${other.tagName.toLowerCase()}) when reached from the ${from}: ${name}`);
      }
      return out;
    }, end === 'bottom' ? 'end of the page' : 'start of the page')));
  }
  return problems;
}

/** The theme's bundled typeface actually loaded and is what the page renders in (not a silent fallback). */
export async function expectHouseTypeface(page: Page) {
  const type = await page.evaluate(async () => {
    await document.fonts.ready;
    const first = (family: string) => family.split(',')[0]!.replace(/["']/g, '').trim();
    const wanted = first(getComputedStyle(document.documentElement).getPropertyValue('--font-body'));
    return {
      wanted: wanted !== '',
      body: first(getComputedStyle(document.body).fontFamily) === wanted,
      loaded: [...document.fonts].some((f) => first(f.family) === wanted && f.status === 'loaded'),
    };
  });
  expect(type, 'theme typeface').toEqual({ wanted: true, body: true, loaded: true });
}

function audit(page: Page, focusedOnly = false) {
  return page.evaluate((focusedOnly) => {
    const out: string[] = [];
    const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
    const rgba = (c: string) => { ctx.clearRect(0, 0, 1, 1); ctx.fillStyle = c; ctx.fillRect(0, 0, 1, 1); const d = ctx.getImageData(0, 0, 1, 1).data; return [d[0]!, d[1]!, d[2]!, d[3]! / 255] as const; };
    // Composite the element's ancestors' backgrounds (bottom up), so translucent tints are measured as painted.
    const painted = (el: Element) => {
      const layers: (readonly [number, number, number, number])[] = [];
      for (let n: Element | null = el; n; n = n.parentElement) {
        const cs = getComputedStyle(n);
        const c = rgba(cs.backgroundColor);
        if (c[3] > 0) layers.push(c);
        const inset = /inset/.test(cs.boxShadow);
        if (c[3] >= 1 && !inset) break;
      }
      let [r, g, b] = rgba(getComputedStyle(document.documentElement).backgroundColor).slice(0, 3) as number[];
      if (!getComputedStyle(document.documentElement).backgroundColor.match(/[1-9]/)) [r, g, b] = rgba(getComputedStyle(document.body).backgroundColor).slice(0, 3) as number[];
      for (const [lr, lg, lb, a] of layers.reverse()) { r = lr * a + r! * (1 - a); g = lg * a + g! * (1 - a); b = lb * a + b! * (1 - a); }
      return [r!, g!, b!];
    };
    const lum = ([r, g, b]: number[]) => [r!, g!, b!].map((v) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i]!, 0);
    // Opacity fades text without changing its colour, so include the opacity of the element and its ancestors.
    const opacity = (el: Element) => { let o = 1; for (let n: Element | null = el; n; n = n.parentElement) o *= Number(getComputedStyle(n).opacity); return o; };
    const ratio = (fg: string, el: Element) => { const c = rgba(fg); const f = [c[0], c[1], c[2], c[3] * opacity(el)] as const; const bg = painted(el); const fgc = [f[0] * f[3] + bg[0]! * (1 - f[3]), f[1] * f[3] + bg[1]! * (1 - f[3]), f[2] * f[3] + bg[2]! * (1 - f[3])]; const a = lum(fgc), b = lum(bg); return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); };
    const visible = (e: Element) => { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.opacity !== '0'; };
    const name = (e: Element) => (e.getAttribute('data-link') || e.getAttribute('aria-label') || e.textContent || (e as HTMLInputElement).placeholder || e.tagName).trim().replace(/\s+/g, ' ').slice(0, 32);
    // Drawn symbols count too. In each inline SVG, a shape that covers most of the icon is its backdrop; every
    // other shape (the glyph) must reach 4.5:1 against the backdrop directly behind it, or against the page.
    const flat = (c: readonly number[], bg: number[]) => [c[0]! * c[3]! + bg[0]! * (1 - c[3]!), c[1]! * c[3]! + bg[1]! * (1 - c[3]!), c[2]! * c[3]! + bg[2]! * (1 - c[3]!)];
    const against = (fg: number[], bg: number[]) => { const a = lum(fg), b = lum(bg); return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); };
    if (!focusedOnly) {
      for (const svg of document.querySelectorAll('svg')) {
        if (!visible(svg)) continue;
        const area = svg.getBoundingClientRect().width * svg.getBoundingClientRect().height;
        const owner = svg.closest('a, button, label, h1, h2, p, div') ?? svg;
        let backdrop = painted(svg);
        for (const shape of svg.querySelectorAll('path, rect, circle, ellipse, line, polyline, polygon')) {
          const cs = getComputedStyle(shape);
          const box = shape.getBoundingClientRect();
          const fade = opacity(shape);
          const fill = cs.fill !== 'none' ? rgba(cs.fill) : null;
          if (fill && box.width * box.height >= 0.6 * area) { backdrop = flat([fill[0], fill[1], fill[2], fill[3] * Number(cs.fillOpacity) * fade], backdrop); continue; }
          const stroke = cs.stroke !== 'none' && parseFloat(cs.strokeWidth) > 0 ? rgba(cs.stroke) : null;
          for (const [paint, alpha] of [[fill, Number(cs.fillOpacity)], [stroke, Number(cs.strokeOpacity)]] as const) {
            if (!paint) continue;
            const r = against(flat([paint[0], paint[1], paint[2], paint[3] * alpha * fade], backdrop), backdrop);
            if (r < 4.5) out.push(`icon ${r.toFixed(2)}: ${name(owner)}`);
          }
        }
      }
    }
    const focusRoot = document.activeElement?.closest('[class*="focus-within"]') ?? document.activeElement;
    const scope = focusedOnly && focusRoot ? [focusRoot, ...focusRoot.querySelectorAll('*')] : [...document.querySelectorAll('body *')];

    for (const el of scope) {
      if (!visible(el) || el.closest('[aria-hidden="true"]')) continue;
      // WCAG 2.5.8 exempts a link inside a sentence: it is inline and shares its line with the sentence's own text
      // (DESIGN.md: `.k-link-inline`). A link that stands alone, or sits in a line of only links, still needs 44px.
      // "Shares its line": some of the sentence's own text sits on a line the link also occupies (a link alone after a
      // <br> does not count; found by verification, 6 Dec).
      const sameLine = (a: DOMRect, b: DOMRect) => Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > Math.min(a.height, b.height) / 2;
      const inSentence = el.matches('a') && getComputedStyle(el).display === 'inline' && [...(el.parentElement?.childNodes ?? [])].some((n) => {
        if (n.nodeType !== Node.TEXT_NODE || !/[\p{L}\p{N}]/u.test(n.textContent ?? '')) return false;
        const range = document.createRange(); range.selectNodeContents(n);
        return [...range.getClientRects()].some((t) => [...el.getClientRects()].some((l) => sameLine(t, l)));
      });
      if (!focusedOnly && !inSentence && el.matches('a, button, input:not([type=hidden]), select, textarea') && el.getBoundingClientRect().height < 44) {
        out.push(`target ${Math.round(el.getBoundingClientRect().height)}px: ${name(el)}`);
      }
      // Disabled controls are measured like any other: the house rule has no exemption for them.
      const ownText = [...el.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && n.textContent!.trim());
      if (ownText) { const r = ratio(getComputedStyle(el).color, el); if (r < 4.5) out.push(`text ${r.toFixed(2)}: ${name(el)}`); }
      // No text under 14px anywhere (DESIGN.md). Found 6 Dec: code inside a docs table was 12.6px.
      if (ownText && !focusedOnly) { const size = parseFloat(getComputedStyle(el).fontSize); if (size < 13.95) out.push(`text ${size.toFixed(1)}px, under 14px: ${name(el)}`); }
      // Text must be shown in full: nothing cut off by an ellipsis or a hidden overflow. Screen-reader-only
      // labels (1px boxes) are hidden on purpose and skipped.
      if (ownText && !focusedOnly && el.getBoundingClientRect().width > 4 && el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).overflowX !== 'visible') out.push(`clipped text: ${name(el)}`);
      if ((el as HTMLInputElement).placeholder && !(el as HTMLInputElement).value) { const r = ratio(getComputedStyle(el, '::placeholder').color, el); if (r < 4.5) out.push(`placeholder ${r.toFixed(2)}: ${name(el)}`); }
      if (el.matches('input[type=date], input[type=time]')) { const r = ratio(getComputedStyle(el).color, el); if (r < 4.5) out.push(`field text ${r.toFixed(2)}: ${name(el)}`); }
    }
    return out;
  }, focusedOnly);
}
