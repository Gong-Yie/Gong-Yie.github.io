(function () {
  'use strict';

  /* --------------------------------------------------------------------------
   * 1. Theme Toggle (Light / Dark)
   * -------------------------------------------------------------------------- */
  function initThemeToggle() {
    var btn = document.getElementById('theme-toggle');
    if (!btn) return;

    btn.addEventListener('click', function () {
      var current = document.documentElement.getAttribute('data-theme') || 'light';
      var next = current === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', next);
      try {
        localStorage.setItem('gy-theme', next);
      } catch (e) {}
      window.dispatchEvent(new CustomEvent('gy:themechange', { detail: { theme: next } }));
    });
  }

  /* --------------------------------------------------------------------------
   * 2. Back to Top
   * -------------------------------------------------------------------------- */
  function initBackToTop() {
    var btn = document.getElementById('back-to-top');
    if (!btn) return;
    btn.addEventListener('click', function () {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  /* --------------------------------------------------------------------------
   * 3. KaTeX Math Rendering
   * -------------------------------------------------------------------------- */
  function renderMath() {
    if (typeof window.katex === 'undefined') return;
    var nodes = document.querySelectorAll('.gy-math-inline, .gy-math-display');
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      if (el.getAttribute('data-rendered') === '1') continue;
      var isDisplay = el.classList.contains('gy-math-display');
      var tex = el.textContent || '';
      try {
        window.katex.render(tex, el, {
          displayMode: isDisplay,
          throwOnError: false,
          strict: false
        });
        el.setAttribute('data-rendered', '1');
      } catch (err) {
        // Keep raw TeX visible if KaTeX fails
      }
    }
  }

  /* --------------------------------------------------------------------------
   * 4. Code Block Toolbar (Language Badge + Line Count + Copy Button)
   * -------------------------------------------------------------------------- */
  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text);
    }
    return new Promise(function (resolve, reject) {
      try {
        var ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.left = '-9999px';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        resolve();
      } catch (e) {
        reject(e);
      }
    });
  }

  function enhanceCodeBlocks() {
    var container = document.getElementById('post-content');
    if (!container) return;

    var figures = container.querySelectorAll('figure.highlight');
    figures.forEach(function (fig) {
      if (fig.querySelector('.code-header')) return;

      var lang = 'TEXT';
      fig.classList.forEach(function (cls) {
        if (cls !== 'highlight' && cls !== 'plain') {
          lang = cls.toUpperCase();
        }
      });

      var codeCell = fig.querySelector('td.code pre');
      var codeText = '';
      var lineCount = 0;

      if (codeCell) {
        var lines = codeCell.querySelectorAll('.line');
        if (lines.length > 0) {
          lineCount = lines.length;
          codeText = Array.prototype.map.call(lines, function (l) {
            return l.textContent;
          }).join('\n');
        } else {
          codeText = codeCell.textContent || '';
          lineCount = codeText ? codeText.split('\n').length : 0;
        }
      }

      var header = buildCodeHeader(lang, lineCount, codeText);
      fig.insertBefore(header, fig.firstChild);
    });

    // Fallback for plain <pre><code> blocks (outside figure.highlight)
    var pres = container.querySelectorAll('pre');
    pres.forEach(function (pre) {
      if (pre.closest('figure.highlight') || pre.parentElement.classList.contains('code-wrap')) return;
      var codeEl = pre.querySelector('code');
      if (!codeEl) return;

      var lang = 'CODE';
      codeEl.classList.forEach(function (cls) {
        if (cls.indexOf('language-') === 0) {
          lang = cls.replace('language-', '').toUpperCase();
        }
      });

      var codeText = codeEl.textContent || '';
      var lineCount = codeText.trimEnd().split('\n').length;

      var wrap = document.createElement('div');
      wrap.className = 'code-wrap';
      pre.parentNode.insertBefore(wrap, pre);
      wrap.appendChild(buildCodeHeader(lang, lineCount, codeText));
      wrap.appendChild(pre);
    });
  }

  function buildCodeHeader(lang, lineCount, codeText) {
    var header = document.createElement('div');
    header.className = 'code-header mono-meta';

    var left = document.createElement('span');
    left.className = 'code-lang';
    left.textContent = lineCount > 0 ? lang + ' · ' + lineCount + 'L' : lang;

    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'code-copy-btn mono-meta';
    btn.textContent = 'COPY';
    btn.setAttribute('aria-label', '复制代码');

    var resetTimer = null;
    btn.addEventListener('click', function () {
      copyText(codeText).then(function () {
        btn.textContent = 'COPIED ✓';
        btn.classList.add('is-copied');
        clearTimeout(resetTimer);
        resetTimer = setTimeout(function () {
          btn.textContent = 'COPY';
          btn.classList.remove('is-copied');
        }, 1800);
      }).catch(function () {
        btn.textContent = 'FAILED';
        clearTimeout(resetTimer);
        resetTimer = setTimeout(function () {
          btn.textContent = 'COPY';
        }, 1800);
      });
    });

    header.appendChild(left);
    header.appendChild(btn);
    return header;
  }

  /* --------------------------------------------------------------------------
   * 5. Sticky & Floating Table of Contents + Reading Progress
   * -------------------------------------------------------------------------- */
  function initPostReadingFeatures() {
    var content = document.getElementById('post-content');
    if (!content) return;

    initReadingProgress(content);
    initTOC(content);
  }

  function initReadingProgress(content) {
    var bar = document.getElementById('reading-progress');
    var pctLabel = document.getElementById('toc-percent');
    if (!bar && !pctLabel) return;

    function updateProgress() {
      var rect = content.getBoundingClientRect();
      var total = content.offsetHeight - window.innerHeight * 0.65;
      var scrolled = window.scrollY - (content.offsetTop - 80);
      var ratio = total <= 0 ? (rect.top < 0 ? 1 : 0) : Math.max(0, Math.min(1, scrolled / total));
      var pct = Math.round(ratio * 100);
      if (bar) bar.style.transform = 'scaleX(' + ratio.toFixed(4) + ')';
      if (pctLabel) pctLabel.textContent = pct + '%';
    }

    var ticking = false;
    window.addEventListener('scroll', function () {
      if (!ticking) {
        window.requestAnimationFrame(function () {
          updateProgress();
          ticking = false;
        });
        ticking = true;
      }
    }, { passive: true });
    updateProgress();
  }

  function slugify(text, usedIds) {
    var base = String(text || '')
      .trim()
      .toLowerCase()
      .replace(/[^\w\u4e00-\u9fff\s-]/g, '')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-') || 'section';
    var id = base;
    var count = 1;
    while (usedIds[id]) {
      id = base + '-' + (++count);
    }
    usedIds[id] = true;
    return id;
  }

  function initTOC(content) {
    var aside = document.getElementById('post-toc-aside');
    var navDesktop = document.getElementById('toc-nav');
    var navDrawer = document.getElementById('toc-drawer-nav');
    var fab = document.getElementById('toc-fab');
    var drawer = document.getElementById('toc-drawer');
    var backdrop = document.getElementById('toc-drawer-backdrop');
    var closeBtn = document.getElementById('toc-drawer-close');
    var layout = document.getElementById('post-layout');

    if (!aside || !navDesktop) return;

    var headings = Array.prototype.slice.call(content.querySelectorAll('h2, h3, h4'));
    if (headings.length < 2) {
      return;
    }

    var usedIds = {};
    headings.forEach(function (h) {
      if (h.id && !usedIds[h.id]) {
        usedIds[h.id] = true;
      } else {
        h.id = slugify(h.textContent, usedIds);
      }
    });

    var minLevel = Math.min.apply(null, headings.map(function (h) {
      return Number(h.tagName.charAt(1));
    }));

    function buildList(targetNav, onItemClick) {
      var ul = document.createElement('ul');
      ul.className = 'toc-list';

      headings.forEach(function (h) {
        var level = Number(h.tagName.charAt(1)) - minLevel;
        var li = document.createElement('li');
        li.className = 'toc-item toc-level-' + Math.min(2, level);

        var a = document.createElement('a');
        a.className = 'toc-link';
        a.href = '#' + h.id;
        a.setAttribute('data-target', h.id);
        a.textContent = h.textContent.replace(/#$/, '').trim();

        a.addEventListener('click', function (e) {
          e.preventDefault();
          var targetEl = document.getElementById(h.id);
          if (targetEl) {
            var top = targetEl.getBoundingClientRect().top + window.scrollY - 82;
            window.scrollTo({ top: top, behavior: 'smooth' });
            history.replaceState(null, '', '#' + h.id);
          }
          if (onItemClick) onItemClick();
        });

        li.appendChild(a);
        ul.appendChild(li);
      });

      targetNav.innerHTML = '';
      targetNav.appendChild(ul);
    }

    function openDrawer() {
      if (!drawer || !backdrop || !fab) return;
      drawer.hidden = false;
      backdrop.hidden = false;
      fab.setAttribute('aria-expanded', 'true');
      document.body.classList.add('toc-open');
    }

    function closeDrawer() {
      if (!drawer || !backdrop || !fab) return;
      drawer.hidden = true;
      backdrop.hidden = true;
      fab.setAttribute('aria-expanded', 'false');
      document.body.classList.remove('toc-open');
    }

    buildList(navDesktop);
    if (navDrawer) buildList(navDrawer, closeDrawer);

    aside.hidden = false;
    if (fab) fab.hidden = false;
    if (layout) layout.classList.add('has-toc');

    if (fab) fab.addEventListener('click', openDrawer);
    if (closeBtn) closeBtn.addEventListener('click', closeDrawer);
    if (backdrop) backdrop.addEventListener('click', closeDrawer);
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') closeDrawer();
    });

    // Scroll spy via IntersectionObserver + fallback scroll check
    var allLinks = document.querySelectorAll('.toc-link');
    function setActive(id) {
      allLinks.forEach(function (link) {
        if (link.getAttribute('data-target') === id) {
          link.classList.add('is-active');
        } else {
          link.classList.remove('is-active');
        }
      });
    }

    if (headings.length > 0) {
      setActive(headings[0].id);
    }

    if ('IntersectionObserver' in window) {
      var observer = new IntersectionObserver(function (entries) {
        var visible = entries.filter(function (e) { return e.isIntersecting; });
        if (visible.length > 0) {
          visible.sort(function (a, b) {
            return a.boundingClientRect.top - b.boundingClientRect.top;
          });
          setActive(visible[0].target.id);
        }
      }, {
        rootMargin: '-84px 0px -65% 0px',
        threshold: 0
      });

      headings.forEach(function (h) { observer.observe(h); });
    }
  }

  /* --------------------------------------------------------------------------
   * 6. Hero Phase-Portrait Interactive Canvas
   * -------------------------------------------------------------------------- */
  function initPhaseCanvas() {
    var canvas = document.getElementById('phase-canvas');
    if (!canvas || !canvas.getContext) return;

    var coordsEl = document.getElementById('phase-coords');
    var ctx = canvas.getContext('2d');
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var width = 0;
    var height = 0;
    var phase = 0.6;
    var pointer = null;
    var reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var rafId = null;

    function getColors() {
      var styles = getComputedStyle(document.documentElement);
      return {
        accent: styles.getPropertyValue('--accent').trim() || '#1B4FD8',
        line: styles.getPropertyValue('--line').trim() || '#DFE4EC',
        faint: styles.getPropertyValue('--ink-faint').trim() || '#8795A6',
        muted: styles.getPropertyValue('--ink-muted').trim() || '#526071'
      };
    }

    function resize() {
      var rect = canvas.getBoundingClientRect();
      width = rect.width;
      height = rect.height;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      draw();
    }

    function draw() {
      if (!width || !height) return;
      var c = getColors();
      ctx.clearRect(0, 0, width, height);

      var cx = width * 0.5;
      var cy = height * 0.5;

      // Axes
      ctx.strokeStyle = c.line;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(12, cy);
      ctx.lineTo(width - 12, cy);
      ctx.moveTo(cx, 12);
      ctx.lineTo(cx, height - 12);
      ctx.stroke();

      // Subtle vector field ticks
      ctx.strokeStyle = c.faint;
      ctx.globalAlpha = 0.32;
      var cols = 10;
      var rows = 6;
      for (var ix = 1; ix < cols; ix++) {
        for (var iy = 1; iy < rows; iy++) {
          var gx = (width / cols) * ix;
          var gy = (height / rows) * iy;
          var nx = (gx - cx) / (width * 0.42);
          var ny = (gy - cy) / (height * 0.42);
          var vx = ny;
          var vy = -0.32 * ny - Math.sin(nx * 1.4);
          var mag = Math.hypot(vx, vy) || 1;
          var len = 5;
          ctx.beginPath();
          ctx.moveTo(gx - (vx / mag) * len * 0.5, gy - (vy / mag) * len * 0.5);
          ctx.lineTo(gx + (vx / mag) * len * 0.5, gy + (vy / mag) * len * 0.5);
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;

      // Damped spiral trajectories (multiple initial angles)
      var arms = [0, Math.PI];
      arms.forEach(function (offset, idx) {
        ctx.beginPath();
        ctx.strokeStyle = idx === 0 ? c.accent : c.muted;
        ctx.globalAlpha = idx === 0 ? 0.9 : 0.42;
        ctx.lineWidth = idx === 0 ? 1.6 : 1.1;

        var steps = 160;
        var lastX = cx;
        var lastY = cy;
        for (var s = 0; s <= steps; s++) {
          var t = s * 0.055;
          var amp = Math.exp(-0.18 * t);
          var px = cx + Math.cos(t + phase + offset) * amp * (width * 0.36);
          var py = cy + Math.sin(t * 1.08 + phase + offset) * amp * (height * 0.38);
          if (s === 0) {
            ctx.moveTo(px, py);
          } else {
            ctx.lineTo(px, py);
          }
          if (s === 0) {
            lastX = px;
            lastY = py;
          }
        }
        ctx.stroke();

        // Leading tracer dot on primary arm
        if (idx === 0) {
          ctx.globalAlpha = 1;
          ctx.fillStyle = c.accent;
          ctx.beginPath();
          ctx.arc(lastX, lastY, 3, 0, Math.PI * 2);
          ctx.fill();
        }
      });

      // Center equilibrium node
      ctx.globalAlpha = 1;
      ctx.fillStyle = c.accent;
      ctx.beginPath();
      ctx.arc(cx, cy, 2.2, 0, Math.PI * 2);
      ctx.fill();

      // Interactive cursor crosshair
      if (pointer) {
        ctx.strokeStyle = c.accent;
        ctx.globalAlpha = 0.45;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(pointer.x, 8);
        ctx.lineTo(pointer.x, height - 8);
        ctx.moveTo(8, pointer.y);
        ctx.lineTo(width - 8, pointer.y);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.globalAlpha = 1;
      }
    }

    function tick() {
      phase += 0.008;
      draw();
      rafId = window.requestAnimationFrame(tick);
    }

    canvas.addEventListener('mousemove', function (e) {
      var rect = canvas.getBoundingClientRect();
      var x = e.clientX - rect.left;
      var y = e.clientY - rect.top;
      pointer = { x: x, y: y };
      if (coordsEl && width && height) {
        var normX = ((x - width * 0.5) / (width * 0.4)).toFixed(2);
        var normV = (-(y - height * 0.5) / (height * 0.4)).toFixed(2);
        coordsEl.textContent = 'x: ' + normX + ', v: ' + normV;
      }
      if (reducedMotion) draw();
    });

    canvas.addEventListener('mouseleave', function () {
      pointer = null;
      if (coordsEl) coordsEl.textContent = 'x: 0.00, v: 0.00';
      if (reducedMotion) draw();
    });

    window.addEventListener('resize', resize);
    window.addEventListener('gy:themechange', draw);

    resize();
    if (!reducedMotion) {
      rafId = window.requestAnimationFrame(tick);
    }

    window.addEventListener('beforeunload', function () {
      if (rafId) window.cancelAnimationFrame(rafId);
    });
  }

  /* --------------------------------------------------------------------------
   * Boot
   * -------------------------------------------------------------------------- */
  function boot() {
    initThemeToggle();
    initBackToTop();
    enhanceCodeBlocks();
    initPostReadingFeatures();
    initPhaseCanvas();
    renderMath();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
  window.addEventListener('load', renderMath);
})();
