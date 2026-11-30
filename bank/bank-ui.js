/* ===== 刷题界面：刷题中心 / 专项训练 / 模拟训练 / 错题本 / 单题流 ===== */
window.WBUI = (function () {
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = function (s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); };
  function W() { return window.__WB; }
  function S() { return W().S; }
  function QB() { return window.QB; }

  var MODQ = {
    k1: { "职业理念": 4, "教育法律法规": 8, "教师职业道德": 4, "文化素养": 9, "基本能力": 4 },
    k2: { "教育基础知识和基本原理": 5, "中学课程": 3, "中学教学": 4, "中学生学习心理": 4, "中学生发展心理": 2, "中学生心理辅导": 1, "中学生德育": 1, "中学班级管理": 1 }
  };

  /* ---------- 小工具 ---------- */
  function hash(s) { var x = 2166136261; for (var i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = (x * 16777619) >>> 0; } return x >>> 0; }
  function perm(n, seed) {
    var a = [], s = hash(seed);
    for (var i = 0; i < n; i++) a.push(i);
    for (var i = n - 1; i > 0; i--) { s = (s * 1103515245 + 12345) >>> 0; var j = s % (i + 1), t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function subName(s) { return s === "k1" ? "科目一" : "科目二"; }
  function pct(a, b) { return b ? Math.round(a / b * 100) : 0; }
  function timeToday(ts) {
    var d = new Date(ts);
    return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2);
  }
  function today() { return W().todayKey(); }

  /* ---------- 统计 ---------- */
  function stats() {
    var b = S().bank, ids = Object.keys(b.ans), right = 0;
    ids.forEach(function (id) { if (b.ans[id].r) right++; });
    var kps = {}, wrong = Object.keys(b.wrong);
    wrong.forEach(function (id) { var k = b.wrong[id]; kps[k] = (kps[k] || 0) + 1; });
    return {
      total: QB().items.length, done: ids.length, right: right,
      rate: pct(right, ids.length), wrong: wrong.length, wrongKp: Object.keys(kps).length
    };
  }
  function doneToday(sub) {
    var b = S().bank, n = 0;
    Object.keys(b.ans).forEach(function (id) {
      if (b.ans[id].t && timeToday(b.ans[id].t) === today() && QB().byId[id] && QB().byId[id].sub === sub) n++;
    });
    return n;
  }
  function dailyNeed(sub) { return Math.max(1, Math.min(50, (sub === "k1" ? S().qcfg.n1 : S().qcfg.n2) || 10)); }
  function dailySet(sub) {
    var key = today(), b = S().bank;
    if (!S().daily[key]) S().daily[key] = {};
    if (!S().daily[key][sub]) {
      var unseen = QB().items.filter(function (i) { return i.sub === sub && !b.ans[i.id]; });
      if (unseen.length < dailyNeed(sub)) unseen = QB().items.filter(function (i) { return i.sub === sub; });
      var p = perm(unseen.length, key + "|" + sub);
      S().daily[key][sub] = p.slice(0, dailyNeed(sub)).map(function (k) { return unseen[k].id; });
      W().save();
    }
    return S().daily[key][sub];
  }
  function dailyDoneCount(sub) {
    var ids = dailySet(sub), n = 0;
    ids.forEach(function (id) { if (S().bank.ans[id]) n++; });
    return { n: n, all: ids.length };
  }

  /* ---------- 会话 ---------- */
  function startDrill(mode, opt) {
    opt = opt || {};
    var d = { mode: mode, sub: opt.sub || "", kp: opt.kp || "", title: opt.title || "", ids: opt.ids || [], i: 0, right: 0, wrongIds: [], pick: null, start: Date.now(), end: 0 };
    S().drill = d;
    W().save();
    W().go("drill");
  }
  function curItem() { var d = S().drill; return d && d.ids[d.i] ? QB().byId[d.ids[d.i]] : null; }

  /* ---------- 视图：刷题中心 ---------- */
  function viewHub() {
    var st = stats();
    var d1 = dailyDoneCount("k1"), d2 = dailyDoneCount("k2");
    function dailyRow(sub, d, name) {
      var p = pct(d.n, d.all);
      return '<div class="dl-row">' +
        '<div class="dl-top"><b>' + name + ' 今日随机</b><span class="dl-n">' + d.n + " / " + d.all + "</span></div>" +
        '<div class="dl-bar"><i style="width:' + p + '%"></i></div>' +
        '<button class="btn sm" data-act="start-daily" data-sub="' + sub + '">' +
        (d.n >= d.all ? "再刷一组" : (d.n ? "继续刷" : "开始刷")) + "</button></div>";
    }
    var resume = S().drill && S().drill.ids.length && !S().drill.end
      ? '<div class="card mt resume"><b>上次没做完：' + esc(S().drill.title) + "</b><span>" +
      (S().drill.i + 1) + " / " + S().drill.ids.length + '</span><button class="btn sm" data-act="resume">继续</button></div>' : "";

    var legacy = DATA.quiz.length ? legacyBlock() : "";

    return '<div class="grid g4">' +
      kpi("题库总量", st.total + "<small>题</small>") +
      kpi("已练", st.done + "<small>题</small>") +
      kpi("正确率", st.rate + "<small>%</small>") +
      kpi("错题", st.wrong + "<small>题</small>") +
      "</div>" +
      resume +
      '<div class="card mt"><div class="card-h"><h3>每日随机</h3><span class="tag">题量可在「笔记与设置」里改</span></div>' +
      dailyRow("k1", d1, "科目一") + dailyRow("k2", d2, "科目二") +
      '<div class="note">每天每科随机抽取 N 道没做过的题，做过的题不会重复出现；错题自动进错题本。</div></div>' +
      '<div class="hub-grid">' +
      hubCard("专项训练", "按知识点练", "76 个知识点，点进去只练这一类题", "topic", "去选知识点") +
      hubCard("模拟训练", "整卷计时", "科目一 29 题 · 科目二 21 题，按模块配额抽题", "mock", "开始模拟") +
      hubCard("错题本", "按知识点提炼", st.wrongKp + " 个知识点、共 " + st.wrong + " 题", "wrong", "去复习错题") +
      "</div>" +
      legacy +
      '<div class="note mt">所有题目都由「知识点条目」自动生成，每题都能追溯到它考的是哪一条知识点，不含凭空编造的答案。</div>';
  }
  function kpi(l, v) { return '<div class="kpi"><div class="lbl">' + l + '</div><div class="val">' + v + "</div></div>"; }
  function hubCard(t, s, d, route, btn) {
    return '<div class="card hub-card"><div class="card-h"><h3>' + t + '</h3><span class="tag">' + s + "</span></div>" +
      '<div class="note">' + d + "</div>" +
      '<button class="btn sm mt-s" data-act="go" data-route="' + route + '">' + btn + " →</button></div>";
  }

  function legacyBlock() {
    return '<details class="card mt fold"><summary><span class="t">精编 46 题（原有题库）</span><span class="badge">保留</span></summary>' +
      '<div class="bd"><div class="note">这是最初手工整理的一批题目，仍可单独练习。</div>' +
      '<button class="btn ghost sm mt-s" data-act="go" data-route="legacy">打开 →</button></div></details>';
  }

  /* ---------- 视图：专项训练（知识点地图） ---------- */
  var topicSub = "k1";
  function viewTopic() {
    var mods = QB().modulesOf(topicSub);
    var body = mods.map(function (m) {
      var n = 0, done = 0, right = 0;
      m.kps.forEach(function (k) {
        n += k.n;
        QB().byKp[k.id].forEach(function (it) { var a = S().bank.ans[it.id]; if (a) { done++; if (a.r) right++; } });
      });
      var kpRows = m.kps.map(function (k) {
        var items = QB().byKp[k.id], dn = 0, rt = 0;
        items.forEach(function (it) { var a = S().bank.ans[it.id]; if (a) { dn++; if (a.r) rt++; } });
        return '<details class="kp"><summary><span class="kp-n">' + esc(k.name) +
          '</span><span class="kp-m">' + k.n + " 条 · " + items.length + " 题 · 已练 " + dn +
          (dn ? " · 正确率 " + pct(rt, dn) + "%" : "") +
          '</span><span class="dot">›</span></summary><div class="bd">' +
          '<ul class="kp-facts">' + k.facts.map(function (f) {
            return "<li><b>" + esc(f[0]) + "</b>" + esc(f[1]) + "</li>";
          }).join("") + "</ul>" +
          '<div class="row-btns"><button class="btn sm" data-act="start-topic" data-kp="' + k.id + '">练这个知识点</button>' +
          '<button class="btn ghost sm" data-act="start-topic" data-kp="' + k.id + '" data-onlywrong="1">只练错题</button></div>' +
          "</div></details>";
      }).join("");
      return '<details class="card mt fold"><summary><span class="t">' + esc(m.name) +
        '</span><span class="badge">' + m.kps.length + " 个知识点 · " + n + " 条</span>" +
        '<span class="dot">›</span></summary><div class="bd">' + kpRows + "</div></details>";
    }).join("");

    return tabs() +
      '<div class="card mt"><div class="card-h"><h3>' + (topicSub === "k1" ? "科目一 · 综合素质" : "科目二 · 教育知识与能力") +
      '</h3><span class="tag">点开模块 → 点知识点 → 练这一类题</span></div>' +
      '<div class="note">共 ' + QB().kps.filter(function (k) { return k.sub === topicSub; }).length + ' 个知识点，展开就能看到该知识点的全部要点。</div></div>' +
      body;
  }
  function tabs() {
    return '<div class="chips mt">' + ["k1", "k2"].map(function (s) {
      return '<button class="chip' + (topicSub === s ? " on" : "") + '" data-act="tab" data-sub="' + s + '">' + subName(s) + "</button>";
    }).join("") + "</div>";
  }

  /* ---------- 视图：模拟训练 ---------- */
  function viewMock() {
    var resume = S().drill && S().drill.mode === "mock" && !S().drill.end
      ? '<div class="card mt resume"><b>未完成的模拟卷：' + esc(S().drill.title) + "</b><span>" + (S().drill.i + 1) + " / " + S().drill.ids.length + '</span><button class="btn sm" data-act="resume">继续</button></div>' : "";
    return '<div class="card"><div class="card-h"><h3>模拟训练</h3><span class="tag">按真实卷面配额抽题</span></div>' +
      '<div class="note">单选部分按各模块配额随机抽题，答完出总分与薄弱知识点。建议科目一 30 分钟、科目二 25 分钟。</div>' +
      '<div class="mock-cards">' +
      mockCard("k1", "科目一 · 综合素质", 29, 30) +
      mockCard("k2", "科目二 · 教育知识与能力", 21, 25) +
      "</div></div>" + resume +
      '<div class="note mt">提示：真实卷面还有材料分析、写作与辨析简答题，这里只能覆盖单选部分，主观题请回到「科目一 / 科目二」页面按要点练习。</div>';
  }
  function mockCard(sub, name, num, min) {
    return '<div class="mock-card"><div class="mc-h">' + name + '</div>' +
      '<div class="mc-num">' + num + '<small>题 · ' + min + " 分钟</small></div>" +
      '<button class="btn sm" data-act="start-mock" data-sub="' + sub + '">开始模拟</button></div>';
  }

  /* ---------- 视图：错题本 ---------- */
  function viewWrong() {
    var b = S().bank, groups = {};
    Object.keys(b.wrong).forEach(function (id) {
      var it = QB().byId[id]; if (!it) return;
      if (!groups[it.kp]) groups[it.kp] = [];
      groups[it.kp].push(it);
    });
    var ids = Object.keys(groups).sort(function (x, y) { return groups[y].length - groups[x].length; });
    if (!ids.length) {
      return '<div class="card"><div class="card-h"><h3>错题本</h3></div>' +
        '<div class="note">还没有错题。去刷一组题，错的会自动归类到这里。</div>' +
        '<button class="btn sm mt-s" data-act="go" data-route="quiz">去刷题 →</button></div>';
    }
    var body = ids.map(function (kpId) {
      var k = QB().kp(kpId), list = groups[kpId];
      var rows = list.map(function (it) {
        return '<div class="wrong-item"><div class="wi-q">' + esc(it.q).replace(/\n/g, "<br>") + "</div>" +
          '<div class="wi-a">正确答案：' + esc(it.o[it.a]) + "</div>" +
          '<div class="wi-e">' + esc(it.e) + "</div></div>";
      }).join("");
      return '<details class="card mt fold"><summary><span class="t">' + esc(k ? k.name : "未分类") +
        '</span><span class="badge">错 ' + list.length + ' 题</span><span class="dot">›</span></summary><div class="bd">' +
        '<div class="wi-tip">' + (k ? subName(k.sub) + " · " + esc(k.mod) : "") + "</div>" +
        '<ul class="kp-facts">' + (k ? k.facts.map(function (f) { return "<li><b>" + esc(f[0]) + "</b>" + esc(f[1]) + "</li>"; }).join("") : "") + "</ul>" +
        '<div class="row-btns"><button class="btn sm" data-act="redo" data-kp="' + kpId + '">重做这 ' + list.length + ' 题</button>' +
        '<button class="btn ghost sm" data-act="start-topic" data-kp="' + kpId + '">练同类题</button></div>' +
        rows + "</div></details>";
    }).join("");
    return '<div class="card"><div class="card-h"><h3>错题本</h3><span class="tag">按知识点归类 · 点开即看要点</span></div>' +
      '<div class="note">共 ' + ids.length + ' 个知识点、' + Object.keys(b.wrong).length + ' 道错题，已按知识点归组。答对后会自动移出；同一类题可以点「练同类题」集中突破。</div>' +
      '<div class="row-btns"><button class="btn sm" data-act="redo-all">全部重做</button>' +
      '<button class="btn ghost sm" data-act="go" data-route="topic">按知识点复习</button></div></div>' +
      body;
  }

  /* ---------- 视图：单题流 ---------- */
  function viewDrill() {
    var d = S().drill;
    if (!d || !d.ids.length) {
      return '<div class="card"><div class="card-h"><h3>还没开始</h3></div><div class="note">回刷题中心选一组题吧。</div>' +
        '<button class="btn sm mt-s" data-act="go" data-route="quiz">回刷题中心 →</button></div>';
    }
    if (d.end) return viewResult();
    var it = curItem() || QB().byId[d.ids[d.i]];
    if (!it) { d.end = Date.now(); W().save(); return viewResult(); }

    var answered = d.pick !== null && d.pick !== undefined;
    var opts = it.o.map(function (o, oi) {
      var cls = "dopt";
      if (answered) {
        if (oi === it.a) cls += " ok";
        else if (oi === d.pick) cls += " no";
        else cls += " dim";
      }
      return '<div class="' + cls + '" data-act="pick" data-i="' + oi + '"><span class="k">' + "ABCD"[oi] + "</span><span>" + esc(o) + "</span></div>";
    }).join("");

    var feed = "";
    if (answered) {
      var ok = d.pick === it.a;
      feed = '<div class="feed ' + (ok ? "ok" : "no") + '">' +
        '<div class="feed-top"><img class="sticker" src="assets/' + (ok ? "right" : "wrong") + '.webp" alt=""><div class="feed-txt"><b>' +
        (ok ? "答对啦！你真棒！" : "答错了哦！不过没关系！") + "</b><span>" + (ok ? "这题拿下，继续。" : "看一遍解析，一会儿再来。") + "</span></div></div>" +
        '<div class="exp"><div class="exp-h">解析</div><div class="exp-b">' + esc(it.e) + "</div></div>" +
        '<div class="kp-chip" data-act="start-topic" data-kp="' + it.kp + '">知识点：' + esc(it.kpn) + " · 点这里练这一类题 →</div>" +
        '<button class="btn big" data-act="next">' + (d.i + 1 >= d.ids.length ? "看结果" : "下一题") + "</button></div>";
    }

    return '<div class="drill-top"><div class="dt-l">' + esc(d.title) + "</div>" +
      '<div class="dt-r"><b>' + (d.i + 1) + "</b> / " + d.ids.length + '</div>' +
      '<button class="dt-x" data-act="quit" title="退出">×</button></div>' +
      '<div class="prog"><i style="width:' + pct(d.i + (answered ? 1 : 0), d.ids.length) + '%"></i></div>' +
      '<div class="qcard">' +
      '<div class="qmeta">' + subName(it.sub) + " · " + esc(it.mod) + " · " + esc(it.ft) + "</div>" +
      '<div class="qtext">' + esc(it.q).replace(/\n/g, "<br>") + "</div>" +
      '<div class="db-opts">' + opts + "</div></div>" + feed;
  }

  function viewResult() {
    var d = S().drill, n = d.ids.length, right = d.right, wrong = d.wrongIds.length;
    var rate = pct(right, n), mins = Math.round((Date.now() - d.start) / 60000);
    var wrongKps = {};
    d.wrongIds.forEach(function (id) { var it = QB().byId[id]; if (it) wrongKps[it.kp] = (wrongKps[it.kp] || 0) + 1; });
    var kpList = Object.keys(wrongKps).map(function (k) {
      var kp = QB().kp(k);
      return '<div class="res-kp"><b>' + esc(kp ? kp.name : k) + '</b><span>错 ' + wrongKps[k] + " 题</span>" +
        '<button class="btn ghost sm" data-act="start-topic" data-kp="' + k + '">去练 →</button></div>';
    }).join("");
    var score = d.mode === "mock" ? '<div class="res-score">' + rate + '<small>分（百分制）</small></div>' : "";
    return '<div class="card"><div class="card-h"><h3>这组做完了</h3><span class="tag">' + esc(d.title) + "</span></div>" +
      score +
      '<div class="grid g4">' + kpi("题量", n) + kpi("答对", right) + kpi("答错", wrong) + kpi("正确率", rate + "%") + "</div>" +
      '<div class="note mt">用时约 ' + mins + " 分钟。" + (rate >= 80 ? "状态不错，保持这个节奏。" : rate >= 60 ? "基本盘稳了，把错的知识点再过一遍。" : "先把错的知识点要点读一遍，再来一组。") + "</div>" +
      (kpList ? '<div class="res-kps"><div class="exp-h">错在哪些知识点</div>' + kpList + "</div>" : "") +
      '<div class="row-btns"><button class="btn" data-act="again">再来一组</button>' +
      '<button class="btn ghost" data-act="go" data-route="wrong">看错题本</button>' +
      '<button class="btn ghost" data-act="go" data-route="quiz">回刷题中心</button></div></div>';
  }

  /* ---------- 首页小卡片 ---------- */
  function dashCard() {
    var st = stats(), d1 = dailyDoneCount("k1"), d2 = dailyDoneCount("k2");
    var allDone = d1.n >= d1.all && d2.n >= d2.all;
    return '<div class="card mt daily-card"><div class="card-h"><h3>今日刷题</h3><span class="tag">' +
      (allDone ? "今天的两科都做完了" : "点一下就开始") + "</span></div>" +
      '<div class="dc-row"><div class="dc-l"><b>科目一</b><span>' + d1.n + " / " + d1.all + '</span></div>' +
      '<div class="dl-bar"><i style="width:' + pct(d1.n, d1.all) + '%"></i></div>' +
      '<button class="btn sm" data-act="start-daily" data-sub="k1">' + (d1.n ? "继续" : "开始") + "</button></div>" +
      '<div class="dc-row"><div class="dc-l"><b>科目二</b><span>' + d2.n + " / " + d2.all + '</span></div>' +
      '<div class="dl-bar"><i style="width:' + pct(d2.n, d2.all) + '%"></i></div>' +
      '<button class="btn sm" data-act="start-daily" data-sub="k2">' + (d2.n ? "继续" : "开始") + "</button></div>" +
      '<div class="dc-foot"><button class="link" data-act="go" data-route="topic">专项训练</button>' +
      '<button class="link" data-act="go" data-route="mock">模拟训练</button>' +
      '<button class="link" data-act="go" data-route="wrong">错题本（' + st.wrong + "）</button></div></div>";
  }

  /* ---------- 事件 ---------- */
  function wrongIdsOfGroup(kpId) {
    var b = S().bank, out = [];
    Object.keys(b.wrong).forEach(function (id) { var it = QB().byId[id]; if (it && it.kp === kpId) out.push(id); });
    return out;
  }

  function bind(main, current) {
    $$("[data-act]").forEach(function (el) {
      el.onclick = function (ev) {
        ev.preventDefault();
        var act = el.dataset.act;
        if (act === "go") { W().go(el.dataset.route); return; }
        if (act === "go-topic") { topicSub = el.dataset.sub; W().go("topic"); return; }
        if (act === "tab") { topicSub = el.dataset.sub; W().render(); return; }
        if (act === "start-daily") {
          var sub = el.dataset.sub;
          startDrill("daily", { sub: sub, title: subName(sub) + " · 今日随机", ids: dailySet(sub).slice() });
          return;
        }
        if (act === "start-topic") {
          var kp = el.dataset.kp, k = QB().kp(kp);
          var list = el.dataset.onlywrong ? wrongIdsOfGroup(kp) : QB().byKp[kp].map(function (i) { return i.id; });
          if (el.dataset.onlywrong && !list.length) { alert("这个知识点暂时没有错题。"); return; }
          var p = perm(list.length, "topic" + kp + Date.now().toString().slice(-4));
          list = p.slice(0, Math.min(list.length, 12)).map(function (i) { return list[i]; });
          startDrill("topic", { sub: k.sub, kp: kp, title: "专项 · " + k.name, ids: list });
          return;
        }
        if (act === "start-mock") {
          var s = el.dataset.sub, cfg = MODQ[s], ids = [];
          Object.keys(cfg).forEach(function (mod) {
            var pool = QB().items.filter(function (i) { return i.sub === s && i.mod === mod; });
            var q = perm(pool.length, "mock" + s + mod + Date.now().toString().slice(-5));
            for (var i = 0; i < cfg[mod] && i < pool.length; i++) ids.push(pool[q[i]].id);
          });
          var order = perm(ids.length, "mockorder" + Date.now());
          ids = order.map(function (i) { return ids[i]; });
          startDrill("mock", { sub: s, title: subName(s) + " · 模拟卷", ids: ids });
          return;
        }
        if (act === "redo") {
          var kp2 = el.dataset.kp, kp = QB().kp(kp2), w = wrongIdsOfGroup(kp2);
          if (!w.length) return;
          startDrill("wrong", { sub: kp.sub, kp: kp2, title: "错题重做 · " + kp.name, ids: w });
          return;
        }
        if (act === "redo-all") {
          var all = Object.keys(S().bank.wrong);
          if (!all.length) { alert("错题本是空的。"); return; }
          startDrill("wrong", { title: "错题重做 · 全部", ids: all.slice(0, 30) });
          return;
        }
        if (act === "resume") { W().go("drill"); return; }
        if (act === "pick") {
          var d = S().drill; if (!d || d.pick !== null) return;
          var it = curItem(), i2 = +el.dataset.i;
          d.pick = i2;
          var ok = i2 === it.a;
          if (ok) d.right++; else d.wrongIds.push(it.id);
          S().bank.ans[it.id] = { p: i2, r: ok ? 1 : 0, t: Date.now() };
          if (ok) delete S().bank.wrong[it.id]; else S().bank.wrong[it.id] = it.kp;
          W().touch(1); W().save(); W().render();
          return;
        }
        if (act === "next") {
          var d2 = S().drill; d2.pick = null; d2.i++;
          if (d2.i >= d2.ids.length) d2.end = Date.now();
          W().save(); W().render();
          return;
        }
        if (act === "quit") {
          if (!confirm("退出这一组？已答的题会保留记录。")) return;
          var d3 = S().drill; d3.end = Date.now(); W().save(); W().go("quiz");
          return;
        }
        if (act === "again") {
          var d4 = S().drill;
          startDrill(d4.mode, { sub: d4.sub, kp: d4.kp, title: d4.title, ids: d4.ids });
          return;
        }
      };
    });
  }

  return {
    quiz: viewHub, topic: viewTopic, mock: viewMock, wrong: viewWrong, drill: viewDrill,
    bind: bind, dashCard: dashCard, stats: stats, topicSub: function () { return topicSub; }
  };
})();
