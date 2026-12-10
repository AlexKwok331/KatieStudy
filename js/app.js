/**
 * @author guozhian
 * @email  guo.zhian@163.com
 */
/* 九年级上学期期末复习 - 通用交互逻辑 */
(function () {
  'use strict';

  var sid = document.body.getAttribute('data-subject') || '';
  var DATA = window['DATA_' + sid.toUpperCase()];
  if (!DATA) { document.body.innerHTML = '<div style="padding:40px">题库数据加载失败，请检查 data/' + sid + '.js</div>'; return; }

  var KEY = 'jius_review_' + sid;
  var LEVEL_SCORE = { '基础': 12, '中等': 16, '较难': 20 };
  var LEVEL_LABEL = { '基础': '基础', '中等': '提高', '较难': '难点' };
  function qScore(q) { return LEVEL_SCORE[q.level] || 12; }
  function levelLabel(lv) { return LEVEL_LABEL[lv] || lv || '基础'; }
  var $ = function (s) { return document.querySelector(s); };
  var $$ = function (s) { return Array.prototype.slice.call(document.querySelectorAll(s)); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };

  function loadStore() {
    try {
      var s = JSON.parse(localStorage.getItem(KEY) || '{}');
      return { history: s.history || [], wrongCounts: s.wrongCounts || {}, mastered: s.mastered || [], cleared: s.cleared || [] };
    } catch (e) { return { history: [], wrongCounts: {}, mastered: [], cleared: [] }; }
  }
  var store = loadStore();
  function saveStore() { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) {} }

  function shuffle(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function cleanAns(s) {
    var t = String(s == null ? '' : s).trim().toLowerCase();
    var map = { '₀': '0', '₁': '1', '₂': '2', '₃': '3', '₄': '4', '₅': '5', '₆': '6', '₇': '7', '₈': '8', '₉': '9', '²': '2', '³': '3', '⁴': '4' };
    t = t.replace(/[₀-₉²³⁴]/g, function (c) { return map[c] || c; });
    t = t.replace(/[（(][^）)]*[）)]/g, '');
    t = t.replace(/[\s，,。．\.、；;：:！!？?"'“”‘’。]/g, '');
    return t;
  }
  function isCorrect(q, val) {
    var a = cleanAns(q.answer), b = cleanAns(val);
    if (!b) return false;
    if (a === b) return true;
    var alts = a.split(/或|\/|∥/).filter(function (x) { return x.length > 1; });
    if (alts.indexOf(b) >= 0) return true;
    if (b.length >= 2 && a.length >= 2 && (a.indexOf(b) >= 0 || b.indexOf(a) >= 0)) return true;
    return false;
  }
  function optionList(q, ans, done) {
    var raw = String(q.answer == null ? '' : q.answer).trim();
    var correct = q.type === 'judge' ? raw.toUpperCase() : raw.charAt(0).toUpperCase();
    var items;
    if (q.type === 'judge') {
      items = [{ k: '正确', label: '对', icon: '✓' }, { k: '错误', label: '错', icon: '✗' }];
    } else {
      items = (q.options || []).map(function (o, i) {
        var key = String.fromCharCode(65 + i);
        return { k: key, label: o.replace(/^[A-D][\.．、]\s*/, ''), icon: key };
      });
    }
    return items.map(function (it) {
      var sel = ans === it.k;
      var cls = 'opt' + (sel ? ' selected' : '');
      if (done) {
        if (it.k.toUpperCase() === correct) cls += ' correct';
        else if (sel) cls += ' wrong';
      }
      return '<button class="' + cls + '" data-opt="' + esc(it.k) + '"' + (done ? ' disabled' : '') +
        '><span class="key">' + esc(it.icon) + '</span><span>' + esc(it.label) + '</span></button>';
    }).join('');
  }
  function kpDetail(kp) {
    for (var i = 0; i < DATA.knowledge.length; i++) {
      var ch = DATA.knowledge[i];
      for (var j = 0; j < ch.points.length; j++) {
        if (ch.points[j].title === kp) return { chapter: ch.chapter, title: kp, content: ch.points[j].content, tip: ch.points[j].tip || '' };
      }
    }
    return null;
  }
  function fmtTime(sec) {
    var m = Math.floor(sec / 60), s = sec % 60;
    return (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
  }

  /* ========== Tab 切换 ========== */
  $$('.tab-btn').forEach(function (b) {
    b.addEventListener('click', function () {
      $$('.tab-btn').forEach(function (x) { x.classList.remove('active'); });
      $$('.tab-panel').forEach(function (x) { x.classList.remove('active'); });
      b.classList.add('active');
      $('#' + b.getAttribute('data-target')).classList.add('active');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  });

  /* ========== 1. 知识点背诵 ========== */
  function renderKnowledge(filter) {
    var f = (filter || '').trim().toLowerCase();
    var html = '', total = 0;
    DATA.knowledge.forEach(function (ch, ci) {
      var pts = ch.points.filter(function (p) {
        return !f || (p.title + p.content + (p.tip || '') + ch.chapter).toLowerCase().indexOf(f) >= 0;
      });
      if (!pts.length) return;
      total += pts.length;
      var done = pts.filter(function (p) { return store.cleared.indexOf(p.title) >= 0; }).length;
      html += '<div class="chapter' + (f ? ' open' : (ci === 0 ? ' open' : '')) + '">' +
        '<button class="chapter-head"><span class="arrow">▶</span>' + esc(ch.chapter) +
        '<span class="cnt">' + done + '/' + pts.length + ' 已通关</span></button><div class="chapter-body">';
      pts.forEach(function (p) {
        var ok = store.cleared.indexOf(p.title) >= 0;
        var dUrl = 'detail.html?s=' + encodeURIComponent(sid) + '&kp=' + encodeURIComponent(p.title);
        html += '<div class="kp"><div class="kp-main"><a class="kp-title kp-link" href="' + dUrl + '" title="点击打开知识点详情页（参考图 / 公式 / 相关练习）">' + esc(p.title) + '<span class="kp-more">📖 查看详情</span></a>' +
          '<div class="kp-content">' + esc(p.content) + '</div>' +
          (p.tip ? '<div class="kp-tip">💡 ' + esc(p.tip) + '</div>' : '') + '</div>' +
          '<button class="master-btn' + (ok ? ' done' : '') + '" data-kp="' + esc(p.title) + '">' + (ok ? '✓ 已通关 · 再练' : '去练习') + '</button></div>';
      });
      html += '</div></div>';
    });
    if (!total) html = '<div class="card muted">没有找到匹配的知识点</div>';
    $('#kpList').innerHTML = html;
    $$('.chapter-head').forEach(function (btn) { btn.onclick = function () { btn.parentNode.classList.toggle('open'); }; });
    $$('.master-btn').forEach(function (btn) {
      btn.onclick = function () { gotoPractice(btn.getAttribute('data-kp')); };
    });
    $$('.kp-content, .kp-tip').forEach(function (el) {
      el.onclick = function () {
        if (document.body.classList.contains('recite')) {
          var box = el.closest('.kp');
          if (box) box.classList.toggle('revealed');
        }
      };
    });
    $('#kpCount').textContent = total + ' 个知识点';
  }
  $('#kpSearch').addEventListener('input', function () { renderKnowledge(this.value); });
  $('#reciteBtn').onclick = function () {
    var on = document.body.classList.toggle('recite');
    this.textContent = on ? '退出背诵模式' : '背诵模式（遮挡自测）';
    $$('.kp').forEach(function (k) { k.classList.remove('revealed'); });
  };
  $('#expandBtn').onclick = function () { $$('.chapter').forEach(function (c) { c.classList.add('open'); }); };
  $('#collapseBtn').onclick = function () { $$('.chapter').forEach(function (c) { c.classList.remove('open'); }); };
  renderKnowledge('');
  fillPrSelects();
  var prSeg = $('#prSetup .seg');
  if (prSeg) prSeg.addEventListener('click', function () { setTimeout(updatePrAvail, 0); });
  ['#prKpSelect', '#prLevelSelect'].forEach(function (id) {
    var el = $(id);
    if (el) el.addEventListener('change', updatePrAvail);
  });

  /* ========== 2. 知识点小练习 ========== */
  var pr = { list: [], idx: 0, ans: {}, done: {}, kp: '', level: '' };

  function filterPractice(kp, lv) {
    return DATA.practice.filter(function (q) {
      return (!kp || q.kp === kp) && (!lv || q.level === lv);
    });
  }
  function updatePrAvail() {
    var el = $('#prAvail');
    if (!el) return;
    var sel = $('#prKpSelect'), lvSel = $('#prLevelSelect');
    var kp = sel ? sel.value : '', lv = lvSel ? lvSel.value : '';
    var pool = filterPractice(kp, lv);
    var n = parseInt($('#prCount').value, 10) || 10;
    if (!pool.length) {
      el.innerHTML = '⚠️ 当前筛选条件下暂无练习题，请更换知识点或难度。';
    } else {
      el.innerHTML = '✅ 当前筛选可用 <b>' + pool.length + '</b> 道题，本次抽取 <b>' + Math.min(n, pool.length) + '</b> 道。';
    }
  }
  function fillPrSelects() {
    var sel = $('#prKpSelect');
    if (!sel) return;
    var cur = sel.value;
    var h = '<option value="">全部知识点</option>';
    DATA.knowledge.forEach(function (ch) {
      var opts = ch.points.filter(function (p) {
        return DATA.practice.some(function (q) { return q.kp === p.title; });
      });
      if (!opts.length) return;
      h += '<optgroup label="' + esc(ch.chapter) + '">';
      opts.forEach(function (p) {
        var cnt = DATA.practice.filter(function (q) { return q.kp === p.title; }).length;
        h += '<option value="' + esc(p.title) + '">' + esc(p.title) + '（' + cnt + '题）</option>';
      });
      h += '</optgroup>';
    });
    sel.innerHTML = h;
    if (cur) sel.value = cur;
    updatePrAvail();
  }
  function gotoPractice(kp) {
    $$('.tab-btn').forEach(function (x) { x.classList.remove('active'); });
    $$('.tab-panel').forEach(function (x) { x.classList.remove('active'); });
    var tb = document.querySelector('.tab-btn[data-target="tab-pr"]');
    if (tb) tb.classList.add('active');
    var panel = $('#tab-pr');
    if (panel) panel.classList.add('active');
    var cntInput = $('#prCount');
    if (cntInput) cntInput.value = '5';
    $$('#prSetup .seg button').forEach(function (b) {
      b.classList.toggle('on', b.getAttribute('data-n') === '5');
    });
    var has = DATA.practice.some(function (q) { return q.kp === kp; });
    var sel = $('#prKpSelect'), lvSel = $('#prLevelSelect');
    if (sel) sel.value = has ? kp : '';
    if (lvSel) lvSel.value = '';
    $('#prSetup').style.display = 'block';
    $('#prMain').style.display = 'none';
    $('#prMain').innerHTML = '';
    updatePrAvail();
    window.scrollTo({ top: 0, behavior: 'smooth' });
    if (has) startPractice();
    else alert('「' + kp + '」暂无专属练习题，已切换到全部知识点，可重新选择。');
  }
  function startPractice() {
    var sel = $('#prKpSelect'), lvSel = $('#prLevelSelect');
    var kp = sel ? sel.value : '', lv = lvSel ? lvSel.value : '';
    var pool = filterPractice(kp, lv);
    if (!pool.length) {
      alert('当前筛选条件下没有练习题，请更换知识点或难度。');
      return;
    }
    var n = parseInt($('#prCount').value, 10);
    pr = { list: shuffle(pool).slice(0, n), idx: 0, ans: {}, done: {}, kp: kp, level: lv };
    $('#prSetup').style.display = 'none';
    $('#prMain').style.display = 'block';
    renderPractice();
  }
  function renderPractice() {
    var q = pr.list[pr.idx];
    if (!q) return finishPractice();
    var h = '<div class="card"><div class="q-head"><span class="q-num">第 ' + (pr.idx + 1) + '/' + pr.list.length + ' 题</span>' +
      '<span class="tag level-' + esc(q.level) + '">' + esc(levelLabel(q.level)) + '</span><span class="tag">' + esc(q.chapter) + '</span>' +
      '<span class="tag">' + qScore(q) + ' 分</span></div>' +
      '<div class="q-text">' + esc(q.question) + '</div>';
    if (q.type === 'choice' || q.type === 'judge') {
      h += '<div class="options">' + optionList(q, pr.ans[q.id], !!pr.done[q.id]) + '</div>';
    } else {
      h += '<input class="fill-input" id="prFill" placeholder="请输入你的答案"' + (pr.done[q.id] ? ' disabled' : '') + ' value="' + esc(pr.ans[q.id] || '') + '">';
    }
    if (pr.done[q.id]) {
      var ok = isCorrect(q, pr.ans[q.id]);
      h += '<div class="feedback ' + (ok ? 'ok' : 'no') + '"><div class="fb-title">' + (ok ? '✓ 回答正确' : '✗ 回答错误，正确答案：' + esc(q.type === 'judge' ? (q.answer === '正确' ? '对' : '错') : q.answer)) + '</div>' +
        '<div>' + esc(q.analysis) + '</div><div class="fb-kp">📌 考查知识点：' + esc(q.kp) + '</div></div>';
    }
    h += '<div class="q-actions">' +
      (pr.idx > 0 ? '<button class="btn ghost" id="prPrev">上一题</button>' : '') +
      (pr.done[q.id]
        ? '<button class="btn" id="prNext">' + (pr.idx === pr.list.length - 1 ? '查看结果' : '下一题 →') + '</button>'
        : '<button class="btn" id="prSubmit">提交答案</button>') + '</div></div>';
    $('#prMain').innerHTML = h;
    $$('#prMain .opt').forEach(function (b) { b.onclick = function () { pr.ans[q.id] = b.getAttribute('data-opt'); renderPractice(); }; });
    var fill = $('#prFill');
    if (fill) fill.oninput = function () { pr.ans[q.id] = this.value; };
    if ($('#prSubmit')) $('#prSubmit').onclick = function () {
      if (!pr.ans[q.id] && q.type !== 'fill') return;
      pr.done[q.id] = true;
      if (!isCorrect(q, pr.ans[q.id])) {
        store.wrongCounts[q.id] = (store.wrongCounts[q.id] || 0) + 1; saveStore();
      }
      renderPractice();
    };
    if ($('#prPrev')) $('#prPrev').onclick = function () { pr.idx--; renderPractice(); };
    if ($('#prNext')) $('#prNext').onclick = function () { pr.idx++; renderPractice(); };
  }
  function finishPractice() {
    var right = pr.list.filter(function (q) { return pr.done[q.id] && isCorrect(q, pr.ans[q.id]); }).length;
    var wrong = pr.list.filter(function (q) { return pr.done[q.id] && !isCorrect(q, pr.ans[q.id]); });
    var totalScore = pr.list.reduce(function (s, q) { return s + qScore(q); }, 0);
    var gotScore = pr.list.reduce(function (s, q) { return s + (pr.done[q.id] && isCorrect(q, pr.ans[q.id]) ? qScore(q) : 0); }, 0);
    var fullMark = pr.list.length > 0 && right === pr.list.length;
    var clearedNow = false;
    if (pr.kp && fullMark && store.cleared.indexOf(pr.kp) < 0) {
      store.cleared.push(pr.kp); clearedNow = true; saveStore();
      renderKnowledge($('#kpSearch').value);
    }
    var h = '<div class="card result-banner"><div class="big">' + gotScore + '<span style="font-size:20px"> / ' + totalScore + ' 分</span></div>' +
      '<div class="sub">小练习完成 · 答对 ' + right + '/' + pr.list.length + ' 题 · 正确率 ' + Math.round(right / pr.list.length * 100) + '%</div>' +
      (pr.kp && fullMark ? '<div class="clear-badge">🎉 ' + (clearedNow ? '恭喜通关！' : '再次满分！') + '「' + esc(pr.kp) + '」已通关</div>' : '') + '</div>';
    if (wrong.length) {
      h += '<div class="sec-title">错题回顾（' + wrong.length + ' 题）</div>';
      wrong.forEach(function (q) {
        var d = kpDetail(q.kp);
        h += '<div class="wrong-card"><div class="wc-q">' + esc(q.question) + '</div>' +
          '<div class="wc-ans"><span class="y">你的答案：' + esc(pr.ans[q.id] || '（未作答）') + '</span><span class="r">正确答案：' + esc(q.type === 'judge' ? (q.answer === '正确' ? '对' : '错') : q.answer) + '</span></div>' +
          '<div class="wc-analysis">' + esc(q.analysis) + '</div>' +
          (d ? '<div class="wc-kp"><b>📌 ' + esc(d.title) + '（' + esc(d.chapter) + '）</b><br>' + esc(d.content) + (d.tip ? '<br>💡 ' + esc(d.tip) : '') + '</div>' : '') + '</div>';
      });
    }
    h += '<div class="row" style="margin-top:16px"><button class="btn ghost" id="prAgain">再做一组</button><button class="btn" id="prBack">返回设置</button></div>';
    $('#prMain').innerHTML = h;
    $('#prAgain').onclick = startPractice;
    $('#prBack').onclick = function () { $('#prSetup').style.display = 'block'; $('#prMain').style.display = 'none'; $('#prMain').innerHTML = ''; updatePrAvail(); };
  }
  $('#prStart').onclick = startPractice;

  /* ========== 3. 期末模拟考试 ========== */
  var ex = { list: [], idx: 0, ans: {}, flag: {}, correct: {}, seconds: 0, timer: null, submitted: false, setupCount: 20, setupMin: 0 };
  function pickQuestions(count) {
    var pools = { '基础': [], '中等': [], '较难': [] };
    DATA.exam.forEach(function (q) { (pools[q.level] || pools['基础']).push(q); });
    var q1 = Math.round(count * 0.4), q2 = Math.round(count * 0.4);
    var quota = { '基础': q1, '中等': q2, '较难': count - q1 - q2 };
    var out = [];
    ['基础', '中等', '较难'].forEach(function (lv) { out = out.concat(shuffle(pools[lv]).slice(0, quota[lv])); });
    if (out.length < count) {
      var used = {}; out.forEach(function (q) { used[q.id] = 1; });
      out = out.concat(shuffle(DATA.exam.filter(function (q) { return !used[q.id]; })).slice(0, count - out.length));
    }
    return shuffle(out);
  }
  $('#examSegCount').innerHTML = [20, 30, 40].map(function (n) { return '<button data-n="' + n + '"' + (n === 20 ? ' class="on"' : '') + '>' + n + ' 题</button>'; }).join('');
  $('#examSegMin').innerHTML = [30, 45, 60, 90].map(function (n) { return '<button data-m="' + n + '"' + (n === DATA.examMinutes ? ' class="on"' : '') + '>' + n + ' 分钟</button>'; }).join('');
  ex.setupMin = DATA.examMinutes;
  $('#examSegCount').onclick = function (e) {
    if (e.target.tagName !== 'BUTTON') return;
    ex.setupCount = +e.target.getAttribute('data-n');
    $$('#examSegCount button').forEach(function (b) { b.classList.remove('on'); }); e.target.classList.add('on');
  };
  $('#examSegMin').onclick = function (e) {
    if (e.target.tagName !== 'BUTTON') return;
    ex.setupMin = +e.target.getAttribute('data-m');
    $$('#examSegMin button').forEach(function (b) { b.classList.remove('on'); }); e.target.classList.add('on');
  };
  $('#examStart').onclick = function () {
    ex.list = pickQuestions(ex.setupCount);
    ex.idx = 0; ex.ans = {}; ex.flag = {}; ex.correct = {}; ex.submitted = false;
    ex.seconds = ex.setupMin * 60;
    $('#examSetup').style.display = 'none';
    $('#examMain').style.display = 'block';
    renderExam(); renderAnswerCard();
    clearInterval(ex.timer);
    ex.timer = setInterval(function () {
      ex.seconds--;
      if (ex.seconds <= 0) { ex.seconds = 0; updateTimer(); submitExam(true); return; }
      updateTimer();
    }, 1000);
    updateTimer();
  };
  function updateTimer() {
    var t = $('#timer');
    if (!t) return;
    t.textContent = fmtTime(ex.seconds);
    t.className = 'timer' + (ex.seconds < 300 ? ' warn' : '');
  }
  function renderExam() {
    if (!ex.list[ex.idx]) return;
    var q = ex.list[ex.idx];
    var h = '<div class="card"><div class="q-head"><span class="q-num">第 ' + (ex.idx + 1) + '/' + ex.list.length + ' 题</span>' +
      '<span class="tag level-' + esc(q.level) + '">' + esc(levelLabel(q.level)) + '</span><span class="tag">' + esc(q.chapter) + '</span><span class="tag">' + q.score + ' 分</span></div>' +
      '<div class="q-text">' + esc(q.question) + '</div>';
    if (q.type === 'choice' || q.type === 'judge') {
      h += '<div class="options">' + optionList(q, ex.ans[q.id], false) + '</div>';
    } else {
      h += '<input class="fill-input" id="exFill" placeholder="请输入答案" value="' + esc(ex.ans[q.id] || '') + '">';
    }
    h += '<div class="q-actions"><button class="btn ghost sm" id="exFlag">' + (ex.flag[q.id] ? '★ 已标记' : '☆ 标记本题') + '</button>' +
      (ex.idx > 0 ? '<button class="btn ghost" id="exPrev">← 上一题</button>' : '') +
      (ex.idx < ex.list.length - 1 ? '<button class="btn" id="exNext">下一题 →</button>' : '<button class="btn" id="exFinish">交卷</button>') + '</div></div>';
    $('#exBody').innerHTML = h;
    $$('#exBody .opt').forEach(function (b) { b.onclick = function () { ex.ans[q.id] = b.getAttribute('data-opt'); renderExam(); renderAnswerCard(); }; });
    var fill = $('#exFill');
    if (fill) fill.oninput = function () { ex.ans[q.id] = this.value; renderAnswerCard(); };
    $('#exFlag').onclick = function () { ex.flag[q.id] = !ex.flag[q.id]; renderExam(); renderAnswerCard(); };
    if ($('#exPrev')) $('#exPrev').onclick = function () { ex.idx--; renderExam(); };
    if ($('#exNext')) $('#exNext').onclick = function () { ex.idx++; renderExam(); };
    if ($('#exFinish')) $('#exFinish').onclick = function () { if (confirm('确定交卷吗？交卷后将自动计分。')) submitExam(false); };
  }
  function renderAnswerCard() {
    var h = '<h4>答题卡 · ' + ex.list.filter(function (q) { return ex.ans[q.id] && String(ex.ans[q.id]).trim(); }).length + '/' + ex.list.length + ' 已作答</h4><div class="num-grid">';
    ex.list.forEach(function (q, i) {
      var cls = (ex.ans[q.id] && String(ex.ans[q.id]).trim() ? 'done ' : '') + (i === ex.idx ? 'cur ' : '') + (ex.flag[q.id] ? 'flag' : '');
      h += '<button class="' + cls + '" data-i="' + i + '">' + (i + 1) + '</button>';
    });
    h += '</div><div style="margin-top:14px"><button class="btn ghost sm" id="toSubmit" style="width:100%">交卷并查看分析</button></div>';
    $('#answerCard').innerHTML = h;
    $$('#answerCard .num-grid button').forEach(function (b) {
      b.onclick = function () { ex.idx = +b.getAttribute('data-i'); renderExam(); renderAnswerCard(); };
    });
    $('#toSubmit').onclick = function () { if (confirm('确定交卷吗？交卷后将自动计分。')) submitExam(false); };
  }
  function submitExam(auto) {
    if (ex.submitted) return;
    ex.submitted = true;
    clearInterval(ex.timer);
    var score = 0, total = 0, right = 0;
    ex.list.forEach(function (q) {
      total += (q.score || 5);
      var ok = isCorrect(q, ex.ans[q.id]);
      ex.correct[q.id] = ok;
      if (ok) { score += (q.score || 5); right++; }
      else store.wrongCounts[q.id] = (store.wrongCounts[q.id] || 0) + 1;
    });
    // 保存逐题作答明细，供右上角「历史成绩」回看时重建完整分析
    var detail = ex.list.map(function (q) {
      return { id: q.id, ans: ex.ans[q.id] == null ? '' : String(ex.ans[q.id]), ok: !!ex.correct[q.id] };
    });
    var result = { date: new Date().toLocaleString('zh-CN', { hour12: false }), score: score, total: total, right: right, wrong: ex.list.length - right, duration: ex.setupMin * 60 - ex.seconds, count: ex.list.length, detail: detail };
    store.history.push(result);
    if (store.history.length > 40) store.history = store.history.slice(-40);
    saveStore();
    $('#examBar').style.display = 'none';
    $('#examLayout').style.display = 'none';
    $('#examReport').style.display = 'block';
    renderReport(result, auto);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  // 生成分析报告正文：本次交卷与右上角历史回看共用
  // list: 题目数组; ans: {题id: 用户答案}; correct: {题id: 是否答对}
  function buildReportBody(result, list, ans, correct, auto) {
    var pct = Math.round(result.score / result.total * 100);
    var grade = pct >= 90 ? '优秀' : pct >= 80 ? '良好' : pct >= 70 ? '中等' : pct >= 60 ? '及格' : '需努力';
    var h = (auto ? '<div class="hint">⏰ 考试时间到，已自动交卷</div>' : '') +
      '<div class="card result-banner"><div class="big">' + result.score + '<span style="font-size:20px"> / ' + result.total + ' 分</span></div>' +
      '<div class="sub">正确率 ' + pct + '% · 等级：' + grade + ' · 用时 ' + fmtTime(result.duration) + ' · 考试日期：' + esc(result.date) + '</div></div>' +
      '<div class="report-grid">' +
      '<div class="mini-stat"><div class="v">' + result.right + '</div><div class="l">答对题数</div></div>' +
      '<div class="mini-stat"><div class="v" style="color:var(--red)">' + result.wrong + '</div><div class="l">答错题数</div></div>' +
      '<div class="mini-stat"><div class="v">' + pct + '%</div><div class="l">得分率</div></div>' +
      '<div class="mini-stat"><div class="v">' + store.history.length + '</div><div class="l">累计模拟次数</div></div></div>';

    // 失分点：按章节
    var chMap = {};
    list.forEach(function (q) {
      if (!chMap[q.chapter]) chMap[q.chapter] = { total: 0, wrong: 0, lost: 0 };
      chMap[q.chapter].total++;
      if (!correct[q.id]) { chMap[q.chapter].wrong++; chMap[q.chapter].lost += (q.score || 5); }
    });
    var chs = Object.keys(chMap).filter(function (k) { return chMap[k].wrong > 0; })
      .sort(function (a, b) { return chMap[b].lost - chMap[a].lost; });
    h += '<div class="sec-title">📉 失分点分析（按章节）</div>';
    if (!chs.length) h += '<div class="card muted">🎉 这场全部答对，没有失分点！</div>';
    else {
      h += '<div class="weak-list">';
      chs.forEach(function (k, i) {
        var m = chMap[k];
        h += '<div class="weak-item"><span class="rank">' + (i + 1) + '</span><span class="nm">' + esc(k) + '</span>' +
          '<div class="bar"><i style="width:' + Math.round(m.wrong / m.total * 100) + '%"></i></div>' +
          '<span class="n">失 ' + m.lost + ' 分 · 错 ' + m.wrong + '/' + m.total + '</span></div>';
      });
      h += '</div>';
    }
    // 薄弱知识点 TOP
    var kpMap = {};
    list.forEach(function (q) {
      if (!kpMap[q.kp]) kpMap[q.kp] = { wrong: 0, total: 0 };
      kpMap[q.kp].total++;
      if (!correct[q.id]) kpMap[q.kp].wrong++;
    });
    var kps = Object.keys(kpMap).filter(function (k) { return kpMap[k].wrong > 0; })
      .sort(function (a, b) { return kpMap[b].wrong - kpMap[a].wrong || (store.wrongCounts[b] || 0) - (store.wrongCounts[a] || 0); }).slice(0, 8);
    if (kps.length) {
      h += '<div class="sec-title">🎯 需重点巩固的知识点</div><div class="weak-list">';
      kps.forEach(function (k, i) {
        var d = kpDetail(k);
        h += '<div class="weak-item"><span class="rank">' + (i + 1) + '</span><span class="nm">' + esc(k) +
          (d ? '<div class="muted" style="font-weight:400;font-size:12px">' + esc(d.chapter) + '</div>' : '') + '</span>' +
          '<span class="n">本场错 ' + kpMap[k].wrong + ' 次</span></div>';
      });
      h += '</div>';
    }
    // 易错题
    var wrongQs = list.filter(function (q) { return !correct[q.id]; });
    h += '<div class="sec-title">📕 易错题精讲（' + wrongQs.length + ' 题）</div>';
    if (!wrongQs.length) h += '<div class="card muted">这场没有错题，继续保持！</div>';
    wrongQs.forEach(function (q) {
      var d = kpDetail(q.kp);
      h += '<div class="wrong-card"><div class="q-head"><span class="tag">' + esc(q.chapter) + '</span><span class="tag level-' + esc(q.level) + '">' + esc(levelLabel(q.level)) + '</span></div>' +
        '<div class="wc-q">' + esc(q.question) + '</div>' +
        '<div class="wc-ans"><span class="y">你的答案：' + esc(ans[q.id] || '（未作答）') + '</span><span class="r">正确答案：' + esc(q.type === 'judge' ? (q.answer === '正确' ? '对' : '错') : q.answer) + '</span></div>' +
        '<div class="wc-analysis">🔍 ' + esc(q.analysis) + '</div>' +
        (d ? '<div class="wc-kp"><b>📌 对应知识点：' + esc(d.title) + '（' + esc(d.chapter) + '）</b><br>' + esc(d.content) + (d.tip ? '<br>💡 ' + esc(d.tip) : '') + '</div>' : '') + '</div>';
    });
    // 历次成绩
    var hs = store.history.slice(-8);
    if (hs.length > 1) {
      h += '<div class="sec-title">📈 历次成绩趋势</div><div class="chart">';
      hs.forEach(function (r) {
        var p = Math.round(r.score / r.total * 100);
        h += '<div class="col"><span class="v">' + p + '%</span><div class="b" style="height:' + Math.max(3, p * 0.8) + '%"></div><span class="t">' + esc(r.date.slice(5, 10)) + '</span></div>';
      });
      h += '</div>';
    }
    // 累计易错本
    var frequent = Object.keys(store.wrongCounts).filter(function (id) { return store.wrongCounts[id] >= 2; });
    var fq = frequent.map(function (id) {
      return DATA.exam.concat(DATA.practice).filter(function (q) { return q.id === id; })[0];
    }).filter(Boolean).sort(function (a, b) { return store.wrongCounts[b.id] - store.wrongCounts[a.id]; }).slice(0, 10);
    if (fq.length) {
      h += '<div class="sec-title">📒 累计易错本（错 2 次以上）</div><div class="weak-list">';
      fq.forEach(function (q) {
        var d = kpDetail(q.kp);
        h += '<div class="weak-item"><span class="rank">' + store.wrongCounts[q.id] + '</span><span class="nm">' + esc(q.question.slice(0, 46)) + (q.question.length > 46 ? '…' : '') +
          '<div class="muted" style="font-weight:400;font-size:12px">' + esc(q.kp) + (d ? ' · ' + esc(d.chapter) : '') + '</div></span>' +
          '<span class="n">正确答案 ' + esc(q.type === 'judge' ? (q.answer === '正确' ? '对' : '错') : q.answer) + '</span></div>';
      });
      h += '</div>';
    }
    return h;
  }

  function renderReport(result, auto) {
    var h = buildReportBody(result, ex.list, ex.ans, ex.correct, auto);
    h += '<div class="row" style="margin-top:20px"><button class="btn" id="examAgain">重新抽题再考</button><button class="btn ghost" id="examBack">返回考试设置</button></div>';
    $('#examReport').innerHTML = h;
    $('#examAgain').onclick = function () {
      $('#examReport').style.display = 'none'; $('#examSetup').style.display = 'block';
      $('#examStart').click();
    };
    $('#examBack').onclick = function () {
      $('#examReport').style.display = 'none'; $('#examSetup').style.display = 'block';
    };

    // 更新顶栏统计
    updateTopStats();
  }

  function updateTopStats() {
    var el = $('#topStat');
    if (el) {
      var n = store.history.length;
      var avg = n ? Math.round(store.history.reduce(function (s, r) { return s + r.score / r.total * 100; }, 0) / n) : 0;
      el.textContent = n ? '已考 ' + n + ' 次 · 平均 ' + avg + '%' : '尚未开始模拟考试';
    }
  }
  updateTopStats();

  /* ========== 4. 右上角「模拟考信息」：历史成绩与分析 ========== */
  function findQuestion(id) {
    var all = DATA.exam.concat(DATA.practice);
    for (var i = 0; i < all.length; i++) if (all[i].id === id) return all[i];
    return null;
  }
  function historyDetailHTML(r) {
    if (!r.detail || !r.detail.length) {
      return '<div class="card hist-note">这场考试记录于旧版本，当时未保存逐题作答明细，仅能查看上面的成绩摘要。之后的考试会保存完整分析。</div>';
    }
    var list = [], ans = {}, correct = {};
    r.detail.forEach(function (d) {
      var q = findQuestion(d.id);
      if (!q) return;
      list.push(q);
      ans[d.id] = d.ans;
      correct[d.id] = !!d.ok;
    });
    if (!list.length) return '<div class="card hist-note">题库已更新，无法还原这场考试的逐题分析。</div>';
    return buildReportBody(r, list, ans, correct, false);
  }
  function closeHistory() {
    var m = $('#histMask');
    if (m && m.parentNode) m.parentNode.removeChild(m);
  }
  function openHistory() {
    closeHistory();
    var hist = store.history.slice().reverse();
    var idxBase = store.history.length - 1;
    var h = '<div class="hist-mask" id="histMask"><div class="hist-box">' +
      '<div class="hist-head"><div><h3>📊 历史模拟考成绩与分析</h3>' +
      '<div class="muted">' + esc(DATA.name) + ' · 共 ' + hist.length + ' 次考试 · 点击任一场展开完整分析</div></div>' +
      '<button class="hist-close" id="histClose" title="关闭">✕</button></div><div class="hist-body">';
    if (!hist.length) {
      h += '<div class="card muted" style="margin:20px">还没有考试记录。完成一次模拟考后，这里就能查看每次的成绩和完整分析。</div>';
    } else {
      hist.forEach(function (r, i) {
        var pct = Math.round(r.score / r.total * 100);
        h += '<div class="hist-item">' +
          '<button class="hist-row" data-i="' + i + '">' +
          '<span class="hist-no">#' + (idxBase - i + 1) + '</span>' +
          '<span class="hist-date">' + esc(r.date) + '</span>' +
          '<span class="hist-score">' + r.score + '<i>/' + r.total + '</i></span>' +
          '<span class="hist-pct">' + pct + '%</span>' +
          '<span class="hist-meta">' + r.count + ' 题 · 用时 ' + fmtTime(r.duration) + '</span>' +
          '<span class="hist-arrow">▾ 查看分析</span>' +
          '</button><div class="hist-detail" id="histDetail' + i + '" style="display:none"></div></div>';
      });
    }
    h += '</div></div></div>';
    document.body.insertAdjacentHTML('beforeend', h);
    $('#histClose').onclick = closeHistory;
    $('#histMask').onclick = function (e) { if (e.target === this) closeHistory(); };
    document.addEventListener('keydown', function onEsc(e) {
      if (e.key === 'Escape') { closeHistory(); document.removeEventListener('keydown', onEsc); }
    });
    $$('.hist-row').forEach(function (btn) {
      btn.onclick = function () {
        var i = +btn.getAttribute('data-i');
        var box = $('#histDetail' + i);
        var open = box.style.display !== 'none';
        box.style.display = open ? 'none' : 'block';
        btn.querySelector('.hist-arrow').textContent = open ? '▾ 查看分析' : '▴ 收起分析';
        if (!open && !box.innerHTML) box.innerHTML = historyDetailHTML(store.history[idxBase - i]);
      };
    });
  }
  var topStat = $('#topStat');
  if (topStat) {
    topStat.classList.add('clickable');
    topStat.setAttribute('title', '点击查看历史模拟考成绩与分析');
    topStat.onclick = openHistory;
  }

  // 页脚统计
  var f = $('#footStat');
  if (f) f.textContent = '知识点 ' + DATA.knowledge.reduce(function (s, c) { return s + c.points.length; }, 0) + ' 个 · 小练习 ' + DATA.practice.length + ' 题 · 模拟题库 ' + DATA.exam.length + ' 题';

  /* 来自知识点详情页的跳转：?practice=知识点 直接进入该知识点练习；?tab= 切换标签 */
  (function () {
    var tm = /[?&]tab=(kp|pr|ex)/.exec(location.search);
    if (tm) {
      var b = document.querySelector('.tab-btn[data-target="tab-' + tm[1] + '"]');
      if (b) b.click();
    }
    var m = /[?&]practice=([^&]*)/.exec(location.search);
    if (m) {
      var kp = decodeURIComponent(m[1].replace(/\+/g, ' '));
      if (kp) setTimeout(function () { gotoPractice(kp); }, 80);
    }
  })();
})();
