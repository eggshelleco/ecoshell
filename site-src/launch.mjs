// Launch clean-up: strips draft markers so the public build shows no yellow placeholders.
// Run the build with SHOW_DRAFTS=1 to keep them visible while writing copy.
//
// What it removes from the generated HTML:
// - flag badges (<span class="flag">) and anything marked data-draft
// - table columns where every cell is a placeholder, then rows that still hold one
// - paragraphs, list items, badges, stats and dl rows whose text is only a placeholder
// - " · [version]" style suffixes inside text
// - cards that still hold a placeholder, and notes to the team (INTERNAL)
// - containers and sections left empty by the above, and in-page links to removed sections
// A placeholder is text in [square brackets] or a <span class="ph">.

const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);
const RAW = new Set(['script', 'style']);

function parse(html) {
  const root = {tag: '#root', kids: []};
  const stack = [root];
  const re = /<!--[\s\S]*?-->|<!doctype[^>]*>|<\/([a-zA-Z][\w-]*)\s*>|<([a-zA-Z][\w-]*)((?:[^>"']|"[^"]*"|'[^']*')*)>/gi;
  let last = 0, m;
  const text = (t) => { if (t) stack[stack.length - 1].kids.push({text: t}); };
  while ((m = re.exec(html))) {
    text(html.slice(last, m.index));
    last = re.lastIndex;
    const top = stack[stack.length - 1];
    if (m[1]) {
      const t = m[1].toLowerCase();
      for (let i = stack.length - 1; i > 0; i--) if (stack[i].tag === t) { stack.length = i; break; }
    } else if (m[2]) {
      const t = m[2].toLowerCase();
      const node = {tag: t, open: m[0], attrs: m[3], kids: [], parent: top};
      top.kids.push(node);
      if (RAW.has(t)) {
        const end = html.toLowerCase().indexOf(`</${t}`, last);
        node.kids.push({text: html.slice(last, end)});
        const close = html.indexOf('>', end) + 1;
        last = re.lastIndex = close;
      } else if (!VOID.has(t) && !m[0].endsWith('/>')) stack.push(node);
      else node.void = true;
    } else top.kids.push({text: m[0]});
  }
  text(html.slice(last));
  return root;
}

function serialize(n) {
  if (n.text !== undefined) return n.text;
  const inner = n.kids.map(serialize).join('');
  if (n.tag === '#root') return inner;
  return n.void ? n.open : `${n.open}${inner}</${n.tag}>`;
}

const cls = (n) => (/\bclass="([^"]*)"/.exec(n.attrs || '')?.[1] || '').split(/\s+/);
const has = (n, c) => n.tag && cls(n).includes(c);
const textOf = (n) => n.text !== undefined ? n.text : RAW.has(n.tag) || n.tag === 'svg' ? '' : n.kids.map(textOf).join('');
const PH = /\[[^\[\]]{0,200}(?:\[[^\]]*\][^\[\]]*)*\]/g;
const PH1 = new RegExp(PH.source);
const isPh = (n) => n.tag === 'span' && has(n, 'ph');
const hasPh = (n) => PH1.test(textOf(n)) || walk(n).some(isPh);
// "Only placeholder": nothing meaningful left once placeholders are taken out.
const onlyPh = (n) => hasPh(n) && !/[A-Za-z0-9]{2,}/.test(textOf(n).replace(PH, '').replace(/kg/g, ''));
function walk(n, out = []) { for (const k of n.kids || []) if (k.tag) { out.push(k); walk(k, out); } return out; }
function remove(n) { const p = n.parent; if (p) p.kids = p.kids.filter((k) => k !== n); n.parent = null; }
const elKids = (n) => n.kids.filter((k) => k.tag);

function cleanTables(root) {
  for (const table of walk(root).filter((n) => n.tag === 'table')) {
    const rows = walk(table).filter((n) => n.tag === 'tr');
    const body = rows.filter((r) => r.parent.tag !== 'thead');
    const width = Math.max(...rows.map((r) => elKids(r).length));
    for (let c = width - 1; c > 0; c--) {
      const cells = body.map((r) => elKids(r)[c]).filter(Boolean);
      if (cells.length && cells.every(onlyPh)) for (const r of rows) { const cell = elKids(r)[c]; if (cell) remove(cell); }
    }
    for (const r of body) if (elKids(r).some((cell) => cell.tag === 'td' && hasPh(cell))) remove(r);
    if (!walk(table).some((n) => n.tag === 'tr' && n.parent.tag !== 'thead')) {
      const wrap = has(table.parent, 'table-wrap') ? table.parent : table;
      remove(wrap);
    }
  }
}

// Elements that are dropped whole when a placeholder is their only content.
const UNIT = (n) => ['p', 'li', 'h3', 'h4'].includes(n.tag) || has(n, 'badge') || has(n, 'stat') || has(n, 'card');

function cleanBlocks(root) {
  for (const n of walk(root)) {
    if (!n.parent) continue;
    // dl rows: <div><dt/><dd/></div>
    if (n.tag === 'dd' && hasPh(n)) { remove(n.parent.tag === 'div' ? n.parent : n); continue; }
    if (n.tag === 'div' && has(n.parent, 'readout') && hasPh(n)) { remove(n); continue; }
    if (has(n, 'badge') || has(n, 'stat')) { if (hasPh(n)) remove(n); continue; }
    if (n.tag === 'small' && onlyPh(n)) { remove(n); continue; }
    // Example cards (with a picture) that still hold a placeholder are stand-ins: drop them whole.
    if (has(n, 'card') && hasPh(n) && walk(n).some((k) => k.tag === 'img')) { remove(n); continue; }
    if (UNIT(n) && onlyPh(n)) remove(n);
  }
  // Placeholders left inside real sentences: drop the bracket and a separator in front of it.
  for (const n of walk(root)) {
    for (const k of [...n.kids]) if (isPh(k)) remove(k);
    let cut = false;
    for (const k of n.kids) if (k.text !== undefined && !RAW.has(n.tag)) {
      // " · [version]" style suffixes go; any other sentence still holding a placeholder goes whole.
      const t = k.text.replace(/\s*[·,]\s*\[[^\]<]{0,120}\]/g, '').replace(/[^.!?\n]*\[[^\]<]{0,120}\][^.!?\n]*(?:[.!?]|$)\s*/g, '');
      if (t !== k.text) { k.text = t; cut = true; }
    }
    // A paragraph or list item that held nothing but those sentences goes too.
    if (cut && n.parent && ['p', 'li', 'h3', 'h4', 'small'].includes(n.tag) && !/[A-Za-z0-9]/.test(textOf(n))) remove(n);
  }
}

const CONTAINERS = ['grid', 'list', 'chips', 'gallery'];
function cleanEmpty(root) {
  let changed = true;
  while (changed) {
    changed = false;
    for (const n of walk(root)) {
      if (!n.parent) continue;
      const container = CONTAINERS.some((c) => has(n, c)) || ['ul', 'ol', 'dl', 'tbody'].includes(n.tag);
      if (container && !elKids(n).length) { remove(n); changed = true; continue; }
      if (has(n, 'card') && !textOf(n).trim()) { remove(n); changed = true; continue; }
      if (n.tag === 'section') {
        // A section left with only its heading (and maybe a lone link) has nothing to show.
        const head = walk(n).filter((k) => has(k, 'sec-head') || has(k, 'eyebrow') || /^h[12]$/.test(k.tag) || (k.tag === 'a' && (has(k, 'arrow') || has(k, 'btn'))));
        const rest = head.reduce((t, k) => t.replace(textOf(k), ''), textOf(n));
        if (head.length && !/[A-Za-z0-9]{2,}/.test(rest) && !walk(n).some((k) => ['img', 'video', 'form', 'table', 'input'].includes(k.tag))) { remove(n); changed = true; continue; }
      }
      if (n.tag === 'section' && has(n, 'sec')) {
        // A section that is now only its heading block has nothing to show.
        const wrap = elKids(n).find((k) => has(k, 'wrap'));
        const body = wrap ? elKids(wrap) : [];
        if (wrap && body.length && body.every((k) => has(k, 'sec-head'))) { remove(n); changed = true; }
      }
    }
  }
}

function dropDeadAnchors(root) {
  const ids = new Set(walk(root).map((n) => /\bid="([^"]+)"/.exec(n.attrs || '')?.[1]).filter(Boolean));
  for (const a of walk(root).filter((n) => n.tag === 'a')) {
    const h = /\bhref="#([^"]+)"/.exec(a.attrs)?.[1];
    if (h && !ids.has(h) && has(a.parent, 'wrap') && has(a.parent.parent, 'ptabs')) remove(a);
  }
}

// Notes to the team that were written into the copy. The paragraph or note box holding one is dropped.
const INTERNAL = /Process steps to confirm|to be supplied|appear with permission|appear only with each client|Figures shown are placeholders|copy is limited to protecting the article|need test data before publishing|Each badge links to the certificate|Show only credentials that apply|claims must name the standard/i;
const NOTE = (n) => ['p', 'small'].includes(n.tag) || has(n, 'note-box');

function cleanNotes(root) {
  for (const n of walk(root)) if (n.parent && NOTE(n) && INTERNAL.test(textOf(n))) remove(n);
}

// Chip groups drawn dashed are "not yet" items (e.g. applications pending EPA registration).
function cleanPending(root) {
  for (const n of walk(root)) {
    if (!n.parent || !has(n, 'chips') || !elKids(n).length) continue;
    if (elKids(n).every((k) => /border-style:\s*dashed/.test(k.attrs || ''))) remove(has(n.parent, 'wrap') ? n : n.parent);
  }
}

export function launchClean(html) {
  // Inline placeholder spans become plain [text] so sentence-level clean-up sees them.
  html = html.replace(/<span class="ph">([^<]*)<\/span>/g, '$1');
  const root = parse(html);
  cleanPending(root);
  // Buttons and links with nowhere to go (e.g. "Buy retail", LinkedIn with no profile set).
  for (const n of walk(root)) if (n.parent && n.tag === 'a' && !/\s(href|data-go|data-[a-z-]+)=/.test(n.attrs || '')) remove(n);
  cleanNotes(root);
  for (const n of walk(root)) if (n.parent && (/\sdata-draft\b/.test(n.attrs) || (n.tag === 'span' && has(n, 'flag')))) remove(n);
  cleanTables(root);
  cleanBlocks(root);
  cleanEmpty(root);
  dropDeadAnchors(root);
  return serialize(root);
}
