(() => {
  'use strict';
  const viewer = document.querySelector('#viewer');
  const $ = (selector) => viewer.querySelector(selector);
  const canvas = $('#motion');
  const ctx = canvas.getContext('2d');
  const seek = $('#seek');
  const play = $('#play');
  const segments = [...viewer.querySelectorAll('.segments button')].reverse();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const total = Number(seek.max) + 1;
  const fps = 24;
  const zh = () => document.documentElement.lang !== 'en';
  const padded = (n) => String(n).padStart(3, '0');
  let width = 0, height = 0, frame = 0, timer = 0;
  const tau = 2 * Math.PI;

  function ease(t) {
    const u = Math.max(0, Math.min(t, 1));
    return u * u * (3 - 2 * u);
  }

  // Side view facing right. Position the ankle first, then solve the knee
  // in the forward direction with equal-length thigh and shin segments.
  function leg(hip, cycle, stride, lift, running) {
    // A shorter ground contact gives running a flight phase between steps.
    const contact = 0.58 - 0.22 * running;
    const stance = cycle < contact;
    const swing = stance ? 0 : (cycle - contact) / (1 - contact);
    const x = stride * (stance ? 1 - 2 * cycle / contact : 2 * ease(swing) - 1);
    const y = -5 - lift * Math.sin(swing * Math.PI) * (1 + 0.32 * running * Math.cos(swing * Math.PI));
    const dy = y - hip[1];
    const distance = Math.hypot(x, dy);
    const bend = Math.sqrt(Math.max(0, 38 ** 2 - (distance / 2) ** 2)) / distance;
    const knee = [x / 2 + bend * dy, hip[1] + dy / 2 - bend * x];
    const foot = [x + 12, y + 5 + 4 * Math.sin(swing * tau)];
    return [hip, knee, [x, y], foot];
  }

  function arm(shoulder, angle, elbow) {
    const x = shoulder[0] + 28 * Math.sin(angle);
    const y = shoulder[1] + 28 * Math.cos(angle);
    return [shoulder, [x, y], [x + 27 * Math.sin(angle + elbow), y + 27 * Math.cos(angle + elbow)]];
  }

  // Four walking strides at 24 frames each, four running strides, then reach at rest.
  // Blend the stride amplitude across the boundaries to keep the pose continuous.
  function pose(t) {
    const cycle = t < 96 ? (t % 24) / 24 : ((t - 96) % 18) / 18;
    const moving = ease(t / 6) * (1 - ease((t - 150) / 18));
    const running = ease((t - 91) / 10) * moving;
    const stride = 24 * moving + 4 * running;
    const lift = 13 * moving + 21 * running;
    const reach = ease((t - 168) / 26) - ease((t - 210) / 28);
    const step = Math.cos(tau * cycle);
    const walkDip = 1 + 4 * step ** 2;
    const runDip = 9 + 5 * Math.cos(2 * tau * (cycle - 0.18));
    const hip = [0, -80 + (moving - running) * walkDip + running * runDip];
    const shoulder = [3 + 3 * moving + 9 * running + 6 * reach, hip[1] - 51 + 2 * reach + 3 * running];
    const head = [shoulder[0] + 5, shoulder[1] - 20];
    const swing = (0.48 * moving + 0.29 * running) * step;
    const armAngle = -0.2 - 0.5 * running;
    const elbow = 0.48 + running;
    return {
      spine: [hip, shoulder, head],
      farLeg: leg(hip, (cycle + 0.5) % 1, stride, lift, running),
      nearLeg: leg(hip, cycle, stride, lift, running),
      farArm: arm(shoulder, armAngle + swing - 0.32 * reach, elbow),
      nearArm: arm(shoulder, armAngle - swing + 2.15 * reach, elbow - 0.32 * reach),
    };
  }

  function line(points, color, weight) {
    ctx.beginPath();
    ctx.moveTo(...points[0]);
    for (const p of points.slice(1)) ctx.lineTo(...p);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = color;
    ctx.lineWidth = weight;
    ctx.stroke();
  }

  function circle([x, y], radius, color) {
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, tau);
    ctx.fillStyle = color;
    ctx.fill();
  }

  function skeleton(t, selected) {
    const p = pose(t);
    const ink = selected ? '#09090b' : '#d1d1d5';
    const far = selected ? '#740013' : '#79797e';
    for (const limb of [p.farArm, p.farLeg]) line(limb, far, 4);
    line(p.spine, ink, 7);
    for (const limb of [p.nearArm, p.nearLeg]) {
      line(limb, ink, 5);
      for (const joint of limb.slice(0, 3)) {
        circle(joint, 5, ink);
        circle(joint, 2.8, selected ? '#fff' : '#09090b');
      }
    }
    circle(p.spine[2], 10, ink);
  }

  function draw() {
    const segment = segments.find((button) => Number(button.dataset.start) <= frame);
    const action = segment.querySelector('span').textContent;
    if (!segment.hasAttribute('aria-current')) {
      for (const button of segments) button.removeAttribute('aria-current');
      segment.setAttribute('aria-current', 'true');
    }
    $('#phase').textContent = action;
    $('#frame').textContent = zh() ? '第 ' + padded(frame) + ' 帧' : 'FRAME ' + padded(frame);
    seek.value = frame;
    seek.setAttribute('aria-valuetext', $('#frame').textContent + ' · ' + action);

    const count = width < 500 ? 3 : 5;
    const cell = width / count;
    const scale = Math.min(cell / 115, (height - 32) / 184);
    const ground = (height + 157 * scale - 16) / 2;
    const center = width / 2;
    ctx.clearRect(0, 0, width, height);
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(center - cell * 0.42, 4);
    ctx.lineTo(center + cell * 0.67, 0);
    ctx.lineTo(center + cell * 0.39, height);
    ctx.lineTo(center - cell * 0.65, height);
    ctx.closePath();
    ctx.fillStyle = '#fa092c';
    ctx.fill();
    ctx.clip();
    ctx.beginPath();
    for (let y = 8; y < height; y += 8) {
      for (let x = center - cell * 0.7; x < center + cell * 0.7; x += 8) {
        ctx.moveTo(x + 1, y);
        ctx.arc(x, y, 1, 0, tau);
      }
    }
    ctx.fillStyle = '#0002';
    ctx.fill();
    ctx.restore();

    ctx.setLineDash([3, 6]);
    for (const level of [79, 130]) {
      const y = ground - level * scale;
      line([[10, y], [width - 10, y]], '#ffffff35', 1);
    }
    ctx.setLineDash([]);
    line([[10, ground], [width - 10, ground]], '#fff8', 1);
    for (let i = 0; i < count; i++) {
      const offset = i - Math.floor(count / 2);
      const t = frame + offset * 7;
      if (t < 0 || t >= total) continue;
      const x = center + cell * offset;
      ctx.save();
      ctx.globalAlpha = 1 - 0.24 * Math.abs(offset);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 12px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(padded(t), x, height - 10);
      ctx.translate(x - 6 * scale, ground);
      ctx.scale(scale, scale);
      skeleton(t, offset === 0);
      ctx.restore();
    }
  }

  function resize() {
    if (!viewer.open) return;
    const dpi = Math.min(devicePixelRatio || 1, 2);
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    canvas.width = Math.round(width * dpi);
    canvas.height = Math.round(height * dpi);
    ctx.setTransform(dpi, 0, 0, dpi, 0, 0);
    draw();
  }

  function setPlaying(playing) {
    cancelAnimationFrame(timer);
    timer = 0;
    play.dataset.playing = String(playing);
    play.setAttribute('aria-label', playing ? (zh() ? '暂停' : 'Pause') : (zh() ? '播放' : 'Play'));
    if (!playing) return;
    const start = performance.now();
    const first = frame;
    function tick(time) {
      if (!viewer.open) return;
      const next = (first + Math.floor(Math.max(0, time - start) * fps / 1000)) % total;
      if (next !== frame) {
        frame = next;
        draw();
      }
      timer = requestAnimationFrame(tick);
    }
    timer = requestAnimationFrame(tick);
  }

  function jump(value) {
    setPlaying(false);
    frame = Number(value);
    draw();
  }

  play.onclick = () => setPlaying(!timer);
  seek.oninput = () => jump(seek.value);
  for (const button of segments) button.onclick = () => jump(button.dataset.start);
  function showMotion() {
    viewer.showModal();
    resize();
    setPlaying(!reduced.matches);
  }
  document.querySelector('#show-motion').onclick = showMotion;
  document.querySelector('#try-motion').onclick = () => {
    // Start close enough to the first boundary to see the transition immediately.
    frame = reduced.matches ? 96 : 60;
    showMotion();
  };
  viewer.onclose = () => setPlaying(false);
  reduced.addEventListener('change', () => {
    if (reduced.matches) setPlaying(false);
  });
  new ResizeObserver(resize).observe(canvas);
})();
