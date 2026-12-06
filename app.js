(function () {
  "use strict";

  var YEARS = [2020, 2021, 2022, 2023, 2024, 2025];
  var STORE_KEY = "datang-quiz-v1";
  var banks = {};

  Object.keys(window).forEach(function (k) {
    var m = /^DATA_(\d{4})$/.exec(k);
    if (m) banks[parseInt(m[1], 10)] = window[k];
  });

  function loadStore() {
    try {
      var raw = localStorage.getItem(STORE_KEY);
      if (raw) {
        var s = JSON.parse(raw);
        if (s && s.answers && s.wrong) return s;
      }
    } catch (e) { /* ignore */ }
    return { answers: {}, wrong: {}, last: null };
  }

  var store = loadStore();
  var openExpl = {};
  var zoomOverlay = document.getElementById("zoom");
  var zoomImg = document.getElementById("zoomImg");

  function save() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(store)); } catch (e) { /* ignore */ }
  }

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function parseHash() {
    var h = location.hash.replace(/^#\/?/, "");
    var p = h.split("/").filter(Boolean);
    if (!p.length) return { name: "home" };
    if (p[0] === "wrong") return { name: "wrong" };
    if (p[0] === "settings") return { name: "settings" };
    if (p[0] === "y") {
      var year = parseInt(p[1], 10);
      if (p[2] === "q") return { name: "quiz", year: year, no: parseInt(p[3], 10) };
      return { name: "year", year: year };
    }
    return { name: "home" };
  }

  function go(hash) { location.hash = hash; }

  function bankOf(year) { return banks[year] || null; }

  function findQ(bank, no) {
    if (!bank) return null;
    for (var i = 0; i < bank.questions.length; i++) {
      if (bank.questions[i].no === no) return bank.questions[i];
    }
    return null;
  }

  function findMaterial(bank, id) {
    if (!bank || !id) return null;
    for (var i = 0; i < bank.materials.length; i++) {
      if (bank.materials[i].id === id) return bank.materials[i];
    }
    return null;
  }

  function statsFor(year) {
    var b = bankOf(year);
    if (!b) return { total: 0, done: 0, ok: 0, acc: 0, pct: 0 };
    var done = 0, ok = 0;
    b.questions.forEach(function (q) {
      var a = store.answers[q.id];
      if (a) { done++; if (a.ok) ok++; }
    });
    return {
      total: b.questions.length,
      done: done,
      ok: ok,
      acc: done ? Math.round((ok / done) * 100) : 0,
      pct: Math.round((done / b.questions.length) * 100)
    };
  }

  function overallStats() {
    var total = 0, done = 0, ok = 0;
    YEARS.forEach(function (y) {
      if (!banks[y]) return;
      var s = statsFor(y);
      total += s.total; done += s.done; ok += s.ok;
    });
    return { total: total, done: done, ok: ok, acc: done ? Math.round((ok / done) * 100) : 0 };
  }

  function wrongCount() {
    var n = 0;
    Object.keys(store.wrong).forEach(function (id) {
      if (!store.wrong[id].removed) n++;
    });
    return n;
  }

  function topbar(opts) {
    var left = opts.back
      ? '<button class="icon-btn" data-act="back" data-to="' + opts.back + '" aria-label="返回">‹</button>'
      : "";
    var right = opts.right || '<span style="width:40px"></span>';
    return '<div class="topbar">' + left +
      '<div><div class="tb-title">' + esc(opts.title) + "</div>" +
      (opts.sub ? '<div class="tb-sub">' + esc(opts.sub) + "</div>" : "") +
      "</div><div class=\"tb-spacer\"></div>" + right + "</div>";
  }

  /* ---------------------------- home ---------------------------- */
  function homeView() {
    var o = overallStats();
    var cards = YEARS.map(function (y) {
      var b = bankOf(y);
      if (!b) {
        return '<div class="year-card disabled"><div class="yc-year">' + y +
          '</div><div class="yc-meta">题库整理中</div></div>';
      }
      var s = statsFor(y);
      return '<button class="year-card" data-act="go-year" data-year="' + y + '">' +
        '<div class="yc-year">' + y + "</div>" +
        '<div class="yc-meta">已做 ' + s.done + "/" + s.total + " · 正确率 " + s.acc + "%</div>" +
        '<div class="yc-bar"><i style="width:' + s.pct + '%"></i></div>' +
        "</button>";
    }).join("");

    var wc = wrongCount();
    return '<div class="wrap">' +
      '<div class="hero"><h1 class="app-title">大唐笔试刷题</h1>' +
      '<p class="app-sub">按年份、按模块做题，即时判定，自动收录错题。</p></div>' +
      '<div class="stats-strip">' +
      '<div class="stat"><b>' + o.done + "</b><span>已做题数</span></div>" +
      '<div class="stat"><b>' + o.acc + "%</b><span>总正确率</span></div>" +
      '<div class="stat"><b>' + wc + "</b><span>错题本</span></div>" +
      "</div>" +
      '<div class="home-actions">' +
      '<button class="pill-btn" data-act="wrong">错题本' + (wc ? "（" + wc + "）" : "") + "</button>" +
      '<button class="pill-btn" data-act="settings">设置与备份</button>' +
      "</div>" +
      '<div class="section-title">选择年份</div>' +
      '<div class="year-grid">' + cards + "</div>" +
      '<p class="about">题库依据 PDF 真题整理，答案以原卷解析为准；如发现录入错误，可在设置中导出备份后手动修正数据文件。</p>' +
      "</div>";
  }

  /* ---------------------------- year ---------------------------- */
  function yearView(year) {
    var b = bankOf(year);
    if (!b) {
      return topbar({ title: "题库未就绪", back: "#/" }) +
        '<div class="wrap"><div class="empty"><b>' + year + " 年题库还在整理</b>先做 2020 年吧。</div></div>";
    }
    var s = statsFor(year);
    var tabs = '<button class="tab active" data-act="tab" data-module="all">全部</button>' +
      b.modules.map(function (m) {
        return '<button class="tab" data-act="tab" data-module="' + m.id + '">' + esc(m.name) + "</button>";
      }).join("");

    var grid = b.questions.map(function (q) {
      var a = store.answers[q.id];
      var w = store.wrong[q.id];
      var cls = "qbtn";
      if (a) cls += a.ok ? " ok" : " bad";
      else if (w && !w.removed) cls += " flagged";
      return '<button class="' + cls + '" data-act="open-q" data-year="' + year +
        '" data-no="' + q.no + '" data-module="' + q.moduleId + '">' + q.no + "</button>";
    }).join("");

    var cont = "";
    if (store.last && store.last.year === year) {
      cont = '<button class="continue-btn" data-act="open-q" data-year="' + year +
        '" data-no="' + store.last.no + '">继续上次：第 ' + store.last.no + " 题</button>";
    } else {
      cont = '<button class="continue-btn" data-act="open-q" data-year="' + year + '" data-no="1">开始做题</button>';
    }

    return topbar({ title: year + " 年真题", sub: "共 " + s.total + " 题", back: "#/" }) +
      '<div class="wrap">' +
      '<div class="year-head"><h2 class="year-title">' + year + " 大唐集团招聘笔试</h2>" +
      '<p class="year-meta">已做 ' + s.done + "/" + s.total + " · 正确率 " + s.acc + "%</p></div>" +
      cont +
      '<div class="mod-tabs">' + tabs + "</div>" +
      '<div class="grid">' + grid + "</div>" +
      '<div class="legend"><span><i class="l-ok"></i>做对</span><span><i class="l-bad"></i>做错</span>' +
      '<span><i class="l-new"></i>未做</span><span>黄框＝在错题本</span></div>' +
      "</div>";
  }

  /* ---------------------------- quiz ---------------------------- */
  function quizView(year, no) {
    var b = bankOf(year);
    var q = findQ(b, no);
    if (!b || !q) {
      return topbar({ title: "题目不存在", back: "#/y/" + year }) +
        '<div class="wrap"><div class="empty"><b>没有找到这道题</b>可能题库已更新。</div></div>';
    }

    var a = store.answers[q.id];
    var w = store.wrong[q.id];
    var mat = findMaterial(b, q.materialId);
    var total = b.questions.length;
    var pct = Math.round((q.no / total) * 100);

    var materialHtml = "";
    if (mat) {
      var open = mat.defaultOpen !== undefined ? mat.defaultOpen : q.moduleId === "data";
      var imgs = (mat.images || []).map(function (src) {
        return '<img class="fig" src="' + src + '" data-act="zoom" data-src="' + src + '" alt="材料图">';
      }).join("");
      materialHtml = "<details class=\"material\"" + (open ? " open" : "") + ">" +
        "<summary>" + esc(mat.name) + "</summary>" +
        '<div class="mat-body">' +
        (mat.text ? "<p>" + esc(mat.text) + "</p>" : "") +
        (mat.html || "") + imgs +
        "</div></details>";
    }

    var qimgs = (q.images || []).map(function (src) {
      return '<img class="fig" src="' + src + '" data-act="zoom" data-src="' + src + '" alt="题目图形">';
    }).join("");

    var opts = q.options.map(function (o) {
      var cls = "option";
      if (a) {
        if (o.k === q.answer) cls += " correct";
        else if (o.k === a.sel) cls += " wrong";
        else cls += " dim";
      }
      return '<button class="' + cls + '" data-act="answer" data-k="' + o.k + '"' +
        (a ? " disabled" : "") + '><span class="okey">' + o.k + "</span>" +
        '<span class="otext">' + esc(o.t) + "</span></button>";
    }).join("");

    var fb = "";
    if (a) {
      fb = a.ok
        ? '<div class="fb ok">回答正确</div>'
        : '<div class="fb bad">回答错误，正确答案是 <b>' + q.answer + "</b></div>";
    } else {
      fb = '<div class="fb hint">选择一个答案后立即判定</div>';
    }

    var showExpl = !!openExpl[q.id];
    var expl = '<button class="expl-btn" data-act="toggle-expl" data-id="' + q.id + '">' +
      (showExpl ? "收起解析" : "查看解析") + "</button>" +
      '<div class="expl" id="expl-' + q.id + '"' + (showExpl ? "" : " hidden") + ">" +
      esc(q.explanation) + "</div>";

    var subActions = '<button class="mini-btn" data-act="redo" data-year="' + year + '" data-no="' + q.no + '">重做本题</button>';
    if (w && !w.removed) {
      subActions += '<button class="mini-btn" data-act="remove-wrong" data-id="' + q.id + '">移出错题本</button>';
    }

    var prev = q.no > 1
      ? '<button class="nav-btn" data-act="open-q" data-year="' + year + '" data-no="' + (q.no - 1) + '">上一题</button>'
      : '<button class="nav-btn" disabled>上一题</button>';
    var next = q.no < total
      ? '<button class="nav-btn primary" data-act="open-q" data-year="' + year + '" data-no="' + (q.no + 1) + '">下一题</button>'
      : '<button class="nav-btn" data-act="back" data-to="#/y/' + year + '">返回题目列表</button>';

    return topbar({
      title: q.module + " · 第 " + q.no + " 题",
      sub: "共 " + total + " 题",
      back: "#/y/" + year,
      right: '<button class="text-btn" data-act="wrong">错题本</button>'
    }) +
      '<div class="wrap">' +
      '<div class="quiz-top"><span>' + q.no + " / " + total + "</span>" +
      '<span class="quiz-progress"><i style="width:' + pct + '%"></i></span>' +
      "<span>" + esc(q.module) + "</span></div>" +
      '<div class="card">' + materialHtml +
      '<div class="stem">' + esc(q.stem) + "</div>" + qimgs +
      '<div class="options">' + opts + "</div>" + fb + expl +
      "</div>" +
      '<div class="sub-actions">' + subActions + "</div>" +
      '<div class="nav-row">' + prev + next + "</div>" +
      "</div>";
  }

  /* ---------------------------- wrong book ---------------------------- */
  function wrongView() {
    var items = [];
    Object.keys(store.wrong).forEach(function (id) {
      var w = store.wrong[id];
      if (w.removed) return;
      var year = parseInt(id.slice(0, 4), 10);
      var b = bankOf(year);
      if (!b) return;
      var q = null;
      for (var i = 0; i < b.questions.length; i++) {
        if (b.questions[i].id === id) { q = b.questions[i]; break; }
      }
      if (q) items.push({ q: q, w: w, year: year });
    });
    items.sort(function (x, y) { return (y.w.lastAt || 0) - (x.w.lastAt || 0); });

    var mods = {};
    items.forEach(function (it) { mods[it.q.moduleId] = it.q.module; });
    var tabs = '<button class="tab active" data-act="tab" data-module="all">全部</button>' +
      Object.keys(mods).map(function (id) {
        return '<button class="tab" data-act="tab" data-module="' + id + '">' + esc(mods[id]) + "</button>";
      }).join("");

    var list = items.map(function (it) {
      var q = it.q;
      var preview = q.stem.length > 80 ? q.stem.slice(0, 80) + "…" : q.stem;
      return '<div class="wrong-item" data-module="' + q.moduleId + '">' +
        '<div class="wi-head"><span class="tag year">' + it.year + "</span>" +
        '<span class="tag">第 ' + q.no + " 题</span>" +
        "<span>" + esc(q.module) + "</span>" +
        "<span>错 " + it.w.count + " 次</span></div>" +
        '<div class="wi-stem">' + esc(preview) + "</div>" +
        '<div class="wi-actions">' +
        '<button class="mini-btn redo" data-act="open-q" data-year="' + it.year + '" data-no="' + q.no + '">重做</button>' +
        '<button class="mini-btn" data-act="remove-wrong" data-id="' + q.id + '">移出</button>' +
        "</div></div>";
    }).join("");

    var body = items.length
      ? '<div class="mod-tabs">' + tabs + "</div>" + '<div class="wrong-list">' + list + "</div>"
      : '<div class="empty"><b>错题本是空的</b>做错的题会自动出现在这里，答对后也可以手动移出。</div>';

    return topbar({ title: "错题本", sub: items.length + " 道题", back: "#/" }) +
      '<div class="wrap">' + body + "</div>";
  }

  /* ---------------------------- settings ---------------------------- */
  function settingsView() {
    return topbar({ title: "设置与备份", back: "#/" }) +
      '<div class="wrap">' +
      '<div class="set-card">' +
      setRow("导出备份", "把做题记录和错题本保存为 JSON 文件", "导出", "export") +
      setRow("导入备份", "从 JSON 文件恢复记录（会覆盖当前记录）", "导入", "import") +
      "</div>" +
      '<div class="set-card">' +
      setRow("重置进度", "清空所有做题记录和错题本", "重置", "reset", true) +
      "</div>" +
      '<div class="about">' +
      "<p>数据只保存在当前浏览器（localStorage），换电脑或清理浏览器前请先导出备份。</p>" +
      "<p>年份题库正在陆续整理，2020—2025 年题库均已收录。题目、答案与解析来自 PDF 真题资料，录入时已做一致性检查，仍建议以原卷为准。</p>" +
      "</div>" +
      '<input type="file" id="importFile" accept="application/json,.json" hidden>' +
      "</div>";
  }

  function setRow(title, desc, btn, act, danger) {
    return '<div class="set-row"><div><b>' + esc(title) + "</b><span>" + esc(desc) + "</span></div>" +
      '<button class="set-go' + (danger ? " danger" : "") + '" data-act="' + act + '">' + esc(btn) + "</button></div>";
  }

  /* ---------------------------- actions ---------------------------- */
  function render() {
    var r = parseHash();
    var app = document.getElementById("app");
    if (r.name === "home") app.innerHTML = homeView();
    else if (r.name === "year") app.innerHTML = yearView(r.year);
    else if (r.name === "quiz") app.innerHTML = quizView(r.year, r.no);
    else if (r.name === "wrong") app.innerHTML = wrongView();
    else app.innerHTML = settingsView();
    window.scrollTo(0, 0);
  }

  function handleAnswer(year, no, k) {
    var b = bankOf(year);
    var q = findQ(b, no);
    if (!q || store.answers[q.id]) return;
    var ok = k === q.answer;
    store.answers[q.id] = {
      sel: k,
      ok: ok,
      attempts: 1,
      updatedAt: Date.now()
    };
    if (!ok) {
      var w = store.wrong[q.id] || { count: 0, firstAt: Date.now() };
      w.count += 1;
      w.lastAt = Date.now();
      w.removed = false;
      store.wrong[q.id] = w;
    }
    store.last = { year: year, no: no };
    save();
    var sy = window.scrollY;
    render();
    requestAnimationFrame(function () { window.scrollTo(0, sy); });
  }

  function redo(year, no) {
    var b = bankOf(year);
    var q = findQ(b, no);
    if (!q) return;
    delete store.answers[q.id];
    save();
    render();
  }

  function removeWrong(id) {
    if (store.wrong[id]) {
      store.wrong[id].removed = true;
      save();
      render();
    }
  }

  function exportData() {
    var payload = {
      v: 1,
      exportedAt: new Date().toISOString(),
      answers: store.answers,
      wrong: store.wrong,
      last: store.last
    };
    var blob = new Blob([JSON.stringify(payload, null, 1)], { type: "application/json" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "datang-quiz-backup-" + new Date().toISOString().slice(0, 10) + ".json";
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 800);
  }

  function handleImport(file) {
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var d = JSON.parse(reader.result);
        if (!d || typeof d.answers !== "object" || typeof d.wrong !== "object") {
          throw new Error("文件格式不正确");
        }
        if (!confirm("导入将覆盖当前做题记录，确定继续？")) return;
        store.answers = d.answers;
        store.wrong = d.wrong;
        store.last = d.last || null;
        save();
        alert("导入成功");
        render();
      } catch (err) {
        alert("导入失败：" + err.message);
      }
    };
    reader.readAsText(file);
  }

  document.addEventListener("click", function (e) {
    var t = e.target.closest("[data-act]");
    if (!t) return;
    var act = t.getAttribute("data-act");

    if (act === "go-year") go("#/y/" + t.getAttribute("data-year"));
    else if (act === "open-q") go("#/y/" + t.getAttribute("data-year") + "/q/" + t.getAttribute("data-no"));
    else if (act === "back") go(t.getAttribute("data-to"));
    else if (act === "wrong") go("#/wrong");
    else if (act === "settings") go("#/settings");
    else if (act === "answer") {
      var r = parseHash();
      handleAnswer(r.year, r.no, t.getAttribute("data-k"));
    } else if (act === "redo") {
      redo(parseInt(t.getAttribute("data-year"), 10), parseInt(t.getAttribute("data-no"), 10));
    } else if (act === "remove-wrong") removeWrong(t.getAttribute("data-id"));
    else if (act === "toggle-expl") {
      var id = t.getAttribute("data-id");
      var box = document.getElementById("expl-" + id);
      if (!box) return;
      var show = box.hidden;
      box.hidden = !show;
      t.textContent = show ? "收起解析" : "查看解析";
      if (show) openExpl[id] = true; else delete openExpl[id];
    } else if (act === "tab") {
      var mod = t.getAttribute("data-module");
      var tabs = t.parentNode.querySelectorAll(".tab");
      for (var i = 0; i < tabs.length; i++) tabs[i].classList.toggle("active", tabs[i] === t);
      var nodes = document.querySelectorAll(".qbtn, .wrong-item");
      for (var j = 0; j < nodes.length; j++) {
        var ok = mod === "all" || nodes[j].getAttribute("data-module") === mod;
        nodes[j].style.display = ok ? "" : "none";
      }
    } else if (act === "export") exportData();
    else if (act === "import") {
      var f = document.getElementById("importFile");
      if (f) f.click();
    } else if (act === "reset") {
      if (confirm("确定清空所有做题记录和错题本？此操作不可撤销。")) {
        store = { answers: {}, wrong: {}, last: null };
        save();
        render();
      }
    } else if (act === "zoom") {
      zoomImg.src = t.getAttribute("data-src");
      zoomOverlay.hidden = false;
    }
  });

  zoomOverlay.addEventListener("click", function () {
    zoomOverlay.hidden = true;
    zoomImg.removeAttribute("src");
  });

  document.addEventListener("change", function (e) {
    if (e.target && e.target.id === "importFile" && e.target.files && e.target.files[0]) {
      handleImport(e.target.files[0]);
      e.target.value = "";
    }
  });

  window.addEventListener("hashchange", render);

  if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol)) {
    navigator.serviceWorker.register("sw.js").catch(function () { /* ignore */ });
  }

  render();
})();
