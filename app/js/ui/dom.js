// Tiny DOM helpers (no framework).

// Let element.append() accept nested arrays and skip null/false — the views
// build children with map() and conditionals.
if (typeof Element !== 'undefined' && !Element.prototype.__dslabAppend) {
  const nativeAppend = Element.prototype.append;
  Element.prototype.append = function (...kids) {
    nativeAppend.apply(
      this,
      kids.flat(Infinity).filter((k) => k !== null && k !== undefined && k !== false),
    );
  };
  Element.prototype.__dslabAppend = true;
}
export function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  setAttrs(el, attrs);
  append(el, kids);
  return el;
}

const SVGNS = 'http://www.w3.org/2000/svg';
export function s(tag, attrs = {}, ...kids) {
  const el = document.createElementNS(SVGNS, tag);
  setAttrs(el, attrs);
  append(el, kids);
  return el;
}

function setAttrs(el, attrs) {
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') el.setAttribute('class', Array.isArray(v) ? v.filter(Boolean).join(' ') : v);
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'html') el.innerHTML = v;
    else if (k === 'text') el.textContent = v;
    else if (v === true) el.setAttribute(k, '');
    else el.setAttribute(k, v);
  }
}

function append(el, kids) {
  for (const k of kids.flat(Infinity)) {
    if (k === null || k === undefined || k === false) continue;
    el.append(k instanceof Node ? k : document.createTextNode(String(k)));
  }
}

/**
 * Pin `el` while the page scrolls (class "fits", styled position: sticky) only while all
 * of it fits in the window; otherwise it scrolls with the page, so it never needs a
 * scrollbar of its own. Re-checked when the window or the element's content changes.
 */
export function stickyWhenFits(el, margin = 0) {
  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => update()) : null;
  const stop = () => {
    window.removeEventListener('resize', update);
    if (ro) ro.disconnect();
  };
  function update() {
    if (!el.isConnected) return stop();
    // a closed <details> shows only its summary (its hidden content can still have a layout box)
    const last = el.tagName === 'DETAILS' && !el.open ? el.querySelector('summary') : el.lastElementChild;
    if (!last) return;
    const top = el.getBoundingClientRect().top;
    const need = last.getBoundingClientRect().bottom - top + parseFloat(getComputedStyle(el).paddingBottom || 0);
    el.classList.toggle('fits', need + 2 * margin <= window.innerHeight);
  }
  window.addEventListener('resize', update);
  if (ro) ro.observe(el);
  requestAnimationFrame(update);
  return update;
}

/**
 * A button that switches between labels (▶ Play / ❚❚ Pause …) without changing
 * width: every label is stacked in the same grid cell and only one is visible,
 * so the button is always as wide as its longest label. Returns set(label).
 */
export function steadyLabel(btn, labels) {
  btn.classList.add('btn-steady');
  const spans = labels.map((l) => h('span', {}, l));
  clear(btn).append(...spans);
  return (label) => {
    spans.forEach((sp, i) => {
      const on = labels[i] === label;
      sp.classList.toggle('on', on);
      sp.setAttribute('aria-hidden', String(!on));
    });
  };
}

export function clear(el) {
  while (el.firstChild) el.removeChild(el.firstChild);
  return el;
}

export function esc(t) {
  return String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

function inline(t) {
  let x = esc(t);
  x = x.replace(/`([^`]+)`/g, '<code>$1</code>');
  x = x.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  x = x.replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>');
  return x;
}

/** Minimal markdown: paragraphs, bullet/numbered lists, tables, code fences, inline code/bold/italic. */
export function md(text, cls = 'prose') {
  const div = document.createElement('div');
  div.className = cls;
  const lines = String(text || '').split('\n');
  let html = '';
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (/^```/.test(line)) {
      const buf = [];
      i++;
      while (i < lines.length && !/^```/.test(lines[i])) buf.push(lines[i++]);
      i++;
      html += `<pre class="code">${esc(buf.join('\n'))}</pre>`;
      continue;
    }
    if (/^\|/.test(line)) {
      const rows = [];
      while (i < lines.length && /^\|/.test(lines[i])) rows.push(lines[i++]);
      const cells = rows.filter((r) => !/^\|[\s:|-]+\|$/.test(r)).map((r) => r.replace(/^\||\|$/g, '').split('|').map((c) => c.trim()));
      html += '<table><thead><tr>' + cells[0].map((c) => `<th>${inline(c)}</th>`).join('') + '</tr></thead><tbody>' + cells.slice(1).map((r) => '<tr>' + r.map((c) => `<td>${inline(c)}</td>`).join('') + '</tr>').join('') + '</tbody></table>';
      continue;
    }
    if (/^\s*[-•] /.test(line)) {
      html += '<ul>';
      while (i < lines.length && /^\s*[-•] /.test(lines[i])) html += `<li>${inline(lines[i++].replace(/^\s*[-•] /, ''))}</li>`;
      html += '</ul>';
      continue;
    }
    if (/^\s*\d+\. /.test(line)) {
      html += '<ol>';
      while (i < lines.length && /^\s*\d+\. /.test(lines[i])) html += `<li>${inline(lines[i++].replace(/^\s*\d+\. /, ''))}</li>`;
      html += '</ol>';
      continue;
    }
    if (!line.trim()) {
      i++;
      continue;
    }
    const buf = [];
    while (i < lines.length && lines[i].trim() && !/^(```|\||\s*[-•] |\s*\d+\. )/.test(lines[i])) buf.push(lines[i++]);
    html += `<p>${inline(buf.join(' '))}</p>`;
  }
  div.innerHTML = html;
  return div;
}

/** A short notification at the bottom of the window; several stack. kind: 'info' | 'ok' | 'bad'. */
export function toast(msg, ms = 2600, kind = 'info') {
  let host = document.querySelector('.toasts');
  if (!host) {
    host = h('div', { class: 'toasts', role: 'status', 'aria-live': 'polite' });
    document.body.append(host);
  }
  const t = h('div', { class: `toast ${kind}` }, msg);
  host.append(t);
  setTimeout(() => {
    t.classList.add('leaving');
    setTimeout(() => t.remove(), 200);
  }, ms);
}

/**
 * The page header every view starts with: a section label (where the page sits
 * in the navigation), the title, a one-sentence description and optional actions.
 */
export function pageHead({ eyebrow = null, title, subtitle = null, meta = null, actions = null } = {}) {
  return h(
    'header',
    { class: 'page-head' },
    h('div', { class: 'page-head-text' }, eyebrow ? h('div', { class: 'eyebrow' }, eyebrow) : null, h('h1', {}, title), subtitle ? h('p', { class: 'subtitle' }, subtitle) : null, meta ? h('p', { class: 'page-meta' }, meta) : null),
    actions ? h('div', { class: 'page-actions' }, actions) : null,
  );
}

/** A consistent "nothing here yet" message: an icon, a sentence and an optional action. */
export function emptyState(text, { icon: ico = null, action = null } = {}) {
  return h('div', { class: 'empty' }, ico, h('p', {}, text), action);
}

/**
 * On narrow screens a wide table becomes a list of cards: every cell gets the
 * text of its column header as a label (CSS: table.stack-sm). Returns the table.
 */
export function stackTable(table) {
  // a column whose heading is only for screen readers (an action column) gets no visible label
  const heads = [...table.querySelectorAll('thead th')].map((th) => (th.querySelector('.sr-only') ? '' : th.textContent.trim()));
  for (const tr of table.querySelectorAll('tbody tr')) [...tr.children].forEach((cell, i) => heads[i] && cell.setAttribute('data-label', heads[i]));
  table.classList.add('stack-sm');
  return table;
}

let dialogSeq = 0;
/**
 * An accessible confirmation dialog (a modal <dialog>): focus moves into it and
 * returns afterwards, Escape cancels. Resolves to true when confirmed. For a
 * destructive action (danger) the Cancel button has the initial focus.
 */
export function confirmDialog({ title, message = '', confirm = 'Confirm', cancel = 'Cancel', danger = false } = {}) {
  return new Promise((resolve) => {
    const id = `dlg${++dialogSeq}`;
    const prev = document.activeElement;
    const ok = h('button', { class: `btn ${danger ? 'danger-solid' : 'primary'}`, value: 'confirm', 'data-confirm': '' }, confirm);
    const no = h('button', { class: 'btn', value: 'cancel' }, cancel);
    const dlg = h(
      'dialog',
      { class: 'dialog', 'aria-labelledby': `${id}-t`, 'aria-describedby': message ? `${id}-m` : null },
      h('form', { method: 'dialog' }, h('h2', { id: `${id}-t` }, title), message ? h('p', { id: `${id}-m` }, message) : null, h('div', { class: 'dialog-actions' }, no, ok)),
    );
    dlg.addEventListener('close', () => {
      dlg.remove();
      if (prev && typeof prev.focus === 'function' && document.contains(prev)) prev.focus();
      resolve(dlg.returnValue === 'confirm');
    });
    // a click on the backdrop (outside the box) cancels
    dlg.addEventListener('click', (e) => {
      if (e.target === dlg) dlg.close('cancel');
    });
    document.body.append(dlg);
    if (typeof dlg.showModal === 'function') dlg.showModal();
    else dlg.setAttribute('open', '');
    (danger ? no : ok).focus();
  });
}

export function download(filename, text, type = 'application/json') {
  const blob = new Blob([text], { type });
  const a = h('a', { href: URL.createObjectURL(blob), download: filename });
  document.body.append(a);
  a.click();
  setTimeout(() => {
    URL.revokeObjectURL(a.href);
    a.remove();
  }, 100);
}

export function pill(text, cls = '') {
  return h('span', { class: `pill ${cls}` }, text);
}


