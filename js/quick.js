/* ==========================================================================
   AMAL // MEMORY PROTOCOL — Quick view
   The whole portfolio on one screen for visitors in a hurry: who, where,
   education, skills and projects, with print and GitHub buttons and jump
   links into the chapters. Opens from the HUD or with the V key.
   ========================================================================== */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  let started = false;
  function start() {
    if (started) return; started = true;
    const A = window.AKT || {}, CFG = window.PORTFOLIO || {};
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const id = CFG.identity || {}, gh = CFG.links?.github || 'https://github.com/AerisWispX';
    const JUMPS = [['streets', 'Walk the projects'], ['kerala', 'Fly over Kerala'], ['helm', 'Naval battle'], ['vault', 'All repos'], ['contact', 'Contact']];
    const el = document.createElement('div');
    el.className = 'quick'; el.hidden = true;
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'quickTitle');
    el.innerHTML = `
      <div class="quick-card">
        <button class="quick-x" type="button" aria-label="Close quick view">✕</button>
        <header class="quick-head">
          <p class="quick-k">Quick view · the whole memory on one page</p>
          <h2 id="quickTitle">${esc(id.name)}</h2>
          <p class="quick-role">${esc(id.role)}</p>
          <p class="quick-meta">${esc(id.city)} · from ${esc(id.origin)}${CFG.status?.available ? ` · <b>${esc(CFG.status.label)}</b>` : ''}</p>
        </header>
        <div class="quick-grid">
          <div class="quick-col">
            <section><h3>Education</h3><ul class="quick-edu">${(CFG.education || []).map(e => `<li><span>${esc(e.when)}</span><b>${esc(e.title)}</b><i>${esc(e.place)}</i></li>`).join('')}</ul></section>
            <section><h3>Arsenal</h3><p class="quick-tags">${(CFG.arsenal || []).map(t => `<span>${esc(t)}</span>`).join('')}</p></section>
          </div>
          <section><h3>Projects</h3><ul class="quick-proj">${(CFG.projects || []).map(p => `<li><a href="${esc(gh)}/${esc(p.repo)}" target="_blank" rel="noreferrer noopener"><b>${esc(p.name)}</b><span>${esc(p.blurb)}</span><i>${esc(p.stack)}</i></a></li>`).join('')}</ul></section>
        </div>
        <nav class="quick-jumps" aria-label="Jump into a chapter">${JUMPS.filter(([s]) => document.getElementById(s)).map(([s, l]) => `<a href="#${s}" data-jump="${s}">${esc(l)} →</a>`).join('')}</nav>
        <footer class="quick-foot">
          <a class="quick-btn" href="${esc(gh)}" target="_blank" rel="noreferrer noopener">GitHub ↗</a>
          <button class="quick-btn" type="button" data-print>Print the dossier</button>
          <span class="quick-hint">Press <kbd>V</kbd> anywhere to open this, <kbd>Esc</kbd> to close.</span>
        </footer>
      </div>`;
    document.body.appendChild(el);
    let lastFocus = null;
    const open = () => { if (!el.hidden) return; lastFocus = document.activeElement; el.hidden = false; A.lenis?.()?.stop?.(); requestAnimationFrame(() => el.classList.add('on')); $('.quick-x', el).focus(); A.sfx?.('page'); };
    const close = () => { if (el.hidden) return; el.classList.remove('on'); A.lenis?.()?.start?.(); setTimeout(() => { el.hidden = true; }, 260); lastFocus?.focus?.(); };
    A.openQuick = open;
    $('#quickBtn')?.addEventListener('click', open);
    $('.quick-x', el).addEventListener('click', close);
    el.addEventListener('click', e => { if (e.target === el) close(); });
    $('[data-print]', el).addEventListener('click', () => { close(); setTimeout(() => A.printDossier?.(), 300); });
    el.querySelectorAll('[data-jump]').forEach(a => a.addEventListener('click', e => {
      e.preventDefault(); const id = a.dataset.jump; close();
      setTimeout(() => (A.fastTravel ? A.fastTravel(id, a.textContent.replace(' →', '')) : A.lenis?.()?.scrollTo?.('#' + id)), 280);
    }));
    addEventListener('keydown', e => {
      if (e.target.closest?.('input, textarea, [contenteditable]') || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'Escape' && !el.hidden) { close(); e.stopPropagation(); return; }
      if (e.key.toLowerCase() === 'v' && !document.querySelector('.streets.roaming')) { el.hidden ? open() : close(); }
      if (!el.hidden && e.key === 'Tab') {
        const f = [...el.querySelectorAll('a, button')]; const i = f.indexOf(document.activeElement);
        if (e.shiftKey && i <= 0) { f[f.length - 1].focus(); e.preventDefault(); } else if (!e.shiftKey && i === f.length - 1) { f[0].focus(); e.preventDefault(); }
      }
    }, true);
  }
  if (window.AKT) start();
  else addEventListener('akt:ready', start, { once: true });
  addEventListener('load', () => setTimeout(start, 0), { once: true });
})();
