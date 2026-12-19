(() => {
  'use strict';

  // The poster stays in place as the accessible fallback.
  const art = document.querySelector('.hero-art');
  const button = document.getElementById('toggle-art');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const dialogs = [...document.querySelectorAll('dialog')];
  const factories = {
    baobao: createBaobao,
    sprint: createSprinter,
    flow: createKoi,
  };
  const players = new Map();
  let paused = reduced.matches;
  let onScreen = false;
  let frame = 0;
  let generation = 0;
  try {
    paused = paused || localStorage.getItem('art-paused') === 'yes';
  } catch {}

  function prepare(panel, image) {
    const type = Object.keys(factories).find((name) => panel.classList.contains(name));
    const canvas = document.createElement('canvas');
    const px = Math.max(580, Math.ceil(panel.clientWidth * Math.max(devicePixelRatio, 1.5)));
    // naturalWidth is density-corrected for srcset, not the physical bitmap size.
    const size = Math.min(1160, px);
    canvas.width = canvas.height = size;
    canvas.setAttribute('aria-hidden', 'true');
    const ctx = canvas.getContext('2d');
    const paint = factories[type](image, size);
    ctx.scale(size / 1160, size / 1160);
    const player = {
      time: 0,
      interval: type === 'sprint' ? 1000 / 60 : 1000 / 30,
      draw() {
        ctx.clearRect(0, 0, 1160, 1160);
        paint(ctx, player.time);
      },
    };
    // Do not hide the accessible poster until a complete frame has painted.
    player.draw();
    image.after(canvas);
    image.classList.add('has-ink');
    players.set(panel, player);
    return player;
  }

  // Align playback with the active panel, the viewport and the page lifecycle.
  // A new generation invalidates any image decode still in flight.
  async function sync() {
    const request = ++generation;
    cancelAnimationFrame(frame);
    button.dataset.paused = String(paused);
    if (paused || !onScreen || document.hidden || dialogs.some((d) => d.open)) return;
    const panel = art.querySelector('.panel:not([hidden])');
    if (!panel) return;
    const image = panel.querySelector('img');
    try {
      let player = players.get(panel);
      if (!player) {
        if (!image.complete || !image.naturalWidth) await image.decode();
        if (request !== generation || !image.naturalWidth) return;
        player = prepare(panel, image);
      }
      let last = performance.now();
      let next = last + player.interval;
      function animate(now) {
        if (request !== generation) return;
        if (now >= next - 1) {
          const delta = Math.min(100, now - last);
          player.time = (player.time + delta / 1000) % 8;
          last = now;
          next = Math.max(next + player.interval, now + 1);
          player.draw();
        }
        frame = requestAnimationFrame(animate);
      }
      frame = requestAnimationFrame(animate);
    } catch (error) {
      // Browsers without canvas support keep the original illustration and link.
      console.warn('Unable to animate this panel', error);
    }
  }

  button.dataset.paused = String(paused);
  button.hidden = false;
  button.onclick = () => {
    paused = !paused;
    try {
      localStorage.setItem('art-paused', paused ? 'yes' : 'no');
    } catch {}
    sync();
  };
  reduced.addEventListener('change', () => {
    paused = reduced.matches;
    try {
      paused = paused || localStorage.getItem('art-paused') === 'yes';
    } catch {}
    sync();
  });
  const changes = new MutationObserver(sync);
  for (const panel of art.querySelectorAll('.panel')) {
    changes.observe(panel, { attributes: true, attributeFilter: ['hidden'] });
  }
  for (const dialog of dialogs) {
    changes.observe(dialog, { attributes: true, attributeFilter: ['open'] });
  }
  document.addEventListener('visibilitychange', sync);
  new IntersectionObserver(([entry]) => {
    onScreen = entry.isIntersecting;
    sync();
  }).observe(art);

  // Inked runner. Positions in the original 1160-square composition, with the
  // camera above the track. One cycle has two contacts and two flight phases.
  function createSprinter(image) {
    const pi = Math.PI;
    const { sin, cos, hypot, atan2 } = Math;
    const ink = '#070709';
    const paper = '#fff';
    const outline = (d) => new Path2D(d);
    const head = outline('M105 -8H666L649 215 619 230 573 256 Q596 293 554 345 L532 360 515 413 Q474 463 408 514 Q385 525 361 497 L305 426 277 356 262 339 232 320 202 333 107 294Z');
    const vest = outline('M272 328 L399 406 555 252 603 219 Q673 215 715 301 L765 421 767 507 792 550 L791 566 749 637 755 716 746 765 786 795 781 844 814 885 778 937 463 863 326 816 299 809 308 780 297 756 303 732 246 669 247 650 264 602 251 545 298 414Z');
    const palm = outline('M108 700 C117 665 101 636 112 599 Q107 563 124 541 L163 479 Q173 453 221 420 Q236 411 244 429 Q267 426 262 452 L247 471 Q273 485 246 510 L228 540 213 567 Q228 592 206 620 L194 669 Q187 698 166 706 L134 713Z');
    const resting = outline('M1054 337 L1104 304 1160 408 1160 580 1033 578 1024 417Z');
    const knee = outline('M55 1160 L46 974 Q163 815 295 809 Q538 786 568 961 L543 1069 409 1158 310 1150 305 1160Z');

    // Tapering hatches follow the volume of each limb.
    let ctx;
    const paint = (d, color, stroke = null, weight = 5) => {
      const shape = typeof d === 'string' ? outline(d) : d;
      if (color) {
        ctx.fillStyle = color;
        ctx.fill(shape);
      }
      if (stroke) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = weight;
        ctx.stroke(shape);
      }
    };
    // Cache tight texture bounds once instead of clipping the full bitmap for every joint.
    const parts = new Map();
    for (const [path, x, y, width, height] of [
      [head, 100, 0, 570, 530],
      [vest, 230, 196, 604, 756],
      [palm, 90, 402, 198, 330],
      [resting, 1010, 286, 150, 304],
      [knee, 34, 786, 568, 374],
    ]) {
      const layer = document.createElement('canvas');
      layer.width = width;
      layer.height = height;
      const part = layer.getContext('2d');
      part.translate(-x, -y);
      part.clip(path);
      part.drawImage(image, 0, 0, 1160, 1160);
      parts.set(path, () => ctx.drawImage(layer, x, y));
    }
    function texture(path) {
      parts.get(path)();
    }
    function hatch(x, y, w, h, n, tilt, color = ink) {
      ctx.beginPath();
      for (let i = 0; i < n; i++) {
        const q = i / n;
        const u = x + q * w;
        const v = y + Math.sin(pi * q) * h * 0.22;
        const len = h * Math.sin(pi * q) ** 0.65;
        ctx.moveTo(u, v);
        ctx.lineTo(u + tilt * len, v + len);
        ctx.lineTo(u + 2.4, v);
      }
      ctx.fillStyle = color;
      ctx.fill();
    }

    // The elbow and wrist follow separate arcs. In the passing pose the
    // forearm points toward the camera and the palm is foreshortened.
    // [elbow x/y, wrist x/y, angle, apparent length, thickness]
    const drive = [
      [-127, 321, -58, 208, 21, 1.00, 1.00],
      [-144, 274, -28, 264, 68, 0.64, 0.98],
      [-118, 139, -64, 318, 144, 0.48, 0.86],
      [-111, -61, -137, 164, 182, 0.63, 0.77],
      [-92, -185, -160, 24, 192, 0.68, 0.78],
    ];
    function armPose(angle, side) {
      const u = 2 - 2 * cos(angle);
      const i = Math.min(3, Math.floor(u)), t = u - i;
      const sample = (n) => drive[Math.max(0, Math.min(4, i + n))];
      const p = sample(0).map((a, k) => {
        const b = sample(1)[k];
        const m = (b - sample(-1)[k]) / 2, n = (sample(2)[k] - a) / 2;
        return a + (b - a) * t * t * (3 - 2 * t) + t * (1 - t) * (m * (1 - t) - n * t);
      });
      const lag = sin(angle);
      p[1] += lag * 14;
      p[2] -= lag * 23;
      p[3] += lag * 14;
      p[4] += lag * (13 + 14 * lag * lag);
      if (side < 0) {
        p[0] -= 56;
        p[2] += 29 * cos(angle) - 19;
        p[4] += 4;
      }
      return p;
    }
    function upper([x, y, , , , , z]) {
      const L = hypot(x, y);
      ctx.save();
      ctx.rotate(atan2(-x, y));
      ctx.scale(z, 1);
      const d = outline(`M-119 12 C-122 -135 102 -145 115 -8 Q123 38 96 ${L * 0.5}
        C102 ${L * 0.68} 62 ${L - 62} 56 ${L} Q29 ${L + 76} -43 ${L + 45}
        Q-70 ${L + 32} -64 ${L - 34} C-99 ${L * 0.68} -92 ${L * 0.45} -100 ${L * 0.37} Z`);
      paint(d, paper, ink, 6);
      ctx.clip(d);
      ctx.scale(1, (L + 100) / 410);
      paint('M-127 40 Q-119 -64 -42 -86 Q-96 -56 -105 19 Q-94 -16 -76 -24 Q-108 11 -103 103Z M54 -96 Q142 -10 72 99 L96 45 Q108 1 54 -96 M80 111 Q66 188 17 217 Q97 186 100 65 L127 276 66 348 63 220 41 244 Q81 180 80 111 M-112 55 Q-91 119 -75 126 Q-88 190 -63 235 L-98 183Z',ink);
      paint('M-74 110 Q-35 133 11 111 M-77 125 Q-69 113 -35 109 M-51 157 Q-32 127 25 110 M-56 186 L-39 256', null, ink, 2.2);
      hatch(-98, 5, 86, 22, 18, 0.65);
      hatch(3, 101, 89, -54, 21, -0.45);
      hatch(7, 212, 68, -47, 21, 0.4);
      hatch(-99, 125, 51, 41, 13, 0.68);
      ctx.restore();
    }
    function lower([x, y, wx, wy, angle, length, z]) {
      const L = hypot(wx - x, wy - y);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(atan2(x - wx, wy - y));
      ctx.scale(z, 1);
      const d = outline(`M-56 -34 Q-10 -87 44 -44
        C102 3 52 ${L * 0.67} 37 ${L + 11} L-37 ${L + 13}
        C-38 ${L * 0.74} -95 41 -56 -34Z`);
      paint(d, paper, ink, 5);
      ctx.clip(d);
      ctx.scale(1, (L + 54) / 263);
      paint('M-72 -27 Q-57 -9 -36 -4 L-56 -12 Q-73 27 -33 123 L-54 88 -51 194 -93 97 Z M23 -61 Q65 -31 50 73 Q42 102 39 148 Q34 122 39 92 Q11 141 14 192 Q9 162 14 143 Q-8 171 -6 193 Q-5 147 26 109 Q68 48 23 -61 M58 71 L41 206 68 166Z', ink);
      paint('M-55 30 Q-19 67 -18 121 M-34 43 Q-12 58 -10 90 M-8 40 Q14 94 2 131 M-25 178 L-19 208',null,ink,2);
      hatch(-62, 10, 38, 65, 8, 0.44);
      hatch(18, 130, 47, -62, 11, -0.38);
      ctx.restore();
      ctx.save();
      ctx.translate(wx, wy);
      ctx.rotate(angle * pi / 180);
      if (angle > 110) {
        ctx.rotate(-pi);
        ctx.scale(-z * 1.03, length * 1.36);
        ctx.rotate(0.17);
        ctx.translate(-1081, -337);
        texture(resting);
        ctx.restore();
        return;
      }
      ctx.scale(z, length);
      paint('M-39 7 Q-61 -68 -30 -114 L30 -118 Q58 -75 34 13 Q-2 19 -39 7',paper);
      ctx.rotate(-0.333);
      ctx.translate(-151, -690);
      texture(palm);
      paint('M112 632 Q115 681 102 708 M197 658 Q192 697 181 710', null, ink, 4);
      ctx.restore();
    }
    function thigh(k, side) {
      const lift = (1 + k) / 2;
      const x = side === 1 ? 423 - 136 * lift : 576 + 47 * lift;
      const y = 1295 - 305 * (lift ** 1.35);
      const radius = 0.82 + lift * 0.19;
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(side * radius, radius);
      // The shorts follow the thigh. The original ink on the leading knee
      // continues onto a drawn shin below the crop as the knee drives up.
      paint('M-116 -77 Q-46 -192 88 -161 L184 -127 223 82 Q192 166 81 184 L-79 56Z',ink);
      paint('M-229 196 L-207 154 39 158 -16 481 -241 490Z',paper,ink,6);
      paint('M-163 219 L-76 121 Q-113 204 -151 254 M-176 279 L-133 188 -173 243',ink);
      paint('M-232 191 L-194 127 38 139 20 191 -32 270 -251 344Z', paper);
      hatch(-214,198,92,64,20,-0.53);
      paint('M-232 197L-267 301 -289 401 M4 194 Q-53 294 -64 352',null,ink,7);
      ctx.translate(-300,-960);
      texture(knee);
      paint('M226 858 Q318 760 439 860 Q500 917 506 986 Q522 824 318 802 M398 1127 Q472 1088 485 972 Q512 1065 419 1144Z',ink);
      paint('M338 796 Q494 845 513 965 Q508 899 460 843 L474 845 Q415 803 338 796','#5e5e65');
      hatch(406,847,84,36,18,0.73,'#9e9ea0');
      ctx.restore();
    }
    function hips(a) {
      ctx.save();
      ctx.translate(-34 * (1 - a), 47);
      paint('M335 709 Q506 786 737 731 L757 770 780 796 775 830 810 884 785 973 758 1143 Q498 1088 323 1153 L287 1103 254 966 298 862 293 803Z',ink,ink,7);
      paint('M312 862 L452 826 382 864 445 886 373 884 326 914 370 888 M661 838 Q748 897 789 1012 L776 1052 Q738 917 661 838 M708 893 L739 921 787 1057 760 1011 M532 939 Q637 973 686 1073 L611 995 M284 958 L375 899 319 941 290 1007Z',paper);
      paint('M418 973 Q568 910 731 950 L670 920 563 911 M777 1034L725 993 766 1126 M487 982 570 998 615 1031 524 1005M266 917 L308 780 290 874 366 860Z','#45454a');
      hatch(522,977,154,42,34,0.94,'#55555b');
      ctx.restore();
    }

    return (context, t) => {
      ctx = context;
      const angle = 2 * pi * t * 1.25 + 0.06 * sin(t * pi);
      const a = cos(angle);
      const stride = cos(angle - 0.17);
      const roll = 0.086 * (1 - a);
      const rise = -29 * cos(2 * angle - 0.55);
      ctx.save();
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.translate(60 + 21 * sin(angle), 65 + rise);
      ctx.scale(0.92, 0.92);
      ctx.save();
      ctx.translate(0, rise * 0.3);
      // The support thigh extends through the lower edge of the print.
      const rear = stride > 0 ? 407 : 632;
      ctx.save();
      ctx.translate(rear,1060);
      ctx.scale(stride > 0 ? 1 : -1,1);
      paint('M-127 -102 Q-140 56 -81 225 L99 259 Q139 116 123 -92Z',paper,ink,7);
      paint('M-132 -87 L-122 27 -88 136 -79 49 Q-56 89 -53 122 L-25 18 114 82 70 -97Z',ink);
      hatch(-77,52,167,65,38,0.32);
      ctx.restore();
      hips(a);
      ctx.restore();
      const arms = [1,-1].map((side) => {
        const x = side === 1 ? -243 : 265;
        const y = side === 1 ? 38 : -69;
        return {
          side, pose:armPose(angle + (side === 1 ? 0 : pi), side),
          x:468 + x * cos(roll) - y * sin(roll),
          y:408 + y * cos(roll) + x * sin(roll),
        };
      });
      function drawArm(arm, paintPart) {
        ctx.save();
        ctx.translate(arm.x,arm.y);
        ctx.scale(arm.side,1);
        paintPart(arm.pose);
        ctx.restore();
      }
      for (const arm of arms) {
        drawArm(arm, upper);
        if (a * arm.side < 0) drawArm(arm,lower);
      }
      ctx.save();
      ctx.translate(468,408);
      ctx.rotate(roll);
      ctx.translate(-468,-408);
      paint('M267 398 Q232 335 290 307 L563 246 701 293 759 401 750 526 720 661 621 777 336 785 274 667Z',ink);
      paint('M161 362 Q278 265 332 402 Q407 536 324 679 Q267 673 250 616 L261 536 Q280 394 161 362 M653 262 Q729 234 803 320 Q787 405 760 522Z', paper);
      paint('M192 351Q249 326 297 384 Q249 344 192 351 M250 518Q292 416 342 444 Q261 487 269 577 L251 620 236 593 M792 356 L770 445 750 420Z',ink);
      hatch(247,577,95,48,23,0.52);
      hatch(221,335,64,35,16,0.75);
      texture(vest);
      paint('M270 477 Q242 523 249 600 C256 634 274 675 305 696 Q282 693 265 688 Q238 658 241 607 L224 580Z', ink);
      paint('M242 537 Q253 506 279 503 Q237 561 257 601Z',paper);
      hatch(215,349,65,31,11,0.68);
      hatch(689,272,93,41,19,-0.57);
      paint('M655 256 Q725 241 779 320 Q712 252 675 286Z',ink);
      ctx.restore();
      ctx.save();
      ctx.translate(424 + 11 * (1 - a), 352 - rise * 0.22);
      ctx.rotate(0.041 * (1 - cos(angle - 0.32)));
      ctx.translate(-424,-352);
      texture(head);
      ctx.restore();
      const front = stride < 0 ? 1 : -1;
      thigh(stride * front, -front);
      thigh(-stride * front, front);
      for (const arm of arms) if (a * arm.side >= 0) drawArm(arm,lower);
      ctx.restore();
    };
  }

  function createBaobao(image, size) {
    // The hinge positions and contours refer to the ink drawing, in 1160px units.
    const side = 1160;
    const scale = size / side;
    const tau = Math.PI * 2;
    function layer(x, y, w, h, draw) {
      const canvas = document.createElement('canvas');
      canvas.width = Math.ceil(w * scale);
      canvas.height = Math.ceil(h * scale);
      const ctx = canvas.getContext('2d');
      ctx.scale(scale, scale);
      ctx.translate(-x, -y);
      draw(ctx);
      return (c) => c.drawImage(canvas, x, y, canvas.width / scale, canvas.height / scale);
    }

    // Leave some fur under the ear roots so the contours overlap as the ears lift.
    const body = layer(0, 0, side, side, (c) => {
      c.fillStyle = '#100f13';
      c.fill(new Path2D('M147 497 L295 534 L244 704 Q204 722 185 743 Q212 672 147 497Z'));
      c.fill(new Path2D('M700 437 L900 461 L951 466 Q895 533 825 647 L747 580Z'));
      c.fillStyle = '#f8f7f6';
      c.fill(new Path2D('M781 407 L954 468 Q916 510 847 540Z'));
      c.strokeStyle = '#171619';
      for (let i = 0; i < 11; i++) {
        c.beginPath();
        c.moveTo(908 + i * 3, 459 + i * 1.5);
        c.lineTo(870 + i * 3, 497 + i * 1.5);
        c.stroke();
      }
      c.clip(new Path2D('M0 0H1160V449L974 472L933 491L867 486L821 517L798 585L831 671L866 720L1160 912V1160H0V948L129 846L171 753Q248 662 256 572L143 518L144 493H0Z'));
      c.drawImage(image, 0, 0, side, side);
    });

    function ear(bounds, mask, fade, pivotX, pivotY) {
      const draw = layer(...bounds, (c) => {
        c.clip(new Path2D(mask));
        c.drawImage(image, 0, 0, side, side);
        const blend = c.createLinearGradient(...fade);
        blend.addColorStop(0, 'transparent');
        blend.addColorStop(1, '#000');
        c.globalCompositeOperation = 'destination-in';
        c.fillStyle = blend;
        c.fillRect(...bounds);
      });
      return (c, angle) => {
        c.save();
        c.translate(pivotX, pivotY);
        c.rotate(angle);
        c.translate(-pivotX, -pivotY);
        draw(c);
        c.restore();
      };
    }
    const left = ear(
      [0, 399, 305, 506],
      'M0 409L242 412L291 474L296 530Q276 565 249 611Q224 662 168 747L112 808L47 907H0Z',
      [206, 441, 179, 505], 146, 494,
    );
    const right = ear(
      [647, 345, 513, 505],
      'M665 351Q769 359 845 421L936 489L1160 560V850H1023L813 678L749 536Q690 490 665 425Z',
      [711, 402, 803, 485], 839, 433,
    );

    const nose = layer(466, 568, 145, 109, (c) => {
      const fade = c.createRadialGradient(538, 619, 49, 538, 619, 67);
      fade.addColorStop(0, '#000');
      fade.addColorStop(1, 'transparent');
      c.drawImage(image, 0, 0, side, side);
      c.globalCompositeOperation = 'destination-in';
      c.fillStyle = fade;
      c.fillRect(466, 568, 145, 109);
    });

    // The two lids reveal the original eye through a changing aperture.
    function eyelid(c, k, x, y, mirror) {
      if (!k) return;
      c.save();
      c.translate(x, y);
      c.rotate(-0.23);
      c.scale(mirror ? -0.88 : 1, 1);
      const mix = (a, b) => a + (b - a) * k;
      const l = mix(-19, 8), r = mix(-15, 6);
      const upper = mix(-79, 28), lower = mix(84, 28);
      const fade = c.createRadialGradient(-5, -4, 50, -5, -4, 70);
      fade.addColorStop(0, '#fcfbfa');
      fade.addColorStop(1, 'rgba(252,251,250,0)');
      c.fillStyle = fade;
      c.globalAlpha = Math.min(k * 7, 1);
      c.beginPath();
      c.rect(-76, -80, 151, 157);
      c.moveTo(-44, l);
      c.bezierCurveTo(-29, upper, 22, upper, 43, r);
      c.bezierCurveTo(22, lower, -29, lower, -44, l);
      c.fill('evenodd');
      // Re-ink the moving lash line and place three tapered strokes on its curve.
      c.fillStyle = '#0a090a';
      c.beginPath();
      c.moveTo(-44, l);
      c.bezierCurveTo(-29, upper - 7, 22, upper - 4, 43, r);
      c.bezierCurveTo(22, upper + 2, -29, upper + 3, -44, l);
      c.fill();
      for (let i = 0; i < 3; i++) {
        const u = 0.065 + i * 0.083;
        const v = 1 - u;
        const sx = -44 * v ** 3 - 87 * v * v * u + 66 * v * u * u + 43 * u ** 3;
        const sy = l * v ** 3 + 3 * upper * u * v + r * u ** 3 - 1;
        c.beginPath();
        c.moveTo(sx + 3, sy + 1);
        c.quadraticCurveTo(sx - 10, sy - 2, sx - 21 + i, sy - 16 - i * 2);
        c.quadraticCurveTo(sx - 13, sy - 1, sx - 3, sy + 1);
        c.fill();
      }
      c.restore();
    }

    function ease(x) {
      x = Math.max(0, Math.min(1, x));
      return x * x * (3 - 2 * x);
    }
    return (c, t) => {
      t %= 8;
      // The two pinnae react separately, with a smaller damped return.
      const pulse = (at, spread) => Math.exp(-Math.pow((t - at) / spread, 2));
      const flick = (at, spread) => pulse(at, spread) - 0.37 * pulse(at + spread * 1.65, spread);
      const slow = tau * t / 8;
      const blink = (at) => ease((t - at) / 0.1) * ease((at + 0.289 - t) / 0.139);
      const shut = blink(1.19) + blink(4.24) + 0.9 * blink(4.65) + blink(7.03);
      const inhale = Math.sin(3 * slow - 0.42 * Math.sin(slow));
      c.save();
      c.translate(580 + 1.3 * Math.sin(2 * slow), 580 - 3 * inhale);
      c.scale(0.962, 0.962);
      c.translate(-580, -580);
      body(c);
      left(c, 0.014 * Math.sin(4 * slow) - 0.097 * flick(0.85, 0.19)
        - 0.046 * flick(2.74, 0.24) - 0.078 * flick(5.25, 0.16) - 0.054 * flick(5.61, 0.14));
      right(c, 0.012 * Math.sin(4 * slow + 1.3) + 0.044 * flick(1.02, 0.21)
        + 0.092 * flick(2.55, 0.21) + 0.057 * flick(5.45, 0.19) + 0.066 * flick(6.78, 0.26));
      const sniff = pulse(0.45, 0.092) + pulse(0.72, 0.08) + pulse(2.9, 0.11)
        + pulse(3.16, 0.12) + pulse(5.7, 0.084) + pulse(5.94, 0.102) + pulse(6.23, 0.12);
      c.save();
      c.translate(-0.8 * sniff, -5 * sniff - 0.68 * inhale);
      nose(c);
      c.restore();
      eyelid(c, shut, 358, 534, false);
      eyelid(c, shut, 634, 471, true);
      c.restore();
    };
  }

  function createKoi(image, size) {
    const { sin, cos, PI } = Math;
    const unit = 1160;
    const texture = document.createElement('canvas');
    texture.width = texture.height = unit;
    const ink = texture.getContext('2d');
    ink.drawImage(image, 0, 0, unit, unit);
    // The bubbles leave the fish, moving on their own in the water.
    ink.globalCompositeOperation = 'destination-out';
    ink.fill(new Path2D('M245 590L277 525L296 502L311 404L391 406L386 462L348 551L271 614L248 611Z'));

    // Each joint uses the previous joint's tip as its pivot. Flex is the yaw
    // relative to the resting curve. Pitch turns a fin out of the drawing plane.
    const joints = [];
    function bone(parent, x, y, flex, phase, pitch = 0) {
      const axis = parent ? Math.atan2(y - parent.y, x - parent.x) : 0;
      const joint = { parent, x, y, flex, phase, pitch, axis };
      if (parent && !parent.hasTip) {
        parent.axis = axis;
        parent.hasTip = true;
      }
      joints.push(joint);
      return joint;
    }
    const head = bone(null, 286, 838, 0, 0);
    const gill = bone(head, 370, 753, 0.032, 0.5);
    const chest = bone(gill, 488, 660, 0.058, 1.3);
    const back = bone(chest, 623, 574, 0.095, 2.4);
    const flank = bone(back, 764, 508, 0.16, 3.45);
    const waist = bone(flank, 869, 435, 0.21, 4.3);
    const tail = bone(waist, 928, 335, 0.223, 5.1);
    const tip = bone(tail, 866, 228, 0.182, 5.85);

    // Fin rays follow the muscular stroke, with more lag at their free edges.
    // Wide near pectoral, its paired far fin, then two smaller pelvic fins.
    const near = bone(gill, 410, 951, 0.105, 1.4, 0.17);
    const fan = bone(near, 598, 956, 0.148, 2.98, 0.24);
    const fringe = bone(fan, 823, 941, 0.18, 4.27, 0.32);
    bone(fringe, 1035, 891, 0.18, 5.25, 0.39);
    bone(fan, 682, 1091, 0.17, 4.2, 0.24);
    const far = bone(gill, 164, 754, -0.105, 1.4, 0.26);
    const curl = bone(far, 164, 627, -0.15, 2.7, 0.31);
    bone(curl, 273, 505, -0.18, 4.6, 0.34);
    const pelvic = bone(back, 689, 714, 0.14, 3.1, 0.16);
    bone(pelvic, 865, 713, 0.22, 4.4, 0.22);
    const small = bone(waist, 825, 355, 0.137, 4.65, 0.2);
    bone(small, 652, 345, 0.19, 5.95, 0.21);
    // Dorsal plume and the two lobes of the forked, trailing tail.
    const dorsal = bone(chest, 631, 493, -0.045, 2.85, 0.08);
    const crest = bone(dorsal, 807, 482, 0.11, 3.96, 0.11);
    const wave = bone(crest, 1004, 473, 0.175, 5.7, 0.19);
    bone(wave, 1128, 350, 0.157, 6.8, 0.22);
    const lobe = bone(tip, 782, 153, 0.14, 6.88, 0.17);
    const bend = bone(lobe, 591, 207, 0.167, 8.05, 0.2);
    const ribbon = bone(bend, 481, 340, 0.215, 9.39, 0.22);
    bone(ribbon, 403, 522, 0.153, 10.7, 0.24);
    const upper = bone(tail, 1053, 174, -0.118, 6.1, 0.15);
    bone(upper, 977, 49, -0.174, 7.65, 0.22);

    function swim(seconds) {
      const cycle = seconds * PI / 4;
      const phase = 4 * cycle + 0.16 * sin(2 * cycle) + 0.35 * sin(cycle);
      for (const joint of joints) {
        const { parent, x, y, flex, pitch } = joint;
        const beat = phase - joint.phase;
        const yaw = parent ? flex * sin(beat) : -0.033 * sin(phase + 0.25);
        // Orthographic projection shortens each tilted ray along its axis,
        // while preserving the width of the fin across the ray.
        const shortening = 1 - cos(pitch * (0.64 + 0.77 * sin(beat - 0.9)));
        const axis = joint.axis;
        const u = shortening * cos(yaw + axis), v = shortening * sin(yaw + axis);
        joint.xx = cos(yaw) - u * cos(axis);
        joint.xy = -sin(yaw) - u * sin(axis);
        joint.yx = sin(yaw) - v * cos(axis);
        joint.yy = cos(yaw) - v * sin(axis);
        if (parent) {
          const dx = x - parent.x, dy = y - parent.y;
          joint.px = parent.px + dx * parent.xx + dy * parent.xy;
          joint.py = parent.py + dx * parent.yx + dy * parent.yy;
        } else {
          joint.px = x + 11 * sin(phase) - 19 * sin(cycle) + 4 * cos(2 * cycle);
          joint.py = y + 10 * sin(phase) + 16 * sin(cycle) + 6 * cos(2 * cycle);
        }
      }
    }

    const surface = document.createElement('canvas');
    surface.width = surface.height = size;
    function renderer() {
      // File previews may disallow uploading local images to a GL texture.
      if (location.protocol === 'file:') return null;
      const gl = surface.getContext('webgl', { antialias: false, depth: false });
      if (!gl) return null;
      const program = gl.createProgram();
      function shader(type, source) {
        const id = gl.createShader(type);
        gl.shaderSource(id, source);
        gl.compileShader(id);
        gl.attachShader(program, id);
        gl.deleteShader(id);
      }
      shader(gl.VERTEX_SHADER, `
        attribute vec2 point, uv;
        varying vec2 tex;
        void main() {
          gl_Position = vec4(point * vec2(2., -2.) / 1160. + vec2(-1., 1.), 0., 1.);
          tex = uv;
        }`);
      shader(gl.FRAGMENT_SHADER, `
        precision highp float;
        uniform sampler2D koi;
        varying vec2 tex;
        void main() { gl_FragColor = texture2D(koi, tex); }`);
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
      gl.useProgram(program);
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, texture);
      for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) {
        gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE);
      }
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      function attribute(name) {
        const i = gl.getAttribLocation(program, name);
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
        gl.enableVertexAttribArray(i);
        gl.vertexAttribPointer(i, 2, gl.FLOAT, false, 0, 0);
      }
      return (uv, indices) => {
        attribute('uv');
        gl.bufferData(gl.ARRAY_BUFFER, uv, gl.STATIC_DRAW);
        attribute('point');
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
        return (ctx, points) => {
          if (gl.isContextLost() || !gl.isProgram(program)) return false;
          gl.clear(gl.COLOR_BUFFER_BIT);
          gl.bufferData(gl.ARRAY_BUFFER, points, gl.DYNAMIC_DRAW);
          gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0);
          ctx.drawImage(surface, 0, 0, unit, unit);
          return true;
        };
      };
    }
    const gpu = renderer();
    const n = gpu ? 40 : 14;
    const row = n + 1;
    const uv = new Float32Array(row * row * 2);
    const indices = [];
    const vertices = [];
    // Bind each vertex once. Nose and barbels stay on the skull.
    for (let j = 0; j <= n; j++) {
      for (let i = 0; i <= n; i++) {
        const k = j * row + i;
        const x = i * unit / n, y = j * unit / n;
        uv[2 * k] = i / n;
        uv[2 * k + 1] = j / n;
        if (i < n && j < n) indices.push(k, k + 1, k + row, k + row + 1, k + row, k + 1);
        let total = 0;
        const weights = [];
        for (const bone of joints) {
          const dx = x - bone.x, dy = y - bone.y;
          const w = Math.exp(-(dx * dx + dy * dy) / 16900);
          if (w > 0.0003) {
            total += w;
            weights.push({ bone, dx, dy, w });
          }
        }
        if (!total || (y > 855 && x < 294) || (y - x > 733)) {
          vertices.push([{ bone: head, dx: x - head.x, dy: y - head.y, w: 1 }]);
        } else {
          for (const weight of weights) weight.w /= total;
          vertices.push(weights);
        }
      }
    }
    const points = new Float32Array(uv.length);
    const draw = gpu && gpu(uv, new Uint16Array(indices));
    // The same rig also runs on a coarser 2D mesh in browsers without WebGL.
    function drawCanvas(ctx) {
      const overlap = 1 + 4 * n / size;
      for (let k = 0; k < indices.length; k += 3) {
        const a = 2 * indices[k], b = 2 * indices[k + 1], c = 2 * indices[k + 2];
        // Skip empty corners outside the fish's diagonal silhouette.
        const diagonal = (uv[a] + uv[a + 1]) * unit;
        if (diagonal < 740 - unit / n || diagonal > 1960 + unit / n) continue;
        const x = points[a], y = points[a + 1];
        const dx = points[b] - x, dy = points[b + 1] - y;
        const ex = points[c] - x, ey = points[c + 1] - y;
        const scale = (k % 6 ? -n : n) / unit;
        const ox = x - (dx + ex) * (overlap - 1) / 3;
        const oy = y - (dy + ey) * (overlap - 1) / 3;
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(ox, oy);
        ctx.lineTo(ox + dx * overlap, oy + dy * overlap);
        ctx.lineTo(ox + ex * overlap, oy + ey * overlap);
        ctx.closePath();
        ctx.clip();
        ctx.transform(dx * scale, dy * scale, ex * scale, ey * scale, x, y);
        const pad = 4 * unit / size;
        const bound = -pad - (k % 6 ? unit / n : 0);
        const span = unit / n + 2 * pad;
        ctx.drawImage(texture, uv[a] * unit + bound, uv[a + 1] * unit + bound,
          span, span, bound, bound, span, span);
        ctx.restore();
      }
    }
    return (ctx, seconds) => {
      swim(seconds);
      for (let i = 0; i < vertices.length; i++) {
        let x = 0, y = 0;
        for (const { bone: b, dx, dy, w } of vertices[i]) {
          x += (b.px + dx * b.xx + dy * b.xy) * w;
          y += (b.py + dx * b.yx + dy * b.yy) * w;
        }
        points[2 * i] = 576 + (x - 580) * 0.932;
        points[2 * i + 1] = 578 + (y - 580) * 0.932;
      }
      for (let i = 0; i < 7; i++) {
        const p = (seconds * 0.375 + i / 7) % 1;
        const x = 227 + 140 * p + 18 * sin(13 * p + i);
        const y = 627 - 316 * p;
        const r = [14, 8, 22, 11, 7, 18, 6][i] * (0.66 + 0.6 * p);
        ctx.globalAlpha = Math.min(1, 10 * p, 6 * (1 - p));
        ctx.drawImage(image, 309, 427, 53, 52, x - r, y - r, r * 2, r * 2);
      }
      ctx.globalAlpha = 1;
      if (!draw || !draw(ctx, points)) drawCanvas(ctx);
    };
  }
})();
