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
    respond(answerKey);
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
  const nav = $$('#menu a').map((link) => ({ link, section: $(link.hash) }));
  function markSection() {
    let selected =
      nav.filter(({ section }) => section.getBoundingClientRect().top < innerHeight * 0.28).pop() ||
      nav[0];
    if (innerHeight + scrollY >= root.scrollHeight - 4) {
      // Two nearby section anchors can share the same final scroll position on tall displays.
      const target = nav.find((item) => item.link.hash === location.hash);
      const top = target?.section.getBoundingClientRect().top;
      selected = top >= $('header').offsetHeight - 2 && top < innerHeight ? target : nav[nav.length - 1];
    }
    for (const item of nav) {
      if (item === selected) item.link.setAttribute('aria-current', 'location');
      else item.link.removeAttribute('aria-current');
    }
  }
  addEventListener('scroll', markSection, { passive: true });
  addEventListener('hashchange', markSection);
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
  function filtering() {
    $$('.paper').forEach((p) => {
      p.hidden =
        (filter !== 'all' && p.dataset.category !== filter) ||
        !(p.dataset.keywords + ' ' + p.textContent)
          .toLowerCase()
          .includes($('#search').value.trim().toLowerCase());
    });
    $('#empty').hidden = $$('.paper').some((p) => !p.hidden);
  }
  $$('[data-filter]').forEach(
    (b) =>
      (b.onclick = () => {
        filter = b.dataset.filter;
        $$('[data-filter]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
        filtering();
      }),
  );
  $('#search').oninput = filtering;
  const entries = {
    spectral: {
      title: 'Spectral Scalpel · CVPR 2026',
      text: 'Proceedings of CVPR 2026, pp. 12849–12859. Citation from the CVF publication record.',
      bib: '@InProceedings{Ji_2026_CVPR,\n  author = {Ji, Haoyu and Chen, Bowen and Yang, Zhihao and Huang, Wenze and Gao, Yu and Liu, Xueting and Ren, Weihong and Wang, Zhiyong and Liu, Honghai},\n  title = {Spectral Scalpel: Amplifying Adjacent Action Discrepancy via Frequency-Selective Filtering for Skeleton-Based Action Segmentation},\n  booktitle = {Proceedings of the IEEE/CVF Conference on Computer Vision and Pattern Recognition (CVPR)},\n  year = {2026},\n  pages = {12849--12859}\n}',
    },
    phys: {
      title: 'PhysFlowNet · ECCV 2026',
      text: 'ECCV 2026, Part LXXVI, pp. 613–631. DOI: 10.1007/978-3-032-37038-9_35 (DBLP).',
      bib: '@inproceedings{Liu2026PhysFlowNet,\n  author = {Liu, Xueting and Ji, Haoyu and Huang, Wenze and Yang, Zhihao and Gao, Yu and Ren, Weihong and Wang, Zhiyong and Liu, Honghai},\n  title = {PhysFlowNet: Learning Canonical Latent Manifolds via Spatio-Spectral Physics Priors for Underwater Object Detection},\n  booktitle = {European Conference on Computer Vision (ECCV)},\n  year = {2026},\n  pages = {613--631},\n  doi = {10.1007/978-3-032-37038-9_35}\n}',
    },
  };
  $$('[data-details]').forEach(
    (b) =>
      (b.onclick = () => {
        const e = entries[b.dataset.details];
        $('#detailtitle').textContent = e.title;
        $('#detailtext').textContent = zh
          ? b.dataset.details === 'phys'
            ? 'ECCV 2026 论文集，第 LXXVI 分册，第 613–631 页。'
            : 'CVPR 2026 论文集，第 12849–12859 页。'
          : e.text;
        $('#bib').textContent = e.bib;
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
      'Current research focuses on human action understanding, particularly skeleton-based temporal action segmentation and multimodal representations. Earlier work investigated robust underwater visual perception.',
      '目前主要研究人体动作理解，尤其是基于骨架的时序动作分割和多模态表征。此前也开展了鲁棒水下视觉感知研究。',
    ],
    spectral: [
      'Spectral Scalpel (CVPR 2026) studies frequency-selective filtering to distinguish neighboring actions in long skeleton sequences. The project page links to the paper and code.',
      'Spectral Scalpel（CVPR 2026）通过频率选择性滤波增强长骨架序列相邻动作的差异。项目页提供 CVF 出版记录及代码链接。',
    ],
    phys: [
      'PhysFlowNet (ECCV 2026) studies physics-guided latent representations for underwater object detection. Xueting Liu is the first author. The project page links to the proceedings.',
      'PhysFlowNet（ECCV 2026）研究物理先验引导的潜在表征与水下目标检测，Xueting Liu 为第一作者。项目页提供出版记录。',
    ],
    unknown: [
      'I can answer questions about Xueting’s research focus, Spectral Scalpel and PhysFlowNet. Choose one of the topics above.',
      '这里可以查询研究方向、Spectral Scalpel 和 PhysFlowNet，请选择上方的话题。',
    ],
    initial: ['What would you like to know about Xueting’s research?', '请选择话题，或询问代表性论文。'],
  };
  function respond(k) {
    answerKey = k;
    $$('[data-question]').forEach((b) =>
      b.setAttribute('aria-pressed', String(k === b.dataset.question)),
    );
    $('#answer').textContent = answers[k || 'initial'][+zh];
  }
  $$('[data-question]').forEach((b) => (b.onclick = () => respond(b.dataset.question)));
  $('#ask').onsubmit = (e) => {
    e.preventDefault();
    let q = $('#question').value.toLowerCase().trim();
    if (!q) return;
    respond(
      /spectral|scalpel|频谱|频率|cvpr|动作分割/.test(q)
        ? 'spectral'
        : /physflow|underwater|水下|eccv/.test(q)
          ? 'phys'
          : /research|motion|action|方向|动作|研究/.test(q)
            ? 'motion'
            : 'unknown',
    );
    $('#question').value = '';
  };
  setTheme(root.dataset.theme === 'dark');
  setLanguage();
  markSection();
})();
