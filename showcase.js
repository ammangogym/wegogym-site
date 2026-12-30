{
const SPEED = 24; // px a second
const wide = matchMedia('(min-width: 1200px)'), calm = matchMedia('(prefers-reduced-motion: reduce)');
const box = document.querySelector('.c'), list = box.querySelector('.c-events ul');

// Next date for each event, written as on the events page ("Thu 31 Dec, 7am"), soonest first
const pad = (n) => String(n).padStart(2, '0'), iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const next = (rules) => {
  const now = new Date(), out = [];
  for (let i = 0; i < 60 && !out.length; i++) for (const r of rules) {
    const [h, m] = r.time.split(':'), d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i, h, m);
    if (d.getDay() === r.weekday && d > now && !(r.paused || []).some((p) => iso(d) >= p.from && iso(d) <= p.to)) out.push(d);
  }
  return out.sort((a, b) => a - b)[0];
};
[...list.children].map((li) => [li, next(JSON.parse(li.dataset.rules))]).sort((a, b) => (a[1] || 9e15) - (b[1] || 9e15)).forEach(([li, d]) => {
  if (d) li.querySelector('.c-time').textContent = `${d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }).replace(',', '')}, ${d.getHours() % 12 || 12}${d.getMinutes() ? ':' + pad(d.getMinutes()) : ''}${d.getHours() < 12 ? 'am' : 'pm'}`;
  list.append(li);
});

// Two real scrolling boxes that also move themselves. A copy of each list follows the first, so they go round without a jump.
const button = box.querySelector('.c-pause');
let still = false, stop = () => {};
button.addEventListener('click', () => { still = !still; box.classList.toggle('is-still', still); button.setAttribute('aria-label', still ? 'Play the moving cards' : 'Pause the moving cards'); });

function start() {
  stop();
  const down = wide.matches, prop = down ? 'scrollTop' : 'scrollLeft', from = down ? 'offsetTop' : 'offsetLeft', ends = new AbortController();
  const lanes = [...box.querySelectorAll('.c-group')].map((group) => {
    const ul = group.querySelector('ul'), el = down ? group : ul, first = ul.children[0], count = ul.children.length;
    const originals = [...ul.children], copies = [];
    const loop = () => copies[0][from] - first[from];
    const addCopy = () => originals.forEach((k) => { const c = k.cloneNode(true); c.setAttribute('aria-hidden', 'true'); c.querySelectorAll('a').forEach((a) => { a.tabIndex = -1; }); ul.append(c); copies.push(c); });
    addCopy(); if (!down) for (let n = Math.ceil(ul.clientWidth / loop()); n >= 0; n--) addCopy(); // rows start one round in, so they swipe both ways
    el.addEventListener('wheel', (e) => { if (down && e.deltaY < 0 && el[prop] + e.deltaY <= 0) el[prop] += loop(); }, { signal: ends.signal, passive: true }); // scrolling up past the start carries on round
    const lane = { el, loop, copies, card: () => loop() / count, at: el[prop], hover: false, focus: false, touch: 0 };
    // Hover, keyboard focus and touch hold this column only; the other keeps moving
    const on = (type, fn) => group.addEventListener(type, fn, { signal: ends.signal, passive: true });
    on('pointerenter', (e) => { lane.hover = e.pointerType === 'mouse'; });
    on('pointerleave', () => { lane.hover = false; });
    on('focusin', (e) => { lane.focus = e.target.matches(':focus-visible'); });
    on('focusout', () => { lane.focus = false; });
    on('touchstart', () => { lane.touch = Infinity; });
    for (const t of ['touchend', 'touchcancel']) on(t, () => { lane.touch = performance.now() + 2500; });
    return lane;
  });
  const [events, books] = lanes;
  if (!down) events.at = events.el[prop] = events.loop();
  books.at = books.el[prop] = books.loop() * (down ? 1 : 2) - books.card() / 2; // bookings sit half a card off from events
  let last = performance.now(), id;
  const frame = (t) => {
    const dt = Math.min(t - last, 50), go = (l) => !still && !l.hover && !l.focus && !calm.matches && t > l.touch; last = t;
    for (const l of lanes) {
      if (!go(l) || Math.abs(l.el[prop] - l.at) > 2) l.at = l.el[prop]; // held or scrolled by the visitor: follow them, never pull back
      if (go(l)) {
        // After one column has been held or scrolled, bookings run a little faster or slower until they are half a card off again
        const card = l.card(), off = (((events.at + card / 2 - books.at) % card) + card) % card;
        l.at += SPEED * (l === books && go(events) && off > 1 && off < card - 1 ? (off < card / 2 ? 1.7 : .3) : 1) * dt / 1000;
      }
      // Rows jump round only while they move themselves, so a swipe is never cut short
      if (down) { if (l.at >= l.loop()) l.at -= l.loop(); } else if (go(l)) { if (l.at >= 2 * l.loop()) l.at -= l.loop(); else if (l.at < l.loop()) l.at += l.loop(); }
      if (Math.abs(l.el[prop] - l.at) > .01) l.el[prop] = l.at;
    }
    id = requestAnimationFrame(frame);
  };
  id = requestAnimationFrame(frame);
  stop = () => { cancelAnimationFrame(id); ends.abort(); lanes.forEach((l) => l.copies.forEach((c) => c.remove())); };
}
wide.addEventListener('change', start); start();
}
