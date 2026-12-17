/* ==========================================================================
   AMAL // MEMORY PROTOCOL — live world
   · Real Bengaluru weather (Open-Meteo, no key): shown in the HUD clock; if
     it is raining there, it rains over the hero too, and the score hears it
   · Night in Bengaluru cools the hero light
   · Keyboard map (press ?) and M for the mixer
   ========================================================================== */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  const WMO = [
    [[0], 'Clear', '☀'], [[1], 'Mostly clear', '☀'], [[2], 'Partly cloudy', '◐'], [[3], 'Overcast', '☁'],
    [[45, 48], 'Fog', '≋'], [[51, 53, 55, 56, 57], 'Drizzle', '☂'], [[61, 63, 65, 66, 67], 'Rain', '☂'],
    [[71, 73, 75, 77, 85, 86], 'Snow', '❄'], [[80, 81, 82], 'Showers', '☂'], [[95, 96, 99], 'Thunderstorm', 'ϟ'],
  ];
  const describe = code => { const w = WMO.find(([c]) => c.includes(code)); return w ? { label: w[1], icon: w[2] } : { label: 'Unknown', icon: '·' }; };

  let started = false;
  function start() {
    if (started) return; started = true;
    const A = window.AKT || {};
    const CFG = window.PORTFOLIO || {};
    const reduced = A.reduced ?? matchMedia('(prefers-reduced-motion: reduce)').matches;
    const W = CFG.weather || { lat: 12.9716, lon: 77.5946 };

    /* ---------------------------------------------------------- weather */
    const clock = $('.hud-clock');
    const wxEl = document.createElement('span');
    wxEl.className = 'clock-wx'; wxEl.id = 'clockWx'; wxEl.hidden = true;
    clock?.appendChild(wxEl);

    async function weather() {
      const KEY = 'akt-wx-v1';
      try { const c = JSON.parse(sessionStorage.getItem(KEY)); if (c && Date.now() - c.t < 20 * 60e3) return c.d; } catch (_) { /* ignore */ }
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${W.lat}&longitude=${W.lon}&current=temperature_2m,weather_code,is_day,wind_speed_10m&timezone=auto`;
      const r = await fetch(url); if (!r.ok) throw new Error(String(r.status));
      const j = await r.json();
      const d = { temp: Math.round(j.current.temperature_2m), code: j.current.weather_code, day: !!j.current.is_day, wind: Math.round(j.current.wind_speed_10m) };
      try { sessionStorage.setItem(KEY, JSON.stringify({ t: Date.now(), d })); } catch (_) { /* ignore */ }
      return d;
    }
    weather().then(d => {
      const w = describe(d.code);
      if (!d.day && d.code <= 2) w.icon = '☾';
      const rain = (d.code >= 51 && d.code <= 67) || (d.code >= 80 && d.code <= 82) || d.code >= 95;
      const storm = d.code >= 95;
      A.weather = { ...d, ...w, rain, storm };
      wxEl.hidden = false;
      wxEl.innerHTML = `<i aria-hidden="true">${w.icon}</i>${d.temp}°<span>${w.label}</span>`;
      wxEl.title = `Live in Bengaluru: ${w.label}, ${d.temp}°C, wind ${d.wind} km/h`;
      document.documentElement.classList.toggle('blr-night', !d.day);
      document.documentElement.classList.toggle('blr-rain', rain);
      dispatchEvent(new CustomEvent('akt:weather', { detail: A.weather }));
      if (rain && !reduced) heroRain(storm);
    }).catch(() => { /* offline: no weather, nothing breaks */ });

    /* rain over the hero when it really rains in Bengaluru */
    function heroRain(storm) {
      const hero = $('.hero'); if (!hero) return;
      const cv = document.createElement('canvas');
      cv.className = 'hero-rain'; cv.setAttribute('aria-hidden', 'true');
      hero.appendChild(cv);
      const flash = document.createElement('div'); flash.className = 'hero-flash'; flash.setAttribute('aria-hidden', 'true'); hero.appendChild(flash);
      const g = cv.getContext('2d');
      let w = 0, h = 0, drops = [], vis = true, raf = 0, nextBolt = performance.now() + 4000;
      function size() {
        const d = Math.min(devicePixelRatio || 1, 1.5);
        w = cv.clientWidth; h = cv.clientHeight; cv.width = w * d; cv.height = h * d; g.setTransform(d, 0, 0, d, 0, 0);
        drops = Array.from({ length: Math.round(clamp(w * h / 11000, 50, 170)) }, () => ({ x: Math.random() * w, y: Math.random() * h, l: 8 + Math.random() * 18, v: 8 + Math.random() * 9 }));
      }
      function frame(t) {
        raf = vis && !document.hidden ? requestAnimationFrame(frame) : 0;
        g.clearRect(0, 0, w, h);
        for (let band = 0; band < 3; band++) {
          g.strokeStyle = `rgba(200,210,230,${0.07 + band * 0.06})`; g.lineWidth = 1; g.beginPath();
          for (let k = band; k < drops.length; k += 3) {
            const d = drops[k]; d.y += d.v; d.x -= d.v * 0.15;
            if (d.y > h) { d.y = -d.l; d.x = Math.random() * (w + 60); }
            g.moveTo(d.x, d.y); g.lineTo(d.x + d.l * 0.15, d.y - d.l);
          }
          g.stroke();
        }
        if (storm && t > nextBolt) {
          nextBolt = t + 7000 + Math.random() * 10000;
          flash.classList.remove('on'); void flash.offsetWidth; flash.classList.add('on');
          A.Sound?.thunder?.();
        }
      }
      size(); addEventListener('resize', size);
      new IntersectionObserver(([en]) => { vis = en.isIntersecting; if (vis && !raf) raf = requestAnimationFrame(frame); }).observe(hero);
      document.addEventListener('visibilitychange', () => { if (!document.hidden && vis && !raf) raf = requestAnimationFrame(frame); });
    }

    /* ---------------------------------------------------------- keyboard map */
    const KEYS = [
      ['E', 'Eagle Vision', 'tap to toggle, hold to peek'],
      ['Q', 'Weapon wheel', 'hold, aim, release to fast travel'],
      ['V', 'Quick view', 'the whole portfolio on one page'],
      ['J', 'Journal', 'feats, feathers, best scores'],
      ['F', 'Free roam', 'walk the night market yourself (in The Streets)'],
      ['B', 'Aeris', 'send the wisp home, or call her back'],
      ['/', 'Animus console', 'type help'],
      ['P', 'Photo mode', '0–4 lenses, G grid'],
      ['M', 'Sound mixer', 'score, ambience, effects'],
      ['Space', 'Training Grounds', 'start the trial'],
      ['?', 'This map', ''],
      ['Esc', 'Close', 'any panel'],
      ['↑↑↓↓', '…', 'the old ways'],
    ];
    const map = document.createElement('div');
    map.className = 'keymap'; map.hidden = true; map.dataset.noslash = '';
    map.setAttribute('role', 'dialog'); map.setAttribute('aria-modal', 'true'); map.setAttribute('aria-label', 'Keyboard controls');
    map.innerHTML = `<div class="keymap-card"><p class="kicker">Controls</p><h2>The <span class="gold">Codex</span> of keys</h2>
      <ul>${KEYS.map(([k, t, d]) => `<li><kbd>${k}</kbd><b>${t}</b><small>${d}</small></li>`).join('')}</ul>
      <button type="button" class="keymap-x">Close <kbd>Esc</kbd></button></div>`;
    document.body.appendChild(map);
    let lastFocus = null;
    const openMap = () => {
      lastFocus = document.activeElement; map.hidden = false; requestAnimationFrame(() => map.classList.add('on'));
      A.lenis?.()?.stop(); $('.keymap-x', map).focus(); A.Sound?.select?.();
    };
    const closeMap = () => { map.classList.remove('on'); A.lenis?.()?.start(); setTimeout(() => { map.hidden = true; lastFocus?.focus?.(); }, 250); };
    A.openKeymap = openMap;
    map.addEventListener('click', e => { if (e.target === map || e.target.closest('.keymap-x')) closeMap(); });
    addEventListener('keydown', e => {
      if (document.body.classList.contains('is-booting') || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      if (/input|textarea|select/i.test(document.activeElement?.tagName)) return;
      if (!map.hidden) { if (e.key === 'Escape' || e.key === '?') { e.preventDefault(); closeMap(); } return; }
      if ($('.modal:not([hidden])')) return;
      if (e.key === '?') { e.preventDefault(); openMap(); }
      else if (e.key.toLowerCase() === 'm') { if (!A.Sound?.on) A.Sound?.set(true); A.openMixer?.(); }
    });
  }

  if (window.AKT) start();
  else addEventListener('akt:ready', start, { once: true });
  addEventListener('load', () => setTimeout(start, 0), { once: true });
})();
