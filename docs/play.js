// Lamps that add up to a number, and sometimes to a letter. Nothing is stored and nothing leaves the page.
const root = document.querySelector('[data-play]');
const lamps = [...root.querySelectorAll('[data-value]')];
const lit = (lamp) => lamp.getAttribute('aria-pressed') === 'true';
const letter = root.querySelector('[data-char]');
root.querySelector('[data-hint]').hidden = false;
lamps.forEach((lamp) => lamp.addEventListener('click', () => {
  lamp.setAttribute('aria-pressed', String(!lit(lamp)));
  const n = lamps.reduce((sum, l) => sum + (lit(l) ? Number(l.dataset.value) : 0), 0);
  root.querySelector('[data-number]').textContent = n;
  // 33 to 126 are the visible characters of the ASCII table.
  if (letter) letter.textContent = n > 32 && n < 127 ? String.fromCharCode(n) : '·';
}));
