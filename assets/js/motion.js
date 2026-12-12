(() => {
  'use strict';
  const $ = (s) => document.querySelector(s);
  const viewer = $('#viewer');
  const c = $('#motion'),
    ctx = c.getContext('2d');
  let frame = 0,
    playing = !matchMedia('(prefers-reduced-motion: reduce)').matches,
    W = 0,
    H = 0;
  function resize() {
    let r = c.getBoundingClientRect(),
      dpi = Math.min(devicePixelRatio || 1, 2);
    W = r.width;
    H = r.height;
    c.width = Math.round(W * dpi);
    c.height = Math.round(H * dpi);
    ctx.setTransform(dpi, 0, 0, dpi, 0, 0);
    draw();
  }
  function pose(t) {
    let phase = (t / 240) * Math.PI * 6,
      amp = t < 96 ? 1 : t < 168 ? 0.45 : 0.75,
      s = Math.sin(phase) * amp,
      k = Math.cos(phase) * amp,
      reach = t >= 168 ? Math.sin(((t - 168) / 72) * Math.PI) : 0;
    return [
      [0, -86],
      [0, -64],
      [-20, -54],
      [20, -54],
      [-28 + s * 12, -25 - reach * 20],
      [28 - s * 12, -25 - reach * 20],
      [-30 + s * 23, 1 - reach * 44],
      [30 - s * 23, 1 - reach * 44],
      [0, -15],
      [-12, 0],
      [12, 0],
      [-12 + s * 20, 38],
      [12 - s * 20, 38],
      [-12 + s * 30, 76 - Math.max(0, k) * 11],
      [12 - s * 30, 76 - Math.max(0, -k) * 11],
    ];
  }
  const edges = [
    [0, 1],
    [1, 2],
    [1, 3],
    [2, 4],
    [4, 6],
    [3, 5],
    [5, 7],
    [1, 8],
    [8, 9],
    [8, 10],
    [9, 11],
    [10, 12],
    [11, 13],
    [12, 14],
    [9, 10],
  ];
  function draw() {
    const zh = document.documentElement.lang !== 'en';
    const theme = document.documentElement.dataset.theme;
    if (!W) return;
    ctx.clearRect(0, 0, W, H);
    let n = W < 380 ? 3 : 5,
      scale = Math.min(W / (n * 89), H / 235, 1.2),
      inset = scale * 59,
      mid = H * 0.52;
    for (let i = 0; i < n; i++) {
      let t = (frame + (i - Math.floor(n / 2)) * 13 + 240) % 240,
        p = pose(t),
        cx = inset + ((W - 2 * inset) * i) / (n - 1),
        main = i === Math.floor(n / 2);
      ctx.save();
      ctx.translate(cx, mid);
      ctx.scale(scale, scale);
      ctx.globalAlpha = main ? 1 : 0.19 + 0.13 * (1 - Math.abs(i - Math.floor(n / 2)) / n);
      ctx.strokeStyle = main
        ? theme === 'dark'
          ? '#ff5165'
          : '#db0024'
        : theme === 'dark'
          ? '#fff'
          : '#000';
      ctx.fillStyle = theme === 'dark' ? '#ff5275' : '#cf0021';
      ctx.lineWidth = main ? 2.5 : 1.5;
      ctx.lineCap = 'round';
      for (const [a, b] of edges) {
        ctx.beginPath();
        ctx.moveTo(...p[a]);
        ctx.lineTo(...p[b]);
        ctx.stroke();
      }
      for (let j = 1; j < p.length; j++) {
        ctx.beginPath();
        ctx.arc(...p[j], main ? 3.5 : 2.8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.beginPath();
      ctx.arc(0, -86, 10, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    ctx.strokeStyle = theme === 'dark' ? '#6f6f72' : '#bcbcc1';
    ctx.beginPath();
    ctx.moveTo(W * 0.07, mid + 90 * scale);
    ctx.lineTo(W * 0.93, mid + 90 * scale);
    ctx.stroke();
    $('#frame').textContent = 'FRAME ' + String(frame).padStart(3, '0');
    $('#seek').value = frame;
    $('#phase').textContent =
      frame < 96
        ? zh
          ? '行走'
          : 'WALK'
        : frame < 168
          ? zh
            ? '慢步'
            : 'SLOW WALK'
          : zh
            ? '抬臂'
            : 'REACH';
  }
  $('#play').textContent = playing ? 'Ⅱ' : '▶';
  $('#play').onclick = () => {
    playing = !playing;
    $('#play').textContent = playing ? 'Ⅱ' : '▶';
  };
  $('#seek').oninput = (e) => {
    frame = +e.target.value;
    playing = false;
    $('#play').textContent = '▶';
    draw();
  };
  let timer = 0;
  $('#show-motion').onclick = () => {
    viewer.showModal();
    resize();
    timer = setInterval(() => {
      if (playing) {
        frame = (frame + 1) % 240;
        draw();
      }
    }, 50);
  };
  viewer.onclose = () => clearInterval(timer);
  new ResizeObserver(() => {
    if (viewer.open) resize();
  }).observe(c);
})();
