/* ===== 题库引擎：由知识点条目自动派生题目 =====
   每个题目都记录来源知识点与来源条目，答案只可能来自知识点库本身。
   同一份数据在每台设备上生成的题目、选项顺序完全一致（用固定种子打乱）。 */
window.QB = (function () {
  var KB = (window.KB_RAW || []).slice();
  var SUBS = { k1: "科目一 · 综合素质", k2: "科目二 · 教育知识与能力" };

  /* 稳定哈希 + 稳定排列 */
  function hash(s) {
    var x = 2166136261;
    for (var i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = (x * 16777619) >>> 0; }
    return x >>> 0;
  }
  function perm(n, seed) {
    var arr = [], s = hash(seed);
    for (var i = 0; i < n; i++) arr.push(i);
    for (var i = n - 1; i > 0; i--) {
      s = (s * 1103515245 + 12345) >>> 0;
      var j = s % (i + 1), t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  }

  /* 组装：知识点 */
  var kps = [], modules = {}, items = [], byId = {}, byKp = {}, facts = [];
  KB.forEach(function (k, ki) {
    k.facts.forEach(function (fa, fi) {
      facts.push({ kp: k, kpIdx: ki, i: fi, t: fa[0], s: fa[1] });
    });
    kps.push({ id: k.id, sub: k.sub, mod: k.mod, name: k.name, n: k.facts.length, idx: ki, facts: k.facts });
    byKp[k.id] = [];
    if (!modules[k.sub + "|" + k.mod]) modules[k.sub + "|" + k.mod] = { sub: k.sub, name: k.mod, kps: [] };
    modules[k.sub + "|" + k.mod].kps.push(k.id);
  });

  /* 取同知识点/同模块的其他条目，用于制造干扰项 */
  function others(f, n) {
    var pool = [], kpFacts = f.kp.facts.map(function (x, i) { return { i: i, t: x[0], s: x[1] }; });
    kpFacts.forEach(function (x) { if (x.i !== f.i) pool.push(x); });
    if (pool.length < n) {
      // 补充同模块其它知识点
      kps.forEach(function (k) {
        if (k.sub === f.kp.sub && k.mod === f.kp.mod && k.id !== f.kp.id) {
          k.facts.forEach(function (x, i) { pool.push({ i: k.id + "#" + i, t: x[0], s: x[1], out: true }); });
        }
      });
    }
    if (pool.length < n) {
      kps.forEach(function (k) {
        if (k.sub === f.kp.sub && k.id !== f.kp.id) {
          k.facts.forEach(function (x, i) { pool.push({ i: k.id + "#" + i, t: x[0], s: x[1], out: true }); });
        }
      });
    }
    var p = perm(pool.length, f.kp.id + "|" + f.i + "|pool");
    var out = [];
    for (var i = 0; i < p.length && out.length < n; i++) {
      var c = pool[p[i]];
      if (c.t === f.t || c.s === f.s) continue;
      out.push(c);
    }
    return out;
  }

  /* 取其它知识点的条目（用于“含义”类题目的干扰项，避免同义正确项） */
  function foreign(f, n) {
    var pool = [];
    kps.forEach(function (k) {
      if (k.sub !== f.kp.sub || k.id === f.kp.id) return;
      k.facts.forEach(function (x, i) { pool.push({ i: k.id + "#" + i, t: x[0], s: x[1], kp: k.name }); });
    });
    // 同模块的排在前面（更贴近考法）
    pool.sort(function (a, b) { return 0; });
    var p = perm(pool.length, f.kp.id + "|" + f.i + "|fg");
    var out = [];
    for (var i = 0; i < p.length && out.length < n; i++) {
      var c = pool[p[i]];
      if (c.t === f.t || c.s === f.s) continue;
      out.push(c);
    }
    return out;
  }

  function add(f, form, label, q, opts, ai, exp) {
    var seed = f.kp.id + "#" + f.i + "#" + form;
    var p = perm(opts.length, seed);
    var arr = p.map(function (k) { return opts[k]; });
    var na = p.indexOf(ai);
    var id = f.kp.id + "-" + f.i + "-" + form;
    var it = {
      id: id, sub: f.kp.sub, mod: f.kp.mod, kp: f.kp.id, kpn: f.kp.name,
      form: form, ft: label, q: q, o: arr, a: na, e: exp, src: f.kp.id + "|" + f.i
    };
    items.push(it); byId[id] = it; byKp[f.kp.id].push(it);
  }

  facts.forEach(function (f) {
    var o3 = others(f, 3);
    if (o3.length < 3) return;

    /* ① 看表述，选术语 */
    add(f, 1, "定义匹配",
      "下列表述所指的是（　）\n" + f.s,
      [f.t].concat(o3.map(function (x) { return x.t; })), 0,
      "「" + f.t + "」：" + f.s + "。");

    /* ② 看术语，选含义（干扰项来自其它知识点，杜绝“同一知识点的另一侧面也算对”） */
    var fg = foreign(f, 3);
    if (fg.length >= 3) {
      add(f, 2, "概念辨析",
        "「" + f.t + "」的含义是（　）",
        [f.s].concat(fg.map(function (x) { return x.s; })), 0,
        "「" + f.t + "」：" + f.s + "。其余选项分别是「" + fg.map(function (x) { return x.t; }).join("」「") + "」的内容。");
    }

    /* ③ 判断：正确表述 */
    add(f, 3, "判断",
      "判断：" + f.s + "（　）",
      ["正确", "错误"], 0,
      "正确。「" + f.t + "」：" + f.s + "。");

    /* ④ 判断：张冠李戴 */
    add(f, 4, "判断",
      "判断：「" + f.t + "」是指" + o3[0].s + "（　）",
      ["正确", "错误"], 1,
      "错误。这句说的是「" + o3[0].t + "」；「" + f.t + "」是指" + f.s + "。");

    /* ⑤ 选错项（需要知识点内条目足够） */
    if (f.kp.facts.length >= 5) {
      var g = o3[0];
      var trueOnes = [];
      f.kp.facts.forEach(function (x, i) {
        if (i === f.i) return;
        if (x[1] === g.s) return;
        if (trueOnes.length < 3) trueOnes.push(x[1]);
      });
      if (trueOnes.length === 3) {
        add(f, 5, "选错项",
          "关于「" + f.kp.name + "」，下列说法错误的是（　）",
          ["「" + f.t + "」是指" + g.s].concat(trueOnes), 0,
          "错误的是「" + f.t + "」那一项——这是「" + g.t + "」的含义；「" + f.t + "」是指" + f.s + "。");
      }
    }

    /* ⑥ 术语归属板块 */
    var modKps = (modules[f.kp.sub + "|" + f.kp.mod] || { kps: [] }).kps;
    var namePool = [];
    modKps.forEach(function (id) { var k = kps.filter(function (x) { return x.id === id; })[0]; if (k && k.id !== f.kp.id) namePool.push(k.name); });
    if (namePool.length < 3) {
      kps.forEach(function (k) { if (k.sub === f.kp.sub && k.id !== f.kp.id && namePool.indexOf(k.name) < 0) namePool.push(k.name); });
    }
    if (namePool.length >= 3) {
      add(f, 6, "板块归属",
        "「" + f.t + "」属于下列哪一个知识板块？",
        [f.kp.name].concat(namePool.slice(0, 3)), 0,
        "「" + f.t + "」属于「" + f.kp.name + "」：" + f.s + "。");
    }

    /* ⑦ 反向选“不属于” */
    var inKp = f.kp.facts.map(function (x, i) { return { i: i, t: x[0] }; });
    var outPool = [];
    kps.forEach(function (k) {
      if (k === f.kp) return;
      if (k.sub !== f.kp.sub) return;
      k.facts.forEach(function (x) { outPool.push({ t: x[0], kp: k.name }); });
    });
    if (inKp.length >= 3 && outPool.length) {
      var pick3 = [], p3 = perm(inKp.length, f.kp.id + "|" + f.i + "|in");
      for (var z = 0; z < p3.length && pick3.length < 3; z++) {
        var c = inKp[p3[z]];
        if (c.i === f.i) continue;
        pick3.push(c.t);
      }
      while (pick3.length < 3 && inKp.length >= 3) pick3.push(inKp[pick3.length % inKp.length].t);
      var outOne = outPool[perm(outPool.length, f.kp.id + "|" + f.i + "|out")[0]];
      add(f, 7, "归属排除",
        "下列各项中，不属于「" + f.kp.name + "」的是（　）",
        pick3.concat([outOne.t]), 3,
        "「" + outOne.t + "」属于「" + outOne.kp + "」；其余三项都属于「" + f.kp.name + "」。");
    }
  });

  return {
    items: items, byId: byId, byKp: byKp, kps: kps, facts: facts, subs: SUBS,
    subName: function (s) { return SUBS[s] || s; },
    kp: function (id) { return kps.filter(function (k) { return k.id === id; })[0]; },
    modulesOf: function (sub) {
      var out = [];
      kps.forEach(function (k) {
        if (k.sub !== sub) return;
        var m = out.filter(function (x) { return x.name === k.mod; })[0];
        if (!m) { m = { name: k.mod, kps: [] }; out.push(m); }
        m.kps.push(k);
      });
      return out;
    },
    kpsOfModule: function (sub, mod) { return kps.filter(function (k) { return k.sub === sub && k.mod === mod; }); }
  };
})();
