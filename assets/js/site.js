(() => {
  'use strict';
  const $ = (s) => document.querySelector(s),
    $$ = (s) => [...document.querySelectorAll(s)];
  const root = document.documentElement;
  let zh = false,
    answerKey = null,
    filter = 'all';
  try {
    zh = localStorage.getItem('lang') === 'zh';
  } catch {}
  function save(key, value) {
    try {
      localStorage.setItem(key, value);
    } catch {}
  }
  const strings = [];
  for (const [attr, prop] of [
    ['zh', 'textContent'],
    ['label-zh', 'aria-label'],
    ['alt-zh', 'alt'],
  ]) {
    $$('[data-' + attr + ']').forEach((el) => {
      const en = prop === 'textContent' ? el.textContent.trim() : el.getAttribute(prop);
      strings.push(() => {
        const val = zh ? el.getAttribute('data-' + attr) : el.dataset.en || en;
        if (prop === 'textContent') el.textContent = val;
        else el.setAttribute(prop, val);
      });
    });
  }
  function setLanguage() {
    root.lang = zh ? 'zh-CN' : 'en';
    strings.forEach((f) => f());
    $('#lang span').textContent = zh ? 'EN' : '中文';
    $('#lang').setAttribute('aria-label', zh ? 'Switch to English' : '切换为中文');
    $('#search').placeholder = zh ? '搜索论文' : 'Search papers';
    $('#question').placeholder = zh ? '想了解哪篇论文？' : 'Ask about a paper…';
    for (const link of $$('[data-topic]')) {
      const name = link.closest('article').querySelector('h3').textContent;
      const count = papers.filter((paper) => paper.dataset.category === link.dataset.topic).length;
      const label = zh ? count + ' 篇论文' : count + (count === 1 ? ' paper' : ' papers');
      link.querySelector('span').textContent = label;
      link.setAttribute('aria-label', name + ' · ' + label);
    }
    for (const paper of papers) {
      for (const item of paper.querySelectorAll('.paperlinks > *')) {
        const text = item.querySelector('span')?.textContent || plain(item);
        item.setAttribute('aria-label', text + ' · ' + paper.dataset.short);
      }
    }
    respond(answerKey);
    announcePanel();
    filtering();
  }
  $('#lang').onclick = () => {
    zh = !zh;
    save('lang', zh ? 'zh' : 'en');
    setLanguage();
  };
  function setTheme(dark) {
    root.dataset.theme = dark ? 'dark' : 'light';
    $('#theme').setAttribute('aria-pressed', String(dark));
  }
  $('#theme').onclick = () => {
    setTheme(root.dataset.theme !== 'dark');
    save('theme', root.dataset.theme);
  };
  const toggle = $('#menu-toggle'),
    menu = $('#menu');
  function showMenu(open) {
    toggle.setAttribute('aria-expanded', String(open));
    menu.classList.toggle('open', open);
  }
  toggle.onclick = (event) => {
    const opening = !menu.classList.contains('open');
    showMenu(opening);
    if (opening && event.detail === 0) menu.querySelector('a').focus();
  };
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && menu.classList.contains('open')) {
      showMenu(false);
      toggle.focus();
    }
  });
  document.addEventListener('click', (e) => {
    if (!toggle.contains(e.target)) showMenu(false);
  });
  document.addEventListener('focusin', (e) => {
    if (!e.target.closest('header')) showMenu(false);
  });
  // The reader controls the pace. Keep the previous panel visible until the next image is ready.
  const art = $('.hero-art');
  const panels = [...art.querySelectorAll('.panel')];
  const pager = art.querySelector('.pager');
  const [prev, next] = pager.querySelectorAll('button');
  let current = 0;
  let requested = 0;
  let requestId = 0;
  function announcePanel() {
    $('#panel-status').textContent = (current + 1) + ' / ' + panels.length + ' · ' +
      panels[current].getAttribute('aria-label');
  }
  async function step(direction) {
    const id = ++requestId;
    requested = (requested + direction + panels.length) % panels.length;
    const target = panels[requested];
    const img = target.querySelector('img');
    img.loading = 'eager';
    pager.classList.add('waiting');
    try {
      await img.decode();
    } catch {
      // The project link remains useful even if the image is unavailable.
    }
    if (requestId !== id) return;
    pager.classList.remove('waiting');
    if (current === requested) return;
    const refocus = panels[current] === document.activeElement;
    panels[current].hidden = true;
    current = requested;
    target.hidden = false;
    target.classList.add('cut-in');
    if (refocus) target.focus({ preventScroll: true });
    pager.querySelector('b').textContent = String(current + 1).padStart(2, '0');
    announcePanel();
  }
  pager.hidden = false;
  prev.onclick = () => step(-1);
  next.onclick = () => step(1);
  art.addEventListener('keydown', (e) => {
    if (e.altKey || e.metaKey || e.ctrlKey || !['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
    e.preventDefault();
    step(e.key === 'ArrowRight' ? 1 : -1);
  });
  let start;
  let swiped = false;
  art.addEventListener('touchstart', (e) => {
    swiped = false;
    start = e.touches.length === 1 && !pager.contains(e.target) ? e.touches[0] : null;
  }, { passive: true });
  art.addEventListener('touchend', (e) => {
    if (!start) return;
    const dx = e.changedTouches[0].clientX - start.clientX;
    const dy = e.changedTouches[0].clientY - start.clientY;
    start = null;
    if (Math.abs(dx) > Math.max(40, 1.6 * Math.abs(dy))) {
      swiped = true;
      step(dx < 0 ? 1 : -1);
    }
  }, { passive: true });
  art.addEventListener('click', (e) => {
    if (swiped && e.detail && e.target.closest('.panel')) e.preventDefault();
    swiped = false;
  });
  const nav = $$('#menu a').map((link) => ({ link, section: $(link.hash) }));
  let activeSection = nav[0];
  const reading = $('.reading');
  function markSection() {
    const fraction = Math.min(1, Math.max(0, scrollY / Math.max(1, root.scrollHeight - innerHeight)));
    reading.style.transform = 'scaleX(' + fraction + ')';
    let selected =
      nav.filter(({ section }) => section.getBoundingClientRect().top < innerHeight * 0.28).pop() ||
      nav[0];
    if (innerHeight + scrollY >= root.scrollHeight - 4) {
      // Two nearby section anchors can share the same final scroll position on tall displays.
      const target = nav.find((item) => item.link.hash === location.hash);
      const top = target?.section.getBoundingClientRect().top;
      selected = top >= $('header').offsetHeight - 2 && top < innerHeight ? target : nav[nav.length - 1];
    }
    if (activeSection === selected) return;
    activeSection.link.removeAttribute('aria-current');
    selected.link.setAttribute('aria-current', 'location');
    activeSection = selected;
  }
  addEventListener('scroll', markSection, { passive: true });
  addEventListener('hashchange', markSection);
  new ResizeObserver(markSection).observe(document.body);
  addEventListener('resize', markSection);
  $$('dialog').forEach((dialog) => {
    dialog.querySelector('.close').onclick = () => dialog.close();
    dialog.addEventListener('click', (e) => {
      if (e.target !== dialog) return;
      const r = dialog.getBoundingClientRect();
      if (e.clientX < r.left || e.clientY < r.top || e.clientX > r.right || e.clientY > r.bottom)
        dialog.close();
    });
  });
  // The rendered publication records also supply the search index and citations.
  const papers = $$('.paper');
  const venues = {
    CVPR: 'Proceedings of the IEEE/CVF Conference on Computer Vision and Pattern Recognition (CVPR)',
    ECCV: 'European Conference on Computer Vision (ECCV)',
    AAAI: 'Proceedings of the AAAI Conference on Artificial Intelligence',
    ICCA: '2026 IEEE 20th International Conference on Control and Automation (ICCA)',
    IROS: '2025 IEEE/RSJ International Conference on Intelligent Robots and Systems (IROS)',
    ICMA: 'IEEE International Conference on Mechatronics and Automation (ICMA)',
  };
  function plain(el) {
    return el.textContent.trim().replace(/\s+/g, ' ');
  }
  function normalized(value) {
    return value.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
  }
  function proceedings(paper) {
    const { venue, year } = paper.dataset;
    return (venue === 'ICMA' ? year + ' ' : '') + venues[venue];
  }
  const searchText = new Map(
    papers.map((p) => {
      const d = p.dataset;
      const terms = [
        d.keywords,
        plain(p.querySelector('.authors')).startsWith('Xueting Liu,') ? 'first author 第一作者 一作' : '',
        d.short,
        d.doi,
        d.year,
        d.venue,
        proceedings(p),
        d.pages,
        plain(p.querySelector('h3')),
        plain(p.querySelector('.authors')),
        plain(p.querySelector('.venue')),
        p.querySelector('.venue span').dataset.zh,
        p.querySelector('a[href*="arxiv.org"]')?.href,
      ];
      return [p, normalized(terms.join(' '))];
    }),
  );
  function filtering() {
    const year = $('#year').value,
      query = $('#search').value.trim(),
      terms = query.split(/\s+/).map(normalized);
    let n = 0;
    for (const paper of papers) {
      paper.hidden =
        (filter !== 'all' && paper.dataset.category !== filter) ||
        (year !== 'all' && paper.dataset.year !== year) ||
        !terms.every((term) => searchText.get(paper).includes(term));
      if (!paper.hidden) n++;
    }
    $('#empty').hidden = n > 0;
    $('#matches').textContent = zh
      ? '共 ' + n + ' 篇论文'
      : n + (n === 1 ? ' publication' : ' publications');
    $('#reset-papers').hidden = filter === 'all' && year === 'all' && !query;
    $('#export-bib').disabled = !n;
    $('#export-bib').title = zh ? '导出当前结果的 BibTeX' : 'Download citations for the visible papers';
  }
  function chooseFilter(value) {
    filter = value;
    $$('[data-filter]').forEach((b) =>
      b.setAttribute('aria-pressed', String(b.dataset.filter === filter)),
    );
    filtering();
  }
  $$('[data-filter]').forEach((b) => (b.onclick = () => chooseFilter(b.dataset.filter)));
  $('#search').oninput = filtering;
  $('#year').onchange = filtering;
  const compact = $('#compact');
  compact.onclick = () => {
    const active = $('.papers').classList.toggle('compact');
    compact.setAttribute('aria-pressed', String(active));
  };
  function showTopic(topic) {
    $('#year').value = 'all';
    $('#search').value = '';
    chooseFilter(topic);
  }
  $('#reset-papers').onclick = () => {
    showTopic('all');
    $('[data-filter="all"]').focus({ preventScroll: true });
  };
  $$('[data-topic]').forEach((link) => {
    link.onclick = () => showTopic(link.dataset.topic);
  });
  $('.actions .primary').onclick = () => showTopic('all');
  function revealPaper() {
    const target = papers.find((p) => '#' + p.id === location.hash);
    if (target?.hidden) {
      showTopic('all');
      target.scrollIntoView();
    }
  }
  addEventListener('hashchange', revealPaper);
  function citation(paper) {
    const { venue, year, key, pages, doi } = paper.dataset;
    const authors = plain(paper.querySelector('.authors'))
      .split(/,\s*/)
      .map((name) => {
        const split = name.lastIndexOf(' ');
        return name.slice(split + 1) + ', ' + name.slice(0, split);
      });
    const data = {
      author: authors.join(' and '),
      title: '{' + plain(paper.querySelector('h3')) + '}',
      booktitle: proceedings(paper),
      year,
      pages: pages.replace('-', '--'),
    };
    if (venue === 'AAAI') Object.assign(data, { volume: 40, number: 6 });
    if (doi) data.doi = doi;
    else data.url = paper.querySelector('a[href*="openaccess.thecvf.com"]').href;
    return (
      '@inproceedings{' +
      key +
      ',\n' +
      Object.entries(data)
        .map(([k, v]) => '  ' + k + ' = {' + v + '}')
        .join(',\n') +
      '\n}'
    );
  }
  $('#export-bib').onclick = () => {
    const selected = papers.filter((p) => !p.hidden);
    if (!selected.length) return;
    const blob = new Blob([selected.map(citation).join('\n\n') + '\n'], {
      type: 'application/x-bibtex;charset=utf-8',
    });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'xueting-liu-' + selected.length + '-papers.bib';
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  };
  $$('[data-details]').forEach(
    (b) =>
      (b.onclick = () => {
        const paper = b.closest('.paper'),
          { short, venue, year, pages } = paper.dataset;
        const volume = venue === 'AAAI' ? ' 40(6)' : venue === 'ECCV' ? ' · LXXVI' : '';
        $('#detailtitle').textContent = short + ' · ' + venue + ' ' + year;
        $('#detailtext').textContent =
          proceedings(paper) +
          volume +
          (zh ? '，第 ' : ', pp. ') +
          pages.replace('-', '–') +
          (zh ? ' 页。' : '.');
        $('#bib').textContent = citation(paper);
        $('#copy').textContent = zh ? '复制 BibTeX' : 'Copy BibTeX';
        $('#details').showModal();
      }),
  );
  $('#close').onclick = () => $('#details').close();
  $('#copy').onclick = async () => {
    try {
      await navigator.clipboard.writeText($('#bib').textContent);
      $('#copy').textContent = zh ? '已复制' : 'Copied';
    } catch (e) {
      const r = document.createRange();
      r.selectNodeContents($('#bib'));
      getSelection().removeAllRanges();
      getSelection().addRange(r);
      $('#copy').textContent = zh ? '已选中，请手动复制' : 'Selected — press Ctrl+C';
    }
  };
  const answers = {
    motion: [
      'Xueting studies how to recognize actions from sequences of joint positions. Other work covers underwater vision, facial expressions and visual cognition.',
      '主要研究如何从关节位置的连续变化中识别动作，也关注水下视觉、面部表情识别和视觉认知。',
    ],
    phys: [
      'PhysFlowNet uses physics and frequency information to recognize objects in underwater images. Xueting Liu is the first author of this ECCV 2026 paper.',
      'PhysFlowNet（ECCV 2026）结合物理先验和频谱信息来识别水下图像中的物体。Xueting Liu 是第一作者。',
    ],
    spectral: [
      'Spectral Scalpel uses frequency-selective filters to distinguish adjacent actions in sequences of human poses. It appeared at CVPR 2026.',
      'Spectral Scalpel（CVPR 2026）用频率选择性滤波区分人体骨架序列中相邻的动作。',
    ],
    lady: [
      'LaDy uses Lagrangian dynamics to model motion across joints and over time for action segmentation. Xueting Liu is the second author of this CVPR 2026 paper.',
      'LaDy（CVPR 2026）将拉格朗日动力学用于骨架动作分割，研究关节之间的关系及其随时间的变化。Xueting Liu 是第二作者。',
    ],
    edge: [
      'Edge-Accelerated Underwater Object Detection for AUVs (ICMA 2026) explores how to deploy and evaluate a detector on an underwater vehicle’s onboard hardware.',
      'Edge-Accelerated Underwater Object Detection for AUVs（ICMA 2026）研究如何将水下目标检测系统部署在自主水下航行器的边缘设备上，并验证部署效果。',
    ],
    icca: [
      'The ICCA 2026 paper describes an interactive system that uses visual tasks to assess visual-cognitive abilities in children with autism spectrum disorder.',
      '这篇 ICCA 2026 论文介绍了一套交互系统，通过视觉任务评估孤独症谱系障碍儿童的视觉认知能力。',
    ],
    hkafer: [
      'HKAFER (AAAI 2026) studies how to adapt vision models for facial expression recognition using heterogeneous Kronecker adaptation and a small set of trainable parameters.',
      'HKAFER（AAAI 2026）用异构克罗内克适配方法微调视觉模型，以较少的可训练参数完成面部表情识别。',
    ],
    wfda: [
      'WFDA (IROS 2025) decomposes image features into frequency bands using wavelets, then combines those features for underwater object detection.',
      'WFDA（IROS 2025）通过小波变换把图像特征分解到不同频段，再融合这些特征用于水下目标检测。',
    ],
    had: [
      'HAD-Net (ICMA 2025) combines attention mechanisms in a dynamic network for object detection on autonomous underwater vehicles.',
      'HAD-Net（ICMA 2025）使用混合注意力驱动的动态网络，让自主水下航行器识别水下目标。',
    ],
    pid: [
      'The ICMA 2024 study investigates fuzzy PID control for an ellipsoidal underwater robot.',
      '这篇 ICMA 2024 论文研究椭球形水下机器人的模糊 PID 控制系统。',
    ],
    cvpr: [
      'The two CVPR 2026 papers are LaDy and Spectral Scalpel. Both study where actions begin and end in a skeleton sequence.',
      'CVPR 2026 的两篇论文是 LaDy 和 Spectral Scalpel，都研究如何在骨架序列中找出动作的起止位置。',
    ],
    underwater: [
      'The underwater papers cover robot control (2024), WFDA and HAD-Net (2025), and PhysFlowNet and edge deployment (2026). Xueting Liu is first author on all five.',
      '5 篇水下研究包括 2024 年的模糊 PID 控制、2025 年的 WFDA 和 HAD-Net，以及 2026 年的 PhysFlowNet 和边缘部署研究。Xueting Liu 是这 5 篇论文的第一作者。',
    ],
    unknown: [
      'Try a paper title, a method such as WFDA, or a topic such as underwater vision.',
      '可以输入论文标题、方法名（例如 WFDA），或输入“水下”“动作分割”等研究主题。',
    ],
    initial: [
      'Ask about a paper by title or choose a topic above.',
      '可以输入论文题名或简称，也可以选择上面的话题。',
    ],
  };
  function respond(k) {
    answerKey = k;
    $$('[data-question]').forEach((b) =>
      b.setAttribute('aria-pressed', String(k === b.dataset.question)),
    );
    const el = $('#answer');
    el.textContent = answers[k || 'initial'][+zh];
    const paper = $('#paper-' + k);
    if (paper) {
      const a = document.createElement('a');
      a.href = '#' + paper.id;
      a.textContent = zh ? '查看论文 ↑' : 'View publication ↑';
      a.onclick = () => {
        if (paper.hidden) showTopic('all');
      };
      el.append(' ', a);
    } else if (k === 'cvpr' || k === 'underwater' || k === 'motion') {
      const a = document.createElement('a');
      a.href = k === 'motion' ? '#research' : '#publications';
      a.textContent = k === 'motion'
        ? (zh ? '浏览研究方向 ↑' : 'Explore research ↑')
        : (zh ? '查看相关论文 ↑' : 'See related papers ↑');
      if (k !== 'motion') a.onclick = () => showTopic(k === 'cvpr' ? 'motion' : 'vision');
      el.append(' ', a);
    }
  }
  $$('[data-question]').forEach((b) => (b.onclick = () => respond(b.dataset.question)));
  function findAnswer(q) {
    const s = normalized(q);
    const paper = papers.find(
      (p) =>
        s.includes(normalized(p.dataset.short)) || s.includes(normalized(plain(p.querySelector('h3')))),
    );
    if (paper) return paper.id.slice(6);
    if (/scalpel|频谱手术刀|相邻动作/.test(s)) return 'spectral';
    if (/lagrangian|拉格朗日/.test(s)) return 'lady';
    if (/physflow|eccv|物理先验/.test(s)) return 'phys';
    if (/wavelet|小波|iros/.test(s)) return 'wfda';
    if (/hybridattention|混合注意力/.test(s)) return 'had';
    if (/edge|部署|边缘|加速/.test(s)) return 'edge';
    if (/pid|ellipsoid|椭球|模糊控制/.test(s)) return 'pid';
    if (/aaai|facial|expression|表情/.test(s)) return 'hkafer';
    if (/icca|autism|cognitive|视觉认知|孤独症|自闭症/.test(s)) return 'icca';
    if (/underwater|水下|firstauthor|第一作者|一作/.test(s)) return 'underwater';
    if (/cvpr|动作分割|actionsegmentation/.test(s)) return 'cvpr';
    return /research|motion|action|方向|动作|研究/.test(s) ? 'motion' : 'unknown';
  }
  $('#ask').onsubmit = (e) => {
    e.preventDefault();
    const query = $('#question').value.trim();
    if (!query) return;
    respond(findAnswer(query));
    $('#question').value = '';
  };
  setTheme(root.dataset.theme === 'dark');
  setLanguage();
  revealPaper();
  markSection();
})();
