// Renders Storyblok Page blocks to the same markup site-src/content.js builds, so the static
// stylesheet and assets/js/site.js work unchanged. Pure functions: no Worker APIs, so the same
// file also runs in a browser for checking output against the static pages.
//
// Editor text conventions (same as the product pages):
//   [text]  shows as a placeholder still to be written
//   {text}  shows as a review flag, e.g. {Proof}; {} alone shows "Confirm"
//   a blank line starts a new paragraph in long text fields

export const str = (v) => String(v ?? '').trim();
export const esc = (v) => str(v).replace(/[&<>"']/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c]);

export function fmt(v, {placeholders = true} = {}) {
  let s = esc(v);
  if (placeholders) s = s.replace(/\[([^\]]*)\]/g, '<span class="ph">[$1]</span>');
  return s
    .replace(/\{([^}]*)\}/g, (m, t) => `<span class="flag">${t || 'Confirm'}</span>`)
    .replace(/CaCO3/g, 'CaCO<sub>3</sub>')
    .replace(/\n/g, '<br>');
}
const paras = (v) => str(v).split(/\n\s*\n/).map(str).filter(Boolean);
const lines = (v) => str(v).split('\n').map(str).filter(Boolean);
const list = (v) => (Array.isArray(v) ? v : []);
const attr = (v) => esc(v);

export function linkUrl(l) {
  if (!l) return '';
  if (typeof l === 'string') return l;
  const anchor = l.anchor ? '#' + l.anchor : '';
  if (l.linktype === 'story') {
    const slug = l.story?.full_slug || l.cached_url || '';
    return (slug === 'home' || slug === '' ? '/' : '/' + slug.replace(/^\//, '')) + anchor;
  }
  if (l.linktype === 'email') return l.email ? 'mailto:' + l.email : '';
  if (l.linktype === 'asset') return l.url || '';
  return (l.url || l.cached_url || '') + anchor;
}
const href = (l) => (linkUrl(l) ? ` href="${attr(linkUrl(l))}"` : '');

// Storyblok asset URLs carry the size (/f/<space>/<w>x<h>/...); only shrink, never upscale.
// Also takes {_file: "assets/..."}, a file on the site itself (the built-in defaults use these).
export function assetUrl(a, maxWidth = 1600) {
  const f = typeof a === 'string' ? a : a?.filename || (a?._file ? '/' + a._file : '');
  if (!f) return '';
  if (!/\/\/a\.storyblok\.com\//.test(f) || /\.(mp4|webm|mov|pdf)$/i.test(f)) return f;
  const w = Number(/\/(\d+)x\d+\//.exec(f)?.[1] || 0);
  return `${f}/m/${w > maxWidth ? maxWidth + 'x0' : ''}`;
}
const alt = (a) => attr(a?.alt);

const ICONS = ['material', 'manufacturing', 'packaging', 'custom', 'leaf', 'shield', 'doc'];
const icon = (id) => (ICONS.includes(id)
  ? `<span class="tile"><svg viewBox="0 0 24 24" fill="none" stroke="#7FC492" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><use href="#i-${id}"/></svg></span>`
  : '');

const BG = {mist: ' sec--mist', egg: ' sec--egg', deep: ' sec--deep on-dark'};
const section = (b, inner, extra = '') =>
  `<section class="sec${BG[b.background] || ''}${extra}"${b.anchor ? ` id="${attr(b.anchor)}"` : ''}>${inner}</section>`;
const H2_SPLIT = 'font-size:clamp(28px,3cqi,38px);color:var(--deep);margin-top:10px';

function secHead(b) {
  if (!str(b.eyebrow) && !str(b.heading)) return '';
  const side = str(b.link_label) ? `<a class="arrow"${href(b.link)}>${fmt(b.link_label)}</a>` : '';
  return `<div class="sec-head"><div><span class="eyebrow">${fmt(b.eyebrow)}</span><h2>${fmt(b.heading)}</h2></div>` +
    (str(b.intro) ? `<p>${fmt(b.intro)}</p>` : '') + side + '</div>';
}

// A grid under a heading nests inside .wrap; without a heading the grid is the .wrap itself (as the static pages do).
function gridWrap(b, grid, inner) {
  const head = secHead(b);
  const [cls, style] = grid.split('" style="');
  return head
    ? `<div class="wrap">${head}<div class="${grid}">${inner}</div></div>`
    : `<div class="wrap ${cls}"${style ? ` style="${style}"` : ''}>${inner}</div>`;
}

const BTN = {
  primary: (b) => `<a class="btn btn--primary"${href(b.link)}>${fmt(b.label)}</a>`,
  outline: (b) => `<a class="btn btn--outline"${href(b.link)}>${fmt(b.label)}</a>`,
  'outline-light': (b) => `<a class="btn btn--outline" style="color:#fff"${href(b.link)}>${fmt(b.label)}</a>`,
  lime: (b) => `<a class="btn btn--lime"${href(b.link)}>${fmt(b.label)}</a>`,
  arrow: (b) => `<a class="arrow"${href(b.link)} style="align-self:center">${fmt(b.label)}</a>`
};
const buttons = (bs) => list(bs).filter((b) => str(b.label)).map((b) => (BTN[b.style] || BTN.primary)(b)).join('');

function dlist(items, style = '') {
  const rows = list(items).filter((i) => str(i.term) || str(i.text)).map((i) => {
    const link = str(i.link_label)
      ? `<dd style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap"><span>${fmt(i.text)}</span><a class="arrow"${href(i.link)}>${fmt(i.link_label)}</a></dd>`
      : `<dd>${fmt(i.text)}</dd>`;
    return `<div><dt>${fmt(i.term)}</dt>${link}</div>`;
  });
  return rows.length ? `<dl class="list"${style ? ` style="${style}"` : ''}>${rows.join('')}</dl>` : '';
}

function form(b) {
  const title = fmt(b.form_title || 'Send us a message');
  const ctx = attr(str(b.form_title || 'Send us a message').replace(/[[\]{}]/g, ''));
  const selects = list(b.selects).filter((s) => str(s.label)).map((s) =>
    `<label>${fmt(s.label)}<select data-field="${attr(s.label)}">${lines(s.options).map((o) => `<option>${esc(o)}</option>`).join('')}</select></label>`);
  // Dropdowns sit two to a row, except beside an intro column where the form is narrow.
  let rows = '';
  if (str(b.heading)) rows = selects.join('');
  else for (let i = 0; i < selects.length; i += 2) rows += `<div class="row">${selects.slice(i, i + 2).join('')}</div>`;
  return `<form class="form" data-enquiry data-context="${ctx}"><h3>${title}</h3>` +
    '<div class="row"><label>Name<input name="name" autocomplete="name" placeholder="Full name"></label><label>Company<input name="company" autocomplete="organization" placeholder="Company" required></label></div>' +
    '<div class="row"><label>Work email<input type="email" name="email" autocomplete="email" placeholder="name@company.com" required></label><label>Country<input name="country" autocomplete="country-name" placeholder="Country"></label></div>' +
    rows +
    `<label>Message<textarea name="message" required placeholder="Tell us the polymer, process and application"></textarea></label><div><button class="btn btn--primary" type="submit">${fmt(b.button_label || 'Send inquiry')}</button></div><p class="status" role="status" aria-live="polite" hidden></p></form>`;
}

const R = {};

R.hero = (b) => {
  const crumbs = list(b.crumbs).filter((c) => str(c.label));
  const trail = crumbs.map((c, i) => (i < crumbs.length - 1 ? `<a${href(c.link)}>${fmt(c.label)}</a><span>/</span>` : `<span>${fmt(c.label)}</span>`)).join('');
  const btns = buttons(b.buttons);
  return `<section class="phero${b.dark ? ' phero--deep on-dark' : ''}"><div class="wrap"><div class="crumbs">${trail}</div>` +
    `<div><span class="eyebrow">${fmt(b.eyebrow)}</span><h1>${fmt(b.title)}</h1><p class="sub">${fmt(b.subtitle)}</p>${btns ? `<div class="btns">${btns}</div>` : ''}</div>` +
    `<img src="${attr(assetUrl(b.image))}" alt="${alt(b.image)}"></div></section>`;
};

R.home_hero = (b) => {
  const slides = list(b.slides);
  const slide = (s, i) => {
    const media = s.video?.filename
      ? `<video src="${attr(s.video.filename)}" poster="${attr(assetUrl(s.image))}" autoplay muted loop playsinline aria-hidden="true"></video>`
      : `<img src="${attr(assetUrl(s.image))}" alt="${alt(s.image)}">`;
    const readout = list(s.readout).length
      ? `<div class="readout"><b>${fmt(s.readout_title)}</b>${list(s.readout).map((r) => `<div><span>${fmt(r.term)}</span><span>${fmt(r.text)}</span></div>`).join('')}</div>`
      : '';
    return `<div class="slide" data-slide="${i}"${i ? ' hidden' : ''}>${media}<div class="wrap"><div class="txt"><span class="eyebrow">${fmt(s.eyebrow)}</span><h2>${fmt(s.heading)}</h2><p>${fmt(s.text)}</p><div class="btns" style="margin-top:6px">${buttons(s.buttons)}</div></div></div>${readout}</div>`;
  };
  const dots = slides.map((s, i) => `<button aria-label="Slide ${i + 1}" data-dot="${i}"${i ? '' : ' aria-current="true"'}></button>`).join('');
  const cols = list(b.benefits).map((c) => `<div class="col"><h3>${fmt(c.heading)}</h3><ul>${lines(c.items).map((x) => `<li>${fmt(x)}</li>`).join('')}</ul></div>`).join('');
  return `<section class="hhero"><div class="car" id="car">${slides.map(slide).join('')}</div><div class="car__dots" id="dots">${dots}</div>` +
    (cols ? `<div class="benefits"><div class="wrap">${cols}</div></div>` : '') + '</section>';
};

R.text_split = (b) => {
  const formula = str(b.formula)
    ? `<p class="formula" style="margin-top:36px">${fmt(b.formula)}</p><p style="font:400 13px/1.5 var(--f-display);color:var(--stone);letter-spacing:.06em;margin-top:8px">${fmt(b.formula_caption)}</p>`
    : '';
  const h2 = b.large_heading ? 'font-size:clamp(30px,3.4cqi,42px);color:var(--deep);margin-top:10px' : H2_SPLIT;
  const left = `<div><span class="eyebrow">${fmt(b.eyebrow)}</span><h2 style="${h2}">${fmt(b.heading)}</h2><hr class="rule">${formula}</div>`;
  const body = paras(b.body).map((p) => `<p>${fmt(p)}</p>`).join('');
  const prose = str(b.lead) || body;
  const note = str(b.note) ? `<div class="note-box" style="margin-top:20px">${fmt(b.note)}</div>` : '';
  const link = str(b.link_label) ? `<p style="margin-top:20px"><a class="arrow"${href(b.link)}>${fmt(b.link_label)}</a></p>` : '';
  const right = prose
    ? `<div class="prose">${str(b.lead) ? `<p class="lead">${fmt(b.lead)}</p>` : ''}${body}${dlist(b.items, 'margin-top:20px')}${note}${link}</div>`
    : `<div>${dlist(b.items)}${note}${link}</div>`;
  return section(b, `<div class="wrap split${b.centered ? ' split--center' : ''}">${left}${right}</div>`);
};

R.image_split = (b) => {
  const btns = buttons(b.buttons);
  return section(b, `<div class="wrap split split--center"><img src="${attr(assetUrl(b.image))}" alt="${alt(b.image)}"><div><span class="eyebrow">${fmt(b.eyebrow)}</span><h2 style="${H2_SPLIT}">${fmt(b.heading)}</h2><p style="color:var(--muted);margin-top:14px">${fmt(b.text)}</p>${btns ? `<div class="btns">${btns}</div>` : ''}</div></div>`);
};

const GRID = {2: 'grid g2', 3: 'grid g3', 4: 'grid g4', auto: 'grid" style="grid-template-columns:repeat(auto-fit,minmax(min(200px,100%),1fr))'};
R.cards = (b) => {
  const cards = list(b.items).filter((c) => str(c.title)).map((c) => {
    const tag = linkUrl(c.link) ? 'a' : 'div';
    const arrow = str(c.link_label) ? `<span class="arrow">${fmt(c.link_label)}</span>` : '';
    if (c.image?.filename) {
      return `<${tag} class="card card--img"${href(c.link)}><img src="${attr(assetUrl(c.image, 900))}" alt="${alt(c.image)}"><div class="body">${str(c.tag) ? `<span class="tag">${fmt(c.tag)}</span>` : ''}<h3>${fmt(c.title)}</h3>${str(c.text) ? `<p>${fmt(c.text)}</p>` : ''}${arrow}</div></${tag}>`;
    }
    return `<${tag} class="card"${href(c.link)}>${icon(c.icon)}<h3${b.small_titles ? ' style="font-size:19px"' : ''}>${fmt(c.title)}</h3>${str(c.text) ? `<p>${fmt(c.text)}</p>` : ''}${arrow}</${tag}>`;
  }).join('');
  return section(b, gridWrap(b, GRID[b.columns] || GRID[3], cards));
};

R.steps = (b) => section(b, `<div class="wrap">${secHead(b)}<div class="steps">${list(b.items).filter((s) => str(s.title)).map((s) => `<div><h3>${fmt(s.title)}</h3><p>${fmt(s.text)}</p></div>`).join('')}</div>` +
  (str(b.note) ? `<p style="margin-top:24px;font-size:14.5px;color:var(--stone)">${fmt(b.note)}</p>` : '') + '</div>');

R.chips = (b) => {
  const groups = list(b.groups);
  const chips = (g) => `<div class="chips">${lines(g.items).map((x) => (g.muted ? `<span style="border-style:dashed;color:var(--stone)">${fmt(x)}</span>` : `<span>${fmt(x)}</span>`)).join('')}</div>`;
  if (groups.length === 1) return section(b, `<div class="wrap">${secHead(groups[0])}${chips(groups[0])}</div>`);
  return section(b, `<div class="wrap grid g2" style="gap:32px">${groups.map((g) => `<div><span class="eyebrow">${fmt(g.eyebrow)}</span><h2 style="font-size:clamp(26px,2.6cqi,32px);color:var(--deep);margin:10px 0 20px">${fmt(g.heading)}</h2>${chips(g)}</div>`).join('')}</div>`);
};

R.table = (b) => {
  const head = str(b.header).split('|').map((h) => `<th>${fmt(h)}</th>`).join('');
  const rows = list(b.rows).map((r) => `<tr><th>${fmt(r.label)}${str(r.note) ? `<br><small style="font-weight:400;color:var(--stone)">${fmt(r.note)}</small>` : ''}</th>${lines(r.cells).map((c) => `<td>${fmt(c)}</td>`).join('')}</tr>`).join('');
  return section(b, `<div class="wrap">${secHead(b)}<div class="table-wrap"><table${b.compare ? ' class="compare"' : ''}><thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table></div></div>`);
};

R.stats = (b) => section({...b, background: b.background || 'deep'}, `<div class="wrap">${secHead({...b, link_label: ''})}<div class="grid g4">${list(b.items).map((s) => `<div class="stat"><b>${fmt(s.value, {placeholders: false})}</b><span>${fmt(s.label)}</span></div>`).join('')}</div>` +
  (str(b.link_label) ? `<p style="margin-top:32px"><a class="arrow"${href(b.link)}>${fmt(b.link_label)}</a></p>` : '') + '</div>');

R.badges = (b) => section(b, `<div class="wrap">${secHead(b)}<div class="grid g4">${list(b.items).map((x) => `<div class="badge"><i>${fmt(x.mark)}</i><b>${fmt(x.title)}</b><small>${fmt(x.caption)}</small></div>`).join('')}</div></div>`);

R.industries = (b) => section(b, `<div class="wrap">${secHead(b)}<div class="ind">${list(b.items).map((x) => `<div><h3>${fmt(x.term)}</h3><p>${fmt(x.text)}</p></div>`).join('')}</div></div>`);

// Uploaded logos scroll in the strip; the dashed name boxes are placeholders until there are logos.
// On the public site the strip stays hidden until at least one logo is uploaded.
R.logos = (b, data = {}) => {
  const logos = list(b.logos).filter((a) => a?.filename);
  if (!logos.length && !data.draft) return '';
  const spans = logos.length
    ? logos.map((a) => `<div class="logo"><img src="${attr(assetUrl(a, 400))}" alt="${attr(a.alt || a.title || a.name)}" loading="lazy"></div>`).join('')
    : lines(b.items).map((x) => `<span>${fmt(x)}</span>`).join('');
  return `<section class="sec--egg" style="padding-block:56px 64px"${b.anchor ? ` id="${attr(b.anchor)}"` : ''}><div class="wrap"><div class="sec-head" style="margin-bottom:24px"><div><span class="eyebrow">${fmt(b.eyebrow)}</span><h2 style="font-size:clamp(26px,2.6cqi,32px)">${fmt(b.heading)}</h2></div>${str(b.intro) ? `<p style="font-size:14.5px">${fmt(b.intro)}</p>` : ''}</div></div><div class="marquee"><div class="marquee__track">${spans}${spans}</div></div></section>`;
};

R.definition_list = (b) => section(b, `<div class="wrap">${secHead(b)}${dlist(b.items)}${str(b.footer) ? `<p style="margin-top:24px;color:var(--muted)">${fmt(b.footer)}</p>` : ''}</div>`);

R.people = (b) => section(b, gridWrap(b, 'grid g3" style="gap:32px', list(b.items).filter((p) => str(p.name)).map((p) =>
  `<div class="person">${assetUrl(p.photo) ? `<img src="${attr(assetUrl(p.photo, 900))}" alt="${attr(p.name)}">` : ''}<span class="role">${fmt(p.role)}</span><h3>${fmt(p.name)}</h3><p>${fmt(p.bio)}</p><div style="display:flex;gap:16px"><a class="arrow"${href(p.linkedin)}>LinkedIn</a></div></div>`).join('')));

R.downloads = (b) => section(b, gridWrap(b, 'grid g3" style="gap:32px', list(b.groups).map((g) =>
  `<div class="side"><span class="eyebrow">${fmt(g.eyebrow)}</span>${list(g.items).filter((d) => str(d.title)).map((d) =>
    `<a class="dl" href="${attr(d.file?.filename || '/contact?type=Sales')}"><i>PDF</i><div><b>${fmt(d.title)}</b><small>${fmt(d.caption)}</small></div></a>`).join('')}</div>`).join('')));

R.cta = (b) => {
  const btns = list(b.buttons).length ? buttons(b.buttons)
    : '<a class="btn btn--primary" href="/contact?type=Sales">Request a sample</a><a class="btn btn--outline" href="/contact?type=General">Contact us</a>';
  return `<section class="sec sec--egg"${b.anchor ? ` id="${attr(b.anchor)}"` : ''}><div class="wrap" style="display:flex;flex-wrap:wrap;gap:24px 48px;align-items:center;justify-content:space-between"><div><h2 style="font-size:clamp(28px,3cqi,38px);color:var(--deep);max-width:24ch">${fmt(b.heading)}</h2><p style="color:var(--muted);margin-top:10px">${fmt(b.text)}</p></div><div class="btns" style="margin:0">${btns}</div></div></section>`;
};

R.inquiry_form = (b) => {
  if (str(b.heading)) {
    return section(b, `<div class="wrap gate"><div><span class="eyebrow">${fmt(b.eyebrow)}</span><h2 style="font-size:clamp(28px,3cqi,40px);margin-top:10px">${fmt(b.heading)}</h2>` +
      `${str(b.text) ? `<p style="margin-top:16px;max-width:50ch">${fmt(b.text)}</p>` : ''}${dlist(b.items, 'margin-top:26px')}</div>` +
      `<div style="color:var(--ink)">${form(b)}${str(b.form_note) ? `<p style="font-size:14px;color:var(--on-dark);margin-top:10px">${fmt(b.form_note)}</p>` : ''}</div></div>`);
  }
  return section(b, `<div class="wrap gate"><div>${form(b)}</div><div class="side">${str(b.side_note) ? `<div class="note-box">${fmt(b.side_note)}</div>` : ''}</div></div>`);
};

// One contact form for the whole site: a required topic picks who it is for, and every message goes to
// the one inquiry address (ENQUIRY_EMAIL_TO) with the topic first in the subject. Keep in step with site-src/content.js.
export const CONTACT_TOPICS = ['Sales & samples', 'Technical / product questions', 'Partnerships & co-development', 'Media & press', 'Other'];

R.contact_form = (b) => {
  const selects = list(b.selects).filter((s) => str(s.label)).map((s) =>
    `<label>${fmt(s.label)}<select data-field="${attr(s.label)}">${lines(s.options).map((o) => `<option>${esc(o)}</option>`).join('')}</select></label>`).join('');
  const f = `<form class="form" data-enquiry data-context="Website inquiry"><h3>${fmt(b.form_title || 'Send us a message')}</h3>` +
    `<label>What would you like to talk about?<select name="topic" required><option value="" selected disabled>Choose a topic</option>${CONTACT_TOPICS.map((t) => `<option>${esc(t)}</option>`).join('')}</select></label>` +
    '<div class="row"><label>Name<input name="name" autocomplete="name" placeholder="Full name"></label><label>Company<input name="company" autocomplete="organization" placeholder="Company" required></label></div>' +
    '<div class="row"><label>Work email<input type="email" name="email" autocomplete="email" placeholder="name@company.com" required></label><label>Country<input name="country" autocomplete="country-name" placeholder="Country"></label></div>' +
    (selects ? `<div class="row">${selects}</div>` : '') +
    `<label>Message<textarea name="message" required placeholder="Tell us the polymer, process and application"></textarea></label><div><button class="btn btn--primary" type="submit">${fmt(b.button_label || 'Send')}</button></div><p class="status" role="status" aria-live="polite" hidden></p></form>`;
  const contacts = list(b.contacts).filter((c) => str(c.term)).map((c) => `<div><dt>${fmt(c.term)}</dt><dd>${fmt(c.text)}</dd></div>`).join('');
  // Without direct contacts the form gets the row to itself, at a readable width.
  const side = contacts ? `<div class="side"><span class="eyebrow">${fmt(b.contacts_eyebrow || 'Direct contacts')}</span><dl class="list">${contacts}</dl></div>` : '';
  return section(b, `<div class="wrap gate"${side ? '' : ' style="grid-template-columns:minmax(0,760px)"'}><div><div id="cform">${f}</div></div>${side}</div>`);
};

// ---------- news ----------
// Storyblok rich text (a "doc" tree) to HTML: paragraphs, headings, lists, quotes, links, bold/italic, images.
export function richtext(doc) {
  const marks = (text, ms) => list(ms).reduce((h, m) => {
    if (m.type === 'bold') return `<strong>${h}</strong>`;
    if (m.type === 'italic') return `<em>${h}</em>`;
    if (m.type === 'underline') return `<u>${h}</u>`;
    if (m.type === 'strike') return `<s>${h}</s>`;
    if (m.type === 'code') return `<code>${h}</code>`;
    if (m.type === 'link') {
      const a = m.attrs || {};
      const url = a.linktype === 'story' ? linkUrl({linktype: 'story', cached_url: a.href || a.story?.full_slug, story: a.story, anchor: a.anchor}) : linkUrl({linktype: a.linktype || 'url', url: a.href, email: a.href, anchor: a.anchor});
      return `<a href="${attr(url)}"${a.target === '_blank' ? ' target="_blank" rel="noopener"' : ''}>${h}</a>`;
    }
    return h;
  }, esc(text));
  const node = (n) => {
    const kids = () => list(n.content).map(node).join('');
    switch (n.type) {
      case 'doc': return kids();
      case 'paragraph': return `<p>${kids()}</p>`;
      case 'heading': return `<h${Math.min(Math.max(n.attrs?.level || 2, 2), 4)}>${kids()}</h${Math.min(Math.max(n.attrs?.level || 2, 2), 4)}>`;
      case 'bullet_list': return `<ul>${kids()}</ul>`;
      case 'ordered_list': return `<ol>${kids()}</ol>`;
      case 'list_item': return `<li>${kids()}</li>`;
      case 'blockquote': return `<blockquote>${kids()}</blockquote>`;
      case 'horizontal_rule': return '<hr>';
      case 'hard_break': return '<br>';
      case 'image': return n.attrs?.src ? `<img src="${attr(assetUrl(n.attrs.src, 1200))}" alt="${attr(n.attrs.alt)}" loading="lazy">` : '';
      case 'text': return marks(n.text, n.marks);
      default: return kids();
    }
  };
  return doc && typeof doc === 'object' ? node(doc) : paras(doc).map((p) => `<p>${fmt(p)}</p>`).join('');
}

export function formatDate(d) {
  const t = Date.parse(String(d || '').replace(' ', 'T') + (String(d || '').length <= 16 ? 'Z' : ''));
  return Number.isNaN(t) ? '' : new Date(t).toLocaleDateString('en-US', {year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC'});
}
// A card for an Article story (from the Storyblok stories list).
export function articleCard(story) {
  const c = story.content || {};
  const img = c.image?.filename ? `<img src="${attr(assetUrl(c.image, 900))}" alt="${alt(c.image)}">` : '';
  return `<a class="card card--img" href="/${attr(story.full_slug)}">${img}<div class="body">${str(c.category) ? `<span class="tag">${esc(c.category)}</span>` : ''}` +
    `<h3>${esc(c.title || story.name)}</h3>${formatDate(c.date) ? `<p style="font-size:14px;color:var(--stone)">${formatDate(c.date)}</p>` : ''}<span class="arrow">Read more</span></div></a>`;
}

// Latest news: the newest published Article stories, filled in by the Worker (data.articles).
// With no articles yet the section is left out of the page, except in the Visual Editor preview.
R.news_list = (b, data = {}) => {
  let items = list(data.articles).filter((s) => !str(b.category) || str(s.content?.category).toLowerCase() === str(b.category).toLowerCase());
  if (data.exclude) items = items.filter((s) => s.full_slug !== data.exclude);
  const count = Number(b.count) || 0;
  if (count > 0) items = items.slice(0, count);
  if (!items.length) {
    return data.draft ? section(b, `<div class="wrap">${secHead(b)}<p style="color:var(--stone)">No published articles yet. Publish an Article in the News folder and it appears here.</p></div>`) : '';
  }
  return section(b, gridWrap(b, GRID[b.columns] || GRID[3], items.map(articleCard).join('')));
};

// ---------- careers ----------
export const jobPath = (story) => '/' + str(story.full_slug).replace(/\/$/, '');
export const jobMeta = (c) => [c.department, c.location, c.employment_type].map(str).filter(Boolean);

// Open roles: the published Job stories, filled in by the Worker (data.jobs), one row per role.
// With none published, shows the "no open roles" line, so the CV line under it still makes sense.
R.job_list = (b, data = {}) => {
  const jobs = list(data.jobs);
  const rows = jobs.map((s) => {
    const c = s.content || {};
    const line = [str(c.title) || s.name, str(c.location), str(c.employment_type)].filter(Boolean).map(esc).join(' · ');
    return `<div><dt>${esc(c.department || 'Role')}</dt><dd style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap"><span>${line}</span><a class="arrow" href="${attr(jobPath(s))}">View role</a></dd></div>`;
  }).join('');
  const empty = `<p style="color:var(--muted)">${fmt(b.empty_text || 'There are no open roles right now.')}</p>`;
  return section(b, `<div class="wrap">${secHead(b)}${rows ? `<dl class="list">${rows}</dl>` : empty}${str(b.footer) ? `<p style="margin-top:24px;color:var(--muted)">${fmt(b.footer)}</p>` : ''}</div>`);
};
export const needsJobs = (blocks) => list(blocks).some((b) => b.component === 'job_list');

// Render a page's body. With draft on, each block is preceded by its Storyblok editable marker
// so the Visual Editor can outline it and open it on click. `data` carries what blocks fetched by
// the Worker need, e.g. {articles} for Latest news.
export function renderBlocks(blocks, {draft = false, data = {}} = {}) {
  return list(blocks).map((b) => {
    const render = R[b.component];
    if (!render) return '';
    return (draft && b._editable ? b._editable : '') + render(b, {...data, draft});
  }).join('');
}

export const needsArticles = (blocks) => list(blocks).some((b) => b.component === 'news_list');

export const BLOCK_TYPES = Object.keys(R);
