/**
 * @author guozhian
 * @email  guo.zhian@163.com
 */
/* 知识点详情页逻辑：展示讲解、易错提醒、参考资料原页（图/公式）、相关练习 */
(function () {
  'use strict';
  var VALID = { math: '数学', physics: '物理', chemistry: '化学', chinese: '语文', english: '英语', history: '历史', politics: '道德与法治' };
  var $ = function (s) { return document.querySelector(s); };
  var esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  function param(name) {
    var m = new RegExp('[?&]' + name + '=([^&]*)').exec(location.search);
    return m ? decodeURIComponent(m[1].replace(/\+/g, ' ')) : '';
  }

  var sid = param('s'), kp = param('kp');
  var app = $('#app');
  var back = $('#backLink');
  if (back) back.href = (VALID[sid] ? sid : 'math') + '.html';

  if (!VALID[sid] || !kp) {
    app.innerHTML = '<div class="card"><h2 style="margin-bottom:8px">参数不完整</h2>' +
      '<p class="muted">请从科目页点击某个知识点标题进入详情页。</p>' +
      '<p style="margin-top:16px"><a class="btn" style="display:inline-block;text-decoration:none" href="index.html">返回学习中心</a></p></div>';
    return;
  }

  // 只加载当前科目的题库数据，避免把 7 科数据全部拉进来
  var sc = document.createElement('script');
  sc.src = 'data/' + sid + '.js';
  sc.onload = render;
  sc.onerror = function () { app.innerHTML = '<div class="card">科目数据加载失败，请返回重试。</div>'; };
  document.head.appendChild(sc);

  // 只抽取「公式串」（连续的非中文字符且含运算/关系符号），避免把定义句、易错反例当公式
  function extractFormulas(text) {
    var re = /[A-Za-z0-9₀-₉²³√±△≥≤≠≈=+\-*/^·×÷()（）\[\]{},，、\s]{4,}/g;
    var out = [], seen = {}, m;
    while ((m = re.exec(String(text || ''))) !== null) {
      var s = m[0].replace(/^[\s,，、]+|[\s,，、]+$/g, '').trim();
      if (s.length < 4 || s.length > 60 || seen[s]) continue;
      if (!/[=＝²³₀-₉√±△≥≤≠≈×÷∝∠⊙]/.test(s)) continue;
      if (!/[A-Za-z0-9]/.test(s)) continue;
      seen[s] = 1; out.push(s);
      if (out.length >= 6) break;
    }
    return out;
  }

  function render() {
    var DATA = window['DATA_' + sid.toUpperCase()];
    if (!DATA) { app.innerHTML = '<div class="card">科目数据加载失败，请返回重试。</div>'; return; }

    var point = null, chapter = '';
    for (var i = 0; i < DATA.knowledge.length && !point; i++) {
      var ch = DATA.knowledge[i];
      for (var j = 0; j < ch.points.length; j++) {
        if (ch.points[j].title === kp) { point = ch.points[j]; chapter = ch.chapter; break; }
      }
    }
    if (!point) {
      app.innerHTML = '<div class="card"><h2 style="margin-bottom:8px">未找到该知识点</h2><p class="muted">' + esc(kp) + '</p>' +
        '<p style="margin-top:16px"><a class="btn" style="display:inline-block;text-decoration:none" href="' + sid + '.html">返回' + VALID[sid] + '</a></p></div>';
      return;
    }
    document.title = kp + ' · 九上期末复习';

    var cleared = false;
    try {
      cleared = (JSON.parse(localStorage.getItem('jius_review_' + sid) || '{}').cleared || []).indexOf(kp) >= 0;
    } catch (e) {}

    var ref = (window.KP_DETAIL && window.KP_DETAIL[sid] && window.KP_DETAIL[sid][kp]) || null;
    var formulas = extractFormulas(point.content || '');
    var keyPoints = [];
    if (!formulas.length) {
      keyPoints = String(point.content || '').split(/[；;。\n]/)
        .map(function (x) { return x.trim(); })
        .filter(function (x) { return x.length >= 8 && x.length <= 60; })
        .slice(0, 4);
    }
    var qs = (DATA.practice || []).filter(function (q) { return q.kp === kp; }).slice(0, 8);
    var LV = { '基础': '基础 · 12分', '中等': '提高 · 16分', '较难': '难点 · 20分' };

    var h = '';
    h += '<div class="crumb"><a href="index.html">学习中心</a> / <a href="' + sid + '.html">' + VALID[sid] + '</a> / ' + esc(chapter) + ' / 知识点详情</div>';
    h += '<div class="detail-title">' + esc(kp) + (cleared ? ' <span class="badge-cleared">✓ 已通关</span>' : '') + '</div>';
    h += '<div class="detail-chapter">' + esc(chapter) + '</div>';

    h += '<div class="detail-card"><h3>📘 知识点讲解</h3>' +
      '<div class="detail-text">' + esc(point.content || '') + '</div>' +
      (point.tip ? '<div class="tip-box">💡 <b>易错提醒：</b>' + esc(point.tip) + '</div>' : '') + '</div>';

    if (formulas.length) {
      h += '<div class="detail-card"><h3>🧮 重点公式</h3>';
      formulas.forEach(function (f) { h += '<div class="formula-box">' + esc(f) + '</div>'; });
      h += '<div class="img-note">以上从本知识点讲解中提取，配合下方参考资料原页一起记忆。</div></div>';
    } else if (keyPoints.length) {
      h += '<div class="detail-card"><h3>📌 必背要点</h3>';
      keyPoints.forEach(function (k) { h += '<div class="key-point">' + esc(k) + '</div>'; });
      h += '<div class="img-note">从本知识点讲解中拆分的记忆要点，结合下方参考资料原页一起背诵。</div></div>';
    }

    h += '<div class="detail-card"><h3>🖼️ 参考资料原页（图 / 公式 / 表格）</h3>';
    if (ref && ref.img) {
      h += '<img class="ref-img" src="' + esc(ref.img) + '" alt="' + esc(kp) + ' 参考资料第' + ref.p + '页">';
      h += '<div style="margin-top:10px"><button class="zoom-btn" type="button" id="zoomBtn">🔍 点击放大查看原页</button></div>';
      h += '<div class="img-note">来源：九上《' + esc(VALID[sid]) + '》知识点资料 第 ' + ref.p + ' 页 · 点上方按钮或图片可放大查看原书公式、实验装置图与表格</div>';
    } else {
      h += '<div class="muted">该知识点暂无对应的参考资料页面图。</div>';
    }
    h += '</div>';

    h += '<div class="detail-card"><h3>✏️ 相关练习（' + qs.length + ' 题）</h3>';
    if (!qs.length) {
      h += '<div class="muted">该知识点暂无练习题，可返回科目页从「知识点小练习」中选择。</div>';
    } else {
      qs.forEach(function (q, i) {
        var ans = String(q.answer == null ? '' : q.answer);
        if (q.type === 'judge') ans = (ans === '正确' ? '对（正确）' : ans === '错误' ? '错（错误）' : ans);
        h += '<div class="practice-item">' +
          '<div class="practice-q"><span class="tag">' + esc(LV[q.level] || q.level || '') + '</span> ' + (i + 1) + '. ' + esc(q.question) + '</div>';
        if (q.type === 'choice' && q.options && q.options.length) {
          h += '<div class="muted" style="font-size:13px;line-height:1.9">' + q.options.map(function (o) { return esc(o); }).join('　') + '</div>';
        }
        h += '<button class="mini-btn" data-i="' + i + '">查看答案与解析</button>' +
          '<div class="practice-a" id="pa' + i + '"><b>答案：</b>' + esc(ans) + '<br><b>解析：</b>' + esc(q.analysis || '') + '</div></div>';
      });
    }
    h += '</div>';

    h += '<div class="card" style="display:flex;gap:12px;flex-wrap:wrap;align-items:center">' +
      '<a class="btn" style="display:inline-block;text-decoration:none" href="' + sid + '.html?practice=' + encodeURIComponent(kp) + '">去练习这个知识点 →</a>' +
      '<a class="btn ghost" style="display:inline-block;text-decoration:none" href="' + sid + '.html">返回' + VALID[sid] + '知识点清单</a></div>';

    app.innerHTML = h;

    Array.prototype.forEach.call(document.querySelectorAll('.mini-btn'), function (b) {
      b.onclick = function () {
        var box = document.getElementById('pa' + b.getAttribute('data-i'));
        if (!box) return;
        var show = box.classList.toggle('show');
        b.textContent = show ? '收起答案' : '查看答案与解析';
      };
    });

    function openZoom() {
      var srcEl = document.querySelector('.ref-img');
      if (!srcEl) return;
      var m = document.createElement('div');
      m.className = 'img-modal';
      m.innerHTML = '<button class="close" type="button">✕</button><img src="' + esc(srcEl.getAttribute('src')) + '" alt="参考资料原页放大">';
      document.body.appendChild(m);
      function close() {
        if (document.body.contains(m)) document.body.removeChild(m);
        document.removeEventListener('keydown', onk);
      }
      function onk(ev) { if (ev.key === 'Escape') close(); }
      document.addEventListener('keydown', onk);
      // 延迟绑定遮罩关闭，避免"打开图片"的同一次点击立刻把弹窗关掉
      setTimeout(function () {
        m.addEventListener('click', function (e) {
          if (e.target === m || e.target.className === 'close') close();
        });
      }, 0);
    }
    var img = document.querySelector('.ref-img');
    if (img) img.onclick = openZoom;
    var zb = document.getElementById('zoomBtn');
    if (zb) zb.onclick = openZoom;
  }
})();
