(() => {
  'use strict';
  const root = document.documentElement;
  const lang = document.getElementById('lang');
  const theme = document.getElementById('theme');
  const copy = document.getElementById('copy');
  const bib = document.getElementById('bib');
  const strings = [];
  let resetCopy;

  function readPreference(key) {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  }

  function savePreference(key, value) {
    try {
      localStorage.setItem(key, value);
    } catch {
      /* Private browsing */
    }
  }

  for (const [attribute, target] of [
    ['data-zh', 'textContent'],
    ['data-alt-zh', 'alt'],
    ['data-label-zh', 'aria-label'],
  ]) {
    document.querySelectorAll('[' + attribute + ']').forEach((element) => {
      const en = target === 'textContent' ? element.textContent : element.getAttribute(target);
      const zh = element.getAttribute(attribute);
      strings.push((chinese) => {
        const value = chinese ? zh : en;
        if (target === 'textContent') element.textContent = value;
        else element.setAttribute(target, value);
      });
    });
  }

  function setLanguage(chinese) {
    clearTimeout(resetCopy);
    root.lang = chinese ? 'zh-CN' : 'en';
    lang.querySelector('span').textContent = chinese ? 'EN' : '中文';
    lang.setAttribute('aria-label', chinese ? '切换为英语' : 'Switch to Chinese');
    strings.forEach((update) => update(chinese));
  }

  function setTheme(dark) {
    root.dataset.theme = dark ? 'dark' : 'light';
    theme.setAttribute('aria-pressed', String(dark));
  }

  setTheme(readPreference('theme') === 'dark');
  setLanguage(/^zh/i.test(readPreference('lang') || ''));
  theme.addEventListener('click', () => {
    setTheme(root.dataset.theme !== 'dark');
    savePreference('theme', root.dataset.theme);
  });
  lang.addEventListener('click', () => {
    setLanguage(root.lang === 'en');
    savePreference('lang', root.lang === 'en' ? 'en' : 'zh');
  });

  copy.addEventListener('click', async () => {
    clearTimeout(resetCopy);
    try {
      await navigator.clipboard.writeText(bib.textContent);
      copy.textContent = root.lang === 'en' ? 'Copied' : '已复制';
    } catch {
      const range = document.createRange();
      range.selectNodeContents(bib);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      copy.textContent = root.lang === 'en' ? 'Selected · Copy manually' : '已选中，请手动复制';
    }
    resetCopy = setTimeout(() => {
      copy.textContent = root.lang === 'en' ? 'Copy BibTeX' : '复制 BibTeX';
    }, 2400);
  });

  // Wireframe concept illustration for PhysFlowNet.
  const manifold = document.getElementById('manifold');
  if (!manifold) return;
  function plot(samples, point, stroke, width, opacity) {
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    let d = '';
    for (let i = 0; i < samples; i++) {
      const [x, y] = point(i / (samples - 1), i);
      d += (i ? 'L' : 'M') + x.toFixed(2) + ' ' + y.toFixed(2);
    }
    path.setAttribute('d', d);
    path.setAttribute('stroke', stroke);
    path.setAttribute('stroke-width', width);
    path.setAttribute('opacity', opacity);
    manifold.appendChild(path);
  }
  function surface(u, row) {
    const y = 50 + row * 13 + 28 * Math.sin(u * 3.8 + row * 0.27) - 25 * Math.sin(u * 6.2 + row * 0.2);
    return [75 + u * 365, y];
  }
  for (let row = 0; row < 8; row++) {
    plot(70, (u) => surface(u, row), '#19191c', 1.1, 0.55);
  }
  for (let col = 0; col < 14; col++) {
    plot(8, (_, row) => surface(col / 13, row), '#202025', 0.9, 0.55);
  }
  ['#ee0022', '#0a0a0c', '#ff0044', '#4a4a4d'].forEach((color, j) => {
    plot(50, (u) => [70 + u * 377, 160 - 95 * u + 20 * Math.sin(u * 5 + j) + j * 8], color, 2, 0.9);
  });
})();
