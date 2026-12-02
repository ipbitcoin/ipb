/* Comportamento partilhado das lições: quizzes, conversor de sats
   e marca de lição concluída. O estado fica só neste browser (localStorage). */
(function () {
  "use strict";

  // Quando a lição é servida pelo site, o curso e o progresso vêm do servidor.
  var COURSE = window.__IPB_COURSE__ || null;
  var NS = COURSE && COURSE.slug ? COURSE.slug + ":" : "";

  function read(key) {
    try { return window.localStorage.getItem(key); } catch (e) { return null; }
  }
  function write(key, value) {
    try { window.localStorage.setItem(key, value); } catch (e) { /* sem armazenamento: a página funciona na mesma */ }
  }

  // ── Curso servido pelo site: acesso, desbloqueio e navegação ───────────
  // Fora do site (pré-visualização local) não há lista de lições nem bloqueios.
  var LESSONS = COURSE && Array.isArray(COURSE.lessons) ? COURSE.lessons : null;
  var FREE = COURSE && typeof COURSE.free === "number" ? COURSE.free : 0;
  var OWNER = Boolean(COURSE && COURSE.owned);
  var current = LESSONS ? LESSONS.findIndex(function (l) { return l.id === COURSE.lesson; }) : -1;
  var passKey = function (id) { return "ipb:quiz:" + NS + id; };
  var lessonHref = function (l) { return "/aula/" + COURSE.slug + "/" + l.slug; };
  var buyHref = COURSE ? "/curso-online/" + COURSE.slug + "?status=locked" : "";
  var escapeHtml = function (t) {
    return String(t).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; });
  };
  // Uma lição está superada quando todas as perguntas foram respondidas certo
  // (guardado neste browser) ou quando já está concluída na conta.
  var isPassed = function (id) {
    return read(passKey(id)) === "1" ||
      (OWNER && Array.isArray(COURSE.completed) && COURSE.completed.indexOf(id) !== -1);
  };
  // "open": pode ler. "buy": é preciso comprar o curso. "locked": falta superar a lição anterior.
  // Quem comprou o curso salta entre lições à vontade, sem responder aos quizzes.
  var stateOf = function (i) {
    if (OWNER) return "open";
    if (i >= FREE) return "buy";
    if (i > 0 && !isPassed(LESSONS[i - 1].id)) return "locked";
    return "open";
  };

  // Ligação «Seguinte» do fim da lição.
  var nextLink = document.querySelector(".pager a.next");
  var updateNext = function () {
    if (!nextLink || current < 0 || current >= LESSONS.length - 1) return;
    var label = nextLink.querySelector("span");
    var small = nextLink.querySelector("small");
    if (!label || !small) return;
    if (!nextLink.hasAttribute("data-href")) {
      nextLink.setAttribute("data-href", nextLink.getAttribute("href") || "");
      nextLink.setAttribute("data-label", label.textContent);
      nextLink.setAttribute("data-small", small.textContent);
    }
    var st = stateOf(current + 1);
    nextLink.classList.toggle("is-locked", st === "locked");
    if (st === "open") {
      nextLink.setAttribute("href", nextLink.getAttribute("data-href"));
      nextLink.removeAttribute("aria-disabled");
      small.textContent = nextLink.getAttribute("data-small");
      label.textContent = nextLink.getAttribute("data-label");
    } else if (st === "buy") {
      nextLink.setAttribute("href", buyHref);
      nextLink.removeAttribute("aria-disabled");
      small.textContent = "Fim do acesso livre";
      label.textContent = "Comprar o curso para continuar";
    } else {
      nextLink.removeAttribute("href");
      nextLink.setAttribute("aria-disabled", "true");
      small.textContent = "Lição seguinte bloqueada";
      label.textContent = "Responder certo a todas as perguntas para a abrir";
    }
  };

  // Navegação lateral por módulos e lições: painel à direita nos ecrãs largos
  // e gaveta por baixo nos estreitos. O módulo em que se está fica sempre aberto.
  var ICON_CHECK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M9.9997 15.1709L19.1921 5.97852L20.6063 7.39273L9.9997 17.9993L3.63574 11.6354L5.04996 10.2212L9.9997 15.1709Z"/></svg>';
  var ICON_LOCK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="M19 10H20C20.5523 10 21 10.4477 21 11V21C21 21.5523 20.5523 22 20 22H4C3.44772 22 3 21.5523 3 21V11C3 10.4477 3.44772 10 4 10H5V9C5 5.13401 8.13401 2 12 2C15.866 2 19 5.13401 19 9V10ZM17 10V9C17 6.23858 14.7614 4 12 4C9.23858 4 7 6.23858 7 9V10H17ZM11 14V18H13V14H11Z"/></svg>';
  var ICON_CHEV = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 15.0006L7.75732 10.758L9.17154 9.34375L12 12.1722L14.8284 9.34375L16.2426 10.758L12 15.0006Z"/></svg>';
  var ICON_CLOSE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M11.9997 10.5865L16.9495 5.63672L18.3637 7.05093L13.4139 12.0007L18.3637 16.9504L16.9495 18.3646L11.9997 13.4149L7.04996 18.3646L5.63574 16.9504L10.5855 12.0007L5.63574 7.05093L7.04996 5.63672L11.9997 10.5865Z"/></svg>';
  var navItems = [];
  var navMods = [];
  var navUi = {};
  var el = function (tag, cls, html) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (html !== undefined) n.innerHTML = html;
    return n;
  };
  var wideQuery = window.matchMedia ? window.matchMedia("(min-width: 1300px)") : { matches: false };
  var scrollNavToCurrent = function () {
    var a = navItems[current];
    if (!a || !navUi.body) return;
    var r = a.getBoundingClientRect();
    var b = navUi.body.getBoundingClientRect();
    navUi.body.scrollTop += (r.top - b.top) - navUi.body.clientHeight / 2 + r.height / 2;
  };
  var setNavOpen = function (open, returnFocus) {
    var wide = wideQuery.matches;
    navUi.wrap.classList.toggle("is-open", open);
    navUi.toggle.setAttribute("aria-expanded", open ? "true" : "false");
    navUi.backdrop.hidden = !(open && !wide);
    document.documentElement.classList.toggle("sn-lock", open && !wide);
    if (wide) write("ipb:nav:open", open ? "1" : "0");
    if (open) window.requestAnimationFrame(scrollNavToCurrent);
    if (!open && returnFocus) navUi.toggle.focus();
  };
  var buildNav = function () {
    if (!LESSONS || document.getElementById("sidenav")) return;
    var wrap = el("div", "sn");
    var toggle = el("button", "sn-toggle",
      '<span class="sn-ring" aria-hidden="true"></span><span>Lições</span><span class="sn-toggle-count"></span>');
    toggle.type = "button";
    toggle.setAttribute("aria-expanded", "false");
    toggle.setAttribute("aria-controls", "sidenav");
    var backdrop = el("div", "sn-backdrop");
    backdrop.hidden = true;
    var panel = el("nav", "sn-panel");
    panel.id = "sidenav";
    panel.setAttribute("aria-label", "Módulos e lições");

    var top = el("div", "sn-top");
    var close = el("button", "sn-close", ICON_CLOSE);
    close.type = "button";
    close.setAttribute("aria-label", "Fechar a navegação");
    top.appendChild(el("p", "sn-head", "Neste curso"));
    top.appendChild(close);
    var stat = el("p", "sn-stat");
    var bar = el("div", "sn-bar", "<span></span>");
    var topWrap = el("div", "sn-top-wrap");
    topWrap.appendChild(top);
    topWrap.appendChild(stat);
    topWrap.appendChild(bar);
    panel.appendChild(topWrap);

    var body = el("div", "sn-body");
    var groups = [];
    LESSONS.forEach(function (l, i) {
      var g = groups.length ? groups[groups.length - 1] : null;
      if (!g || g.module !== l.module) {
        g = { module: l.module, name: l.moduleName, items: [] };
        groups.push(g);
      }
      g.items.push(i);
    });
    groups.forEach(function (g) {
      var isCur = g.items.indexOf(current) !== -1;
      var sec = el("section", "sn-mod" + (isCur ? " is-current is-open" : ""));
      var head = el("button", "sn-mod-head");
      head.type = "button";
      head.innerHTML = '<span class="sn-mod-title">' + escapeHtml(g.module > 0 ? "Módulo " + g.module + " · " + g.name : g.name) +
        '</span><span class="sn-mod-count"></span><span class="sn-chev">' + ICON_CHEV + '</span>';
      head.setAttribute("aria-expanded", isCur ? "true" : "false");
      if (isCur) head.setAttribute("aria-disabled", "true");
      head.addEventListener("click", function () {
        if (isCur) return;
        var open = !sec.classList.contains("is-open");
        sec.classList.toggle("is-open", open);
        head.setAttribute("aria-expanded", open ? "true" : "false");
      });
      var wrapBody = el("div", "sn-mod-body");
      var inner = el("div", "sn-mod-inner");
      var ol = el("ol", "sn-list");
      g.items.forEach(function (i) {
        var li = el("li");
        var a = el("a", "sn-item",
          '<span class="sn-dot"></span><span class="sn-text"><span class="sn-title">' + escapeHtml(LESSONS[i].title) +
          '</span><span class="sn-meta"></span></span>');
        li.appendChild(a);
        ol.appendChild(li);
        navItems[i] = a;
      });
      inner.appendChild(ol);
      wrapBody.appendChild(inner);
      sec.appendChild(head);
      sec.appendChild(wrapBody);
      body.appendChild(sec);
      navMods.push({ sec: sec, items: g.items, count: head.querySelector(".sn-mod-count") });
    });
    panel.appendChild(body);

    wrap.appendChild(toggle);
    wrap.appendChild(backdrop);
    wrap.appendChild(panel);
    document.body.appendChild(wrap);
    navUi = { wrap: wrap, toggle: toggle, backdrop: backdrop, panel: panel, body: body, stat: stat, bar: bar };

    toggle.addEventListener("click", function () { setNavOpen(true); });
    close.addEventListener("click", function () { setNavOpen(false, true); });
    backdrop.addEventListener("click", function () { setNavOpen(false, true); });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && wrap.classList.contains("is-open") && !wideQuery.matches) setNavOpen(false, true);
    });
    // Setas para cima e para baixo percorrem os módulos e as lições.
    panel.addEventListener("keydown", function (e) {
      if (["ArrowDown", "ArrowUp", "Home", "End"].indexOf(e.key) === -1) return;
      var list = Array.prototype.slice.call(panel.querySelectorAll(".sn-mod-head, .sn-item[href]")).filter(function (n) {
        return n.offsetParent !== null && window.getComputedStyle(n).visibility !== "hidden";
      });
      var at = list.indexOf(document.activeElement);
      var to = e.key === "Home" ? 0 : e.key === "End" ? list.length - 1 : at + (e.key === "ArrowDown" ? 1 : -1);
      if (at === -1 || to < 0 || to >= list.length) return;
      e.preventDefault();
      list[to].focus();
    });
    var applyDefault = function () {
      var wide = wideQuery.matches;
      setNavOpen(wide && read("ipb:nav:open") !== "0");
    };
    if (wideQuery.addEventListener) wideQuery.addEventListener("change", applyDefault);
    applyDefault();
    window.requestAnimationFrame(function () { window.requestAnimationFrame(scrollNavToCurrent); });
  };
  var updateNav = function () {
    if (!navUi.wrap) return;
    var passedN = 0;
    navItems.forEach(function (a, i) {
      var st = stateOf(i);
      var passed = isPassed(LESSONS[i].id);
      if (passed) passedN++;
      var dot = a.querySelector(".sn-dot");
      var meta = a.querySelector(".sn-meta");
      a.classList.toggle("is-current", i === current);
      a.classList.toggle("is-passed", passed);
      a.classList.toggle("is-buy", st === "buy");
      a.classList.toggle("is-locked", st === "locked");
      if (i === current) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
      var note = "";
      if (st === "locked") {
        a.removeAttribute("href");
        a.setAttribute("aria-disabled", "true");
        note = "Responder ao quiz anterior";
      } else {
        a.removeAttribute("aria-disabled");
        a.setAttribute("href", st === "buy" ? buyHref : lessonHref(LESSONS[i]));
        if (st === "buy") note = "Requer o curso";
        else if (i < FREE && !OWNER) note = "Acesso livre";
      }
      dot.innerHTML = passed ? ICON_CHECK : (st === "buy" ? ICON_LOCK : escapeHtml(LESSONS[i].id));
      meta.textContent = LESSONS[i].minutes + " min" + (note ? " · " + note : "");
    });
    navMods.forEach(function (m) {
      var n = m.items.filter(function (i) { return isPassed(LESSONS[i].id); }).length;
      m.count.textContent = n + "/" + m.items.length;
    });
    var total = LESSONS.length;
    navUi.stat.innerHTML = "<strong>" + passedN + "</strong> de " + total + " lições concluídas";
    navUi.bar.firstChild.style.width = (total ? Math.round(passedN / total * 100) : 0) + "%";
    navUi.toggle.querySelector(".sn-toggle-count").textContent = passedN + "/" + total;
    navUi.toggle.querySelector(".sn-ring").style.setProperty("--p", String(total ? Math.round(passedN / total * 100) : 0));
  };
  var syncDone = function () {};
  var refreshAccess = function () {
    if (!LESSONS) return;
    updateNext();
    updateNav();
    syncDone();
  };

  if (LESSONS) {
    buildNav();
    updateNav();
    // Quem abre uma lição por endereço sem ter superado a anterior vê só o aviso.
    if (current > 0 && stateOf(current) === "locked") {
      var holder = document.querySelector("article");
      var before = LESSONS[current - 1];
      if (holder) {
        holder.innerHTML = '<p class="eyebrow">Lição bloqueada</p><h1>Primeiro, a lição anterior</h1>' +
          '<p>Esta lição abre depois de responder certo a todas as perguntas da lição anterior, «' + escapeHtml(before.title) + '».</p>' +
          '<p><a class="btn" href="' + lessonHref(before) + '">Ir para a lição anterior</a></p>';
      }
      return;
    }
  }

  // Quizzes: escolhe-se uma opção e verifica-se. No site, quem erra volta a tentar
  // sem ver a resposta certa, e a lição seguinte só abre com todas as perguntas certas.
  var quizzes = Array.prototype.slice.call(document.querySelectorAll(".quiz"));
  var checkLesson = function () {
    if (!LESSONS || !quizzes.length) return;
    var all = quizzes.every(function (q) { return q.getAttribute("data-solved") === "1"; });
    if (all) {
      write(passKey(COURSE.lesson), "1");
      refreshAccess();
    }
  };
  quizzes.forEach(function (quiz) {
    var answer = Number(quiz.getAttribute("data-answer"));
    var button = quiz.querySelector("[data-check]");
    var feedback = quiz.querySelector(".feedback");
    var options = Array.prototype.slice.call(quiz.querySelectorAll(".opt"));
    var explanation = quiz.querySelector(".explanation");

    button.addEventListener("click", function () {
      var chosen = options.findIndex(function (o) { return o.querySelector("input").checked; });
      if (chosen === -1) {
        feedback.textContent = "Escolher uma opção primeiro.";
        return;
      }
      options.forEach(function (o) { o.classList.remove("is-right", "is-wrong"); });
      var right = chosen === answer;
      feedback.innerHTML = "";
      var lead = document.createElement("strong");
      lead.className = right ? "ok" : "bad";
      if (LESSONS && !right) {
        options[chosen].classList.add("is-wrong");
        quiz.removeAttribute("data-solved");
        lead.textContent = "Ainda não. ";
        feedback.appendChild(lead);
        feedback.appendChild(document.createTextNode("Tentar outra vez."));
        return;
      }
      options[answer].classList.add("is-right");
      if (!right) options[chosen].classList.add("is-wrong");
      lead.textContent = right ? "Certo. " : "Ainda não. ";
      feedback.appendChild(lead);
      feedback.appendChild(document.createTextNode(explanation.textContent));
      if (LESSONS) {
        quiz.setAttribute("data-solved", "1");
        checkLesson();
      }
    });
  });

  // Conversor entre satoshis e bitcoin (1 BTC = 100 000 000 sats).
  var sats = document.getElementById("sats");
  var btc = document.getElementById("btc");
  if (sats && btc) {
    var fmt = function (n, max) {
      return n.toLocaleString("pt-PT", { maximumFractionDigits: max, useGrouping: false });
    };
    var parse = function (v) { return parseFloat(String(v).replace(/\s/g, "").replace(",", ".")); };
    sats.addEventListener("input", function () {
      var n = parse(sats.value);
      btc.value = isFinite(n) ? fmt(n / 1e8, 8) : "";
    });
    btc.addEventListener("input", function () {
      var n = parse(btc.value);
      sats.value = isFinite(n) ? fmt(Math.round(n * 1e8), 0) : "";
    });
  }

  // Listas de verificação: o estado de cada caixa guarda-se no dispositivo.
  document.querySelectorAll(".checklist input[type=checkbox]").forEach(function (cb) {
    var key = "ipb:" + NS + cb.id;
    cb.checked = read(key) === "1";
    cb.addEventListener("change", function () { write(key, cb.checked ? "1" : "0"); });
  });


  // Gráfico do poder de compra (lição 3.2): acompanha os valores da calculadora.
  var chartState = null;
  var CH = { W0: 84, W1: 356, H0: 44, H1: 252 };
  var fmtE = function (v) { return v.toLocaleString("pt-PT", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }); };
  var fmtN = function (v) { return v.toLocaleString("pt-PT", { maximumFractionDigits: 1 }); };
  var drawCalcChart = function (a, r, y) {
    var g = document.getElementById("calc-chart-dyn");
    if (!g) return;
    var cur = document.getElementById("calc-chart-cur");
    if (cur) cur.innerHTML = "";
    if (!isFinite(a) || !isFinite(r) || !isFinite(y) || a <= 0 || r <= 0 || y <= 0) { chartState = null; g.innerHTML = ""; return; }
    chartState = { a: a, r: r, y: y };
    var W0 = CH.W0, W1 = CH.W1, H0 = CH.H0, H1 = CH.H1, n = 60;
    var px = function (t) { return W0 + (W1 - W0) * (t / y); };
    var py = function (v) { return H1 - (H1 - H0) * (v / a); };
    var path = function (rate) {
      var f = 1 + rate / 100, d = "";
      for (var i = 0; i <= n; i++) {
        var t = y * i / n;
        d += (i ? " L" : "M") + px(t).toFixed(1) + " " + py(a / Math.pow(f, t)).toFixed(1);
      }
      return d;
    };
    var f = 1 + r / 100;
    var curve = path(r);
    var lost = "M" + W0 + " " + H0 + " L" + W1 + " " + H0;
    for (var k = n; k >= 0; k--) {
      var tk = y * k / n;
      lost += " L" + px(tk).toFixed(1) + " " + py(a / Math.pow(f, tk)).toFixed(1);
    }
    lost += " Z";
    var vEnd = a / Math.pow(f, y), half = Math.log(2) / Math.log(f), yh = py(a / 2);
    var s = "";
    s += '<path d="' + lost + '" fill="#fdeeee"/>';
    s += '<line x1="' + W0 + '" y1="' + yh.toFixed(1) + '" x2="' + W1 + '" y2="' + yh.toFixed(1) + '" stroke="#c4c4c4" stroke-width="1.8" stroke-dasharray="5 5"/>';
    s += '<path d="M' + W0 + ' ' + H0 + ' L' + W0 + ' ' + H1 + ' L' + W1 + ' ' + H1 + '" fill="none" stroke="#a3a3a3" stroke-width="1.8" stroke-linecap="round"/>';
    var refs = [2, 3, 6, 10], labels = [{ y: py(vEnd), text: fmtN(r) + "%", strong: true }];
    refs.forEach(function (rr) {
      if (Math.abs(rr - r) < 0.05) return;
      s += '<path d="' + path(rr) + '" fill="none" stroke="#c4c4c4" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>';
      labels.push({ y: py(a / Math.pow(1 + rr / 100, y)), text: rr + "%", strong: false });
    });
    s += '<path d="' + curve + '" fill="none" stroke="#f29500" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>';
    var placed = [];
    labels.sort(function (p, q) { return (q.strong ? 1 : 0) - (p.strong ? 1 : 0); }).forEach(function (l) {
      if (placed.some(function (yy) { return Math.abs(yy - l.y) < 17; })) return;
      placed.push(l.y);
      s += '<text x="' + (W1 + 14) + '" y="' + (l.y + 5).toFixed(1) + '" font-size="15" font-weight="' + (l.strong ? 700 : 400) + '" fill="' + (l.strong ? "#0a0a0a" : "#737373") + '">' + l.text + '</text>';
    });
    s += '<text x="76" y="' + (H0 + 5) + '" text-anchor="end" font-size="15" font-weight="600" fill="#0a0a0a">' + fmtE(a) + '</text>';
    s += '<text x="76" y="' + (yh + 5).toFixed(1) + '" text-anchor="end" font-size="15" fill="#525252">' + fmtE(a / 2) + '</text>';
    s += '<text x="76" y="' + (H1 + 5) + '" text-anchor="end" font-size="15" fill="#525252">0</text>';
    s += '<text x="' + W0 + '" y="' + (H1 + 26) + '" font-size="15" fill="#525252">hoje</text>';
    s += '<text x="' + W1 + '" y="' + (H1 + 26) + '" text-anchor="end" font-size="15" fill="#525252">daqui a ' + fmtN(y) + ' anos</text>';
    if (half <= y) {
      var hx = px(half), left = hx > (W0 + W1) / 2 + 20;
      s += '<line x1="' + hx.toFixed(1) + '" y1="' + yh.toFixed(1) + '" x2="' + hx.toFixed(1) + '" y2="' + H1 + '" stroke="#0a0a0a" stroke-width="1.8" stroke-dasharray="4 4"/>';
      s += '<circle cx="' + hx.toFixed(1) + '" cy="' + yh.toFixed(1) + '" r="6" fill="#0a0a0a" stroke="#fff" stroke-width="2"/>';
      s += '<text x="' + (left ? hx - 10 : hx + 10).toFixed(1) + '" y="' + (H1 - 10) + '" text-anchor="' + (left ? "end" : "start") + '" font-size="15" font-weight="600" fill="#0a0a0a">metade em ' + fmtN(half) + ' anos</text>';
    }
    s += '<circle cx="' + W1 + '" cy="' + py(vEnd).toFixed(1) + '" r="6" fill="#f29500" stroke="#0a0a0a" stroke-width="2.2"/>';
    s += '<text x="' + (W1 - 4) + '" y="' + (py(vEnd) - 12).toFixed(1) + '" text-anchor="end" font-size="16" font-weight="700" fill="#0a0a0a">' + fmtE(vEnd) + '</text>';
    g.innerHTML = s;
  };
  var chartSvg = document.getElementById("calc-chart");
  if (chartSvg) {
    var moveCursor = function (ev) {
      var cur = document.getElementById("calc-chart-cur");
      if (!cur || !chartState) return;
      var rect = chartSvg.getBoundingClientRect();
      var x = (ev.clientX - rect.left) * (chartSvg.viewBox.baseVal.width / rect.width);
      if (x < CH.W0 || x > CH.W1) { cur.innerHTML = ""; return; }
      var a = chartState.a, y = chartState.y, f = 1 + chartState.r / 100;
      var t = (x - CH.W0) / (CH.W1 - CH.W0) * y, v = a / Math.pow(f, t);
      var cy = CH.H1 - (CH.H1 - CH.H0) * (v / a);
      var tx = Math.min(Math.max(x, CH.W0 + 64), CH.W1 - 64);
      cur.innerHTML =
        '<line x1="' + x.toFixed(1) + '" y1="' + CH.H0 + '" x2="' + x.toFixed(1) + '" y2="' + CH.H1 + '" stroke="#0a0a0a" stroke-width="1.5"/>' +
        '<circle cx="' + x.toFixed(1) + '" cy="' + cy.toFixed(1) + '" r="6.5" fill="#f29500" stroke="#0a0a0a" stroke-width="2.4"/>' +
        '<rect x="' + (tx - 66).toFixed(1) + '" y="' + (CH.H0 - 2) + '" width="132" height="44" rx="9" fill="#0a0a0a"/>' +
        '<text x="' + tx.toFixed(1) + '" y="' + (CH.H0 + 17) + '" text-anchor="middle" font-size="14" fill="#fff">daqui a ' + fmtN(t) + ' anos</text>' +
        '<text x="' + tx.toFixed(1) + '" y="' + (CH.H0 + 37) + '" text-anchor="middle" font-size="16" font-weight="700" fill="#fff">' + fmtE(v) + '</text>';
    };
    chartSvg.addEventListener("pointermove", moveCursor);
    chartSvg.addEventListener("pointerdown", moveCursor);
    chartSvg.addEventListener("pointerleave", function () { var c = document.getElementById("calc-chart-cur"); if (c) c.innerHTML = ""; });
  }

  // Calculadora de poder de compra (lição 2.2).
  var calc = document.getElementById("calc");
  if (calc) {
    var amount = document.getElementById("calc-amount");
    var rate = document.getElementById("calc-rate");
    var years = document.getElementById("calc-years");
    var out = document.getElementById("calc-out");
    var eur = function (n) { return n.toLocaleString("pt-PT", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }); };
    var num = function (el) { return parseFloat(String(el.value).replace(",", ".")); };
    var run = function () {
      var a = num(amount), r = num(rate), y = num(years);
      if (!isFinite(a) || !isFinite(r) || !isFinite(y) || a < 0 || r <= 0 || y < 0) {
        out.textContent = "Escrever valores positivos nos três campos.";
        drawCalcChart(NaN, NaN, NaN);
        return;
      }
      var power = a / Math.pow(1 + r / 100, y);
      drawCalcChart(a, r, y);
      var half = Math.log(2) / Math.log(1 + r / 100);
      out.innerHTML = "";
      var l1 = document.createElement("p");
      l1.innerHTML = "Daqui a <strong>" + y.toLocaleString("pt-PT") + " anos</strong>, " + eur(a) + " compram o que hoje compram <strong>" + eur(power) + "</strong>.";
      var l2 = document.createElement("p");
      l2.innerHTML = "O poder de compra cai para metade em cerca de <strong>" + half.toLocaleString("pt-PT", { maximumFractionDigits: 1 }) + " anos</strong> (Regra dos 72: " + (72 / r).toLocaleString("pt-PT", { maximumFractionDigits: 1 }) + ").";
      out.appendChild(l1); out.appendChild(l2);
    };
    [amount, rate, years].forEach(function (el) { el.addEventListener("input", run); });
    run();
  }


  // Figuras com estados: os botões de .fig-tabs mostram um grupo do SVG e escondem os outros.
  document.querySelectorAll(".fig-tabs").forEach(function (tabs) {
    var fig = tabs.closest("figure");
    if (!fig) return;
    tabs.hidden = false;
    var btns = tabs.querySelectorAll("button[data-fig-show]");
    btns.forEach(function (b) {
      b.addEventListener("click", function () {
        btns.forEach(function (x) { x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
        fig.querySelectorAll("[data-fig-state]").forEach(function (g) {
          g.style.display = g.id === b.getAttribute("data-fig-show") ? "" : "none";
        });
      });
    });
  });


  // Gráfico de emissão (lição 5.1): cursor com o ano, os bitcoins criados e a recompensa.
  var emSvg = document.getElementById("emission-chart");
  if (emSvg) {
    var EH = [2009.0, 2012.9, 2016.5, 2020.4, 2024.3];
    for (var ek = 1; ek <= 14; ek++) EH.push(2024.3 + 4 * ek);
    var emSupply = function (yr) {
      var s = 0;
      for (var k = 0; k < EH.length - 1; k++) {
        var a = EH[k], b = EH[k + 1], r = 50 / Math.pow(2, k);
        if (yr <= a) break;
        s += r * 210000 * (Math.min(yr, b) - a) / (b - a);
      }
      return s;
    };
    var emReward = function (yr) {
      for (var k = 0; k < EH.length - 1; k++) if (EH[k] <= yr && yr < EH[k + 1]) return 50 / Math.pow(2, k);
      return 50 / Math.pow(2, EH.length - 2);
    };
    var emMove = function (ev) {
      var cur = document.getElementById("emission-cur");
      var rect = emSvg.getBoundingClientRect();
      var x = (ev.clientX - rect.left) * (emSvg.viewBox.baseVal.width / rect.width);
      if (x < 56 || x > 404) { cur.innerHTML = ""; return; }
      var yr = 2009 + (x - 56) / (404 - 56) * (2036 - 2009);
      var sup = emSupply(yr), rw = emReward(yr);
      var cy = 170 - (170 - 44) * (sup / 21e6);
      var tx = Math.min(Math.max(x, 56 + 92), 404 - 92);
      var ty = x < 150 ? 52 : 100;
      var fm = function (v, d) { return v.toLocaleString("pt-PT", { maximumFractionDigits: d }); };
      cur.innerHTML =
        '<line x1="' + x.toFixed(1) + '" y1="44" x2="' + x.toFixed(1) + '" y2="296" stroke="#0a0a0a" stroke-width="1.5"/>' +
        '<circle cx="' + x.toFixed(1) + '" cy="' + cy.toFixed(1) + '" r="6" fill="#f29500" stroke="#0a0a0a" stroke-width="2.2"/>' +
        '<rect x="' + (tx - 92).toFixed(1) + '" y="' + ty + '" width="184" height="64" rx="9" fill="#0a0a0a"/>' +
        '<text x="' + tx.toFixed(1) + '" y="' + (ty + 20) + '" text-anchor="middle" font-size="15" font-weight="700" fill="#fff">' + Math.floor(yr) + '</text>' +
        '<text x="' + tx.toFixed(1) + '" y="' + (ty + 39) + '" text-anchor="middle" font-size="16" font-weight="700" fill="#f29500">' + fm(sup / 1e6, 2) + ' milhões criados</text>' +
        '<text x="' + tx.toFixed(1) + '" y="' + (ty + 57) + '" text-anchor="middle" font-size="14" fill="#fff">recompensa ' + fm(rw, 3) + ' BTC</text>';
    };
    var emToday = document.getElementById("emission-today");
    if (emToday) {
      var nowD = new Date();
      var yrNow = nowD.getFullYear() + (nowD.getMonth() + (nowD.getDate() - 1) / 31) / 12;
      if (yrNow > 2009 && yrNow < 2036) {
        var tx0 = 56 + (yrNow - 2009) / (2036 - 2009) * (404 - 56);
        var supNow = emSupply(yrNow), ty0 = 170 - (170 - 44) * (supNow / 21e6);
        var pct = Math.round(supNow / 21e6 * 100);
        emToday.innerHTML =
          '<line x1="' + tx0.toFixed(1) + '" y1="' + (ty0 + 8).toFixed(1) + '" x2="' + tx0.toFixed(1) + '" y2="170" stroke="#0a0a0a" stroke-width="1.8" stroke-dasharray="4 4"/>' +
          '<circle cx="' + tx0.toFixed(1) + '" cy="' + ty0.toFixed(1) + '" r="6.5" fill="#0a0a0a" stroke="#fff" stroke-width="2"/>' +
          '<text x="' + (tx0 - 8).toFixed(1) + '" y="132" text-anchor="end" font-size="15" font-weight="700" fill="#0a0a0a">hoje</text>' +
          '<text x="' + (tx0 - 8).toFixed(1) + '" y="150" text-anchor="end" font-size="15" fill="#525252">' + pct + '% criado</text>';
      }
    }
    emSvg.addEventListener("pointermove", emMove);
    emSvg.addEventListener("pointerdown", emMove);
    emSvg.addEventListener("pointerleave", function () { var c = document.getElementById("emission-cur"); if (c) c.innerHTML = ""; });
  }

  // Lição concluída. Quem comprou o curso guarda o estado na conta, no servidor.
  // Quem só lê as lições de acesso livre guarda-o neste browser. No site, o botão só
  // fica ativo depois de responder certo a todas as perguntas.
  var done = document.getElementById("done");
  if (done) {
    var lesson = done.getAttribute("data-lesson");
    var doneKey = "ipb:done:" + NS + lesson;
    var isOn = function () { return done.getAttribute("aria-pressed") === "true"; };
    var set = function (on) {
      done.setAttribute("aria-pressed", on ? "true" : "false");
      done.textContent = on ? "Lição concluída ✓" : "Marcar como concluída";
      done.classList.toggle("secondary", on);
    };
    var hint = null;
    if (LESSONS) {
      hint = document.createElement("p");
      hint.className = "done-hint";
      hint.textContent = "Para concluir a lição e abrir a seguinte, responder certo a todas as perguntas.";
      done.parentNode.appendChild(hint);
    }
    if (OWNER) {
      set(Array.isArray(COURSE.completed) && COURSE.completed.indexOf(lesson) !== -1);
    } else {
      set(read(doneKey) === "1");
    }
    syncDone = function () {
      if (!hint) return;
      var ok = isPassed(lesson) || isOn();
      done.disabled = !ok;
      hint.hidden = ok;
    };
    done.addEventListener("click", function () {
      var on = !isOn();
      if (LESSONS && on && !isPassed(lesson)) return;
      if (!OWNER) {
        write(doneKey, on ? "1" : "0");
        set(on);
        refreshAccess();
        return;
      }
      done.disabled = true;
      fetch("/api/curso/progresso", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ course: COURSE.slug, lesson: lesson, done: on })
      })
        .then(function (r) {
          if (!r.ok) throw new Error("http " + r.status);
          var list = Array.isArray(COURSE.completed) ? COURSE.completed.filter(function (id) { return id !== lesson; }) : [];
          if (on) list.push(lesson);
          COURSE.completed = list;
          set(on);
        })
        .catch(function () {
          done.textContent = "Não foi possível guardar. Convém tentar outra vez.";
          window.setTimeout(function () { set(!on); }, 2500);
        })
        .then(function () { done.disabled = false; refreshAccess(); });
    });
  }
  refreshAccess();

  // ── Ferramentas dos Cursos 2 e 3 ────────────────────────────────────────
  var pt = function (n, max) {
    return n.toLocaleString("pt-PT", { maximumFractionDigits: max === undefined ? 2 : max });
  };
  var sha256Hex = function (text) {
    if (!(window.crypto && window.crypto.subtle)) return Promise.reject(new Error("sem crypto"));
    return window.crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)).then(function (buf) {
      return Array.prototype.map.call(new Uint8Array(buf), function (b) {
        return b.toString(16).padStart(2, "0");
      }).join("");
    });
  };

  // Calculadora de SHA-256 (Curso 2, lição 1.2).
  var hashIn = document.getElementById("hash-in");
  var hashOut = document.getElementById("hash-out");
  if (hashIn && hashOut) {
    var hashRun = function () {
      sha256Hex(hashIn.value).then(function (hex) {
        hashOut.textContent = "SHA-256 (" + hex.length + " caracteres):\n" + hex;
      }).catch(function () {
        hashOut.textContent = "O browser não suporta esta demonstração.";
      });
    };
    hashIn.addEventListener("input", hashRun);
    hashRun();
  }

  // Mineração de brinquedo (Curso 2, lição 1.3).
  var powRun = document.getElementById("pow-run");
  if (powRun) {
    var powData = document.getElementById("pow-data");
    var powDiff = document.getElementById("pow-diff");
    var powOut = document.getElementById("pow-out");
    powOut.textContent = "Carregar em «Minerar» para começar.";
    var powRunning = false;
    var powStop = false;
    powRun.addEventListener("click", function () {
      if (powRunning) { powStop = true; return; }
      var data = powData.value;
      var target = "0".repeat(parseInt(powDiff.value, 10) || 1);
      // Cada tentativa começa num nonce aleatório, como cada minerador na rede real,
      // para que o resultado varie e se veja o papel da sorte.
      var first = Math.floor(Math.random() * 1e9);
      var nonce = first;
      var started = performance.now();
      powRunning = true;
      powStop = false;
      powRun.textContent = "Parar";
      powDiff.disabled = true;
      powData.disabled = true;
      var finish = function () {
        powRunning = false;
        powRun.textContent = "Minerar";
        powDiff.disabled = false;
        powData.disabled = false;
      };
      var step = function () {
        if (powStop) {
          powOut.textContent = "Parado após " + pt(nonce - first, 0) + " tentativas, sem encontrar um bloco.";
          finish();
          return;
        }
        var batch = [];
        for (var i = 0; i < 300; i++) batch.push(sha256Hex(data + ":" + (nonce + i)));
        Promise.all(batch).then(function (hashes) {
          for (var j = 0; j < hashes.length; j++) {
            if (hashes[j].indexOf(target) === 0) {
              var tries = nonce + j + 1 - first;
              var secs = (performance.now() - started) / 1000;
              powOut.textContent = "Bloco encontrado!\nNonce: " + pt(nonce + j, 0) + "\nHash: " + hashes[j] +
                "\nTentativas: " + pt(tries, 0) + " em " + pt(secs, 1) + " s";
              finish();
              return;
            }
          }
          nonce += batch.length;
          powOut.textContent = "A minerar… " + pt(nonce - first, 0) + " tentativas";
          window.setTimeout(step, 0);
        }).catch(function () {
          powOut.textContent = "O browser não suporta esta demonstração.";
          finish();
        });
      };
      step();
    });
  }

  // Calculadora de taxa (Curso 2, lição 3.5).
  var feeRate = document.getElementById("fee-rate");
  if (feeRate) {
    var feeSize = document.getElementById("fee-size");
    var feePrice = document.getElementById("fee-price");
    var feeOut = document.getElementById("fee-out");
    var feeRun = function () {
      var rate = parseFloat(feeRate.value), size = parseFloat(feeSize.value), price = parseFloat(feePrice.value);
      if (!isFinite(rate) || !isFinite(size) || !isFinite(price) || rate <= 0 || size <= 0 || price <= 0) {
        feeOut.textContent = "Escrever valores positivos nos três campos.";
        return;
      }
      var sats = rate * size;
      var eur = sats / 1e8 * price;
      feeOut.textContent = "Taxa: " + pt(sats, 0) + " satoshis, cerca de " + pt(eur, 2) + "\u00a0€ (com o preço do exemplo).";
    };
    [feeRate, feeSize, feePrice].forEach(function (el) { el.addEventListener("input", feeRun); });
    feeRun();
  }

  // DCA contra compra única (Curso 3, lição 1.2). Preços inventados, em milhares de euros.
  var dcaAmount = document.getElementById("dca-amount");
  if (dcaAmount) {
    var dcaOut = document.getElementById("dca-out");
    var dcaFee = document.getElementById("dca-fee");
    var dcaScen = document.getElementById("dca-scenario");
    var dcaChart = document.getElementById("dca-chart");
    var dcaScenarios = {
      sobeDesce: [80, 60, 50, 55, 70, 85, 75, 65, 80, 95, 100, 90],
      sobe: [50, 55, 60, 58, 65, 72, 80, 85, 92, 98, 105, 110],
      caiRecupera: [100, 80, 60, 45, 40, 45, 60, 75, 90, 100, 105, 110],
      cai: [100, 95, 90, 92, 80, 75, 70, 60, 62, 55, 50, 45]
    };
    var dcaPt = function (n, d) {
      var t = pt(n, d).replace(/[\u00a0\u202f ]/g, ".");
      return t.replace(/^(\d{1,3})(\d{3})(?=,|$)/, "$1.$2");
    };
    var dcaSigned = function (n, d) { return (n < 0 ? "−" : "+") + dcaPt(Math.abs(n), d); };
    var dcaDraw = function (prices, avgDca, entry) {
      var W = 420, H = 200, L = 46, R = 14, T = 14, B = 30, n = prices.length;
      var all = prices.concat([avgDca, entry]);
      var lo = Math.max(0, Math.floor((Math.min.apply(null, all) - 5) / 20) * 20);
      var hi = Math.ceil((Math.max.apply(null, all) + 5) / 20) * 20;
      var x = function (i) { return L + i * (W - L - R) / (n - 1); };
      var y = function (v) { return T + (H - T - B) * (1 - (v - lo) / (hi - lo)); };
      var halo = "paint-order:stroke;stroke:#fff;stroke-width:3px;stroke-linejoin:round";
      var s = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Preço do bitcoin em cada mês do cenário escolhido, com o preço médio do DCA e o preço da compra única">';
      for (var t = lo; t <= hi; t += 20) {
        s += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y(t) + '" y2="' + y(t) + '" stroke="rgb(0 0 0 / .08)"/>';
        s += '<text x="' + (L - 6) + '" y="' + (y(t) + 4) + '" text-anchor="end" font-size="13" style="fill:var(--faint)">' + t + '</text>';
      }
      s += '<text x="' + (L - 6) + '" y="' + (H - 9) + '" text-anchor="end" font-size="13" style="fill:var(--faint)">Mês</text>';
      var pts = prices.map(function (v, i) { return x(i).toFixed(1) + "," + y(v).toFixed(1); }).join(" ");
      s += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y(entry) + '" y2="' + y(entry) + '" stroke="#525252" stroke-width="1.5" stroke-dasharray="5 4"/>';
      s += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y(avgDca) + '" y2="' + y(avgDca) + '" stroke="#f29500" stroke-width="1.5" stroke-dasharray="5 4"/>';
      s += '<polyline points="' + pts + '" fill="none" stroke="#0a0a0a" stroke-width="2" stroke-linejoin="round"/>';
      prices.forEach(function (v, i) {
        s += '<circle cx="' + x(i).toFixed(1) + '" cy="' + y(v).toFixed(1) + '" r="4" fill="#f29500" stroke="#fff" stroke-width="1.5"/>';
        s += '<text x="' + x(i).toFixed(1) + '" y="' + (H - 9) + '" text-anchor="middle" font-size="13" style="fill:var(--faint)">' + (i + 1) + '</text>';
      });
      var above = avgDca < entry;
      s += '<text x="' + (W - R) + '" y="' + (y(avgDca) + (above ? 14 : -5)) + '" text-anchor="end" font-size="13" font-weight="600" style="fill:#9a5b00;' + halo + '">média DCA: ' + dcaPt(avgDca, 0) + '</text>';
      s += '<text x="' + (L + 4) + '" y="' + (y(entry) + (above ? -5 : 14)) + '" font-size="13" font-weight="600" style="fill:#404040;' + halo + '">compra única: ' + dcaPt(entry, 0) + '</text>';
      s += "</svg>";
      s += '<div class="dca-legend"><span><i style="border-color:#0a0a0a"></i>preço em cada mês</span><span><i style="border-color:#f29500;border-top-style:dashed"></i>preço médio pago no DCA</span><span><i style="border-color:#525252;border-top-style:dashed"></i>preço da compra única</span></div>';
      s += '<p class="dca-note">Preços em milhares de euros por bitcoin. Cada ponto laranja é uma compra do DCA.</p>';
      dcaChart.innerHTML = s;
    };
    var dcaRun = function () {
      var a = parseFloat(dcaAmount.value);
      var fee = parseFloat(dcaFee.value);
      if (!isFinite(fee) || fee < 0) fee = 0;
      dcaChart.innerHTML = "";
      if (!isFinite(a) || a <= 0) { dcaOut.textContent = "Escrever um valor positivo para a compra mensal."; return; }
      if (fee >= a) { dcaOut.textContent = "A taxa tem de ser menor do que o valor de cada compra."; return; }
      var base = dcaScenarios[dcaScen.value];
      var p = base.map(function (v) { return v * 1000; });
      var n = p.length, total = a * n, last = p[n - 1];
      var btcDca = 0;
      p.forEach(function (v) { btcDca += (a - fee) / v; });
      var btcLump = (total - fee) / p[0];
      var vDca = btcDca * last, vLump = btcLump * last;
      var avgDca = total / btcDca, avgLump = total / btcLump;
      var mean = p.reduce(function (s, v) { return s + v; }, 0) / n;
      var diff = vDca - vLump, tie = Math.abs(diff) < 0.5;
      dcaDraw(base, avgDca / 1000, avgLump / 1000);
      var box = function (title, sub, btc, avg, value, win) {
        var res = value - total, cls = res < 0 ? "neg" : "pos";
        return '<div class="dca-res' + (win ? " win" : "") + '"><h4>' + title + (win ? ' <span class="tag-win">melhor</span>' : "") + '</h4><p class="sub">' + sub + '</p><dl>' +
          '<div><dt>Preço médio por bitcoin</dt><dd>' + dcaPt(avg, 0) + ' €</dd></div>' +
          '<div><dt>Bitcoin comprado</dt><dd>' + dcaPt(btc, 5) + ' BTC</dd></div>' +
          '<div><dt>Valor no mês ' + n + '</dt><dd>' + dcaPt(value, 0) + ' €</dd></div>' +
          '<div><dt>Resultado</dt><dd class="' + cls + '">' + dcaSigned(res, 0) + ' € (' + dcaSigned(res / total * 100, 1) + ' %)</dd></div></dl></div>';
      };
      var verdict;
      if (tie) {
        verdict = "Neste cenário, os dois terminam com o mesmo valor.";
      } else if (diff > 0) {
        verdict = "Neste cenário, o DCA termina <strong>" + dcaPt(diff, 0) + " € à frente</strong>. " + (p[0] > mean
          ? "O preço do mês 1 estava acima da média do ano, e a compra única pagou por isso mais por cada bitcoin."
          : "Apesar de o preço do mês 1 estar abaixo da média do ano, o DCA foi comprando ao longo da descida e da subida e pagou menos em média.");
      } else {
        verdict = "Neste cenário, a compra única termina <strong>" + dcaPt(-diff, 0) + " € à frente</strong>. " + (p[0] < mean
          ? "O preço do mês 1 estava abaixo da média do ano, e a compra única aproveitou isso."
          : "Apesar de o preço do mês 1 estar acima da média do ano, o preço acabou por subir mais ainda.");
      }
      if (fee > 0) verdict += " As taxas custaram " + dcaPt(fee * n, 2) + " € ao DCA, que faz " + n + " compras, e " + dcaPt(fee, 2) + " € à compra única, que faz uma.";
      dcaOut.innerHTML = '<div class="dca-grid">' +
        box("DCA", n + " compras de " + dcaPt(a, 2) + " €", btcDca, avgDca, vDca, !tie && diff > 0) +
        box("Compra única", "1 compra de " + dcaPt(total, 2) + " € no mês 1", btcLump, avgLump, vLump, !tie && diff < 0) +
        '</div><p class="dca-verdict">' + verdict + "</p>";
    };
    dcaAmount.addEventListener("input", dcaRun);
    dcaFee.addEventListener("input", dcaRun);
    dcaScen.addEventListener("change", dcaRun);
    dcaRun();
  }

  // Tempo de detenção (Curso 3, lição 2.2).
  var holdFrom = document.getElementById("hold-from");
  if (holdFrom) {
    var holdTo = document.getElementById("hold-to");
    var holdOut = document.getElementById("hold-out");
    var holdRun = function () {
      if (!holdFrom.value || !holdTo.value) { holdOut.textContent = "Escolher as duas datas."; return; }
      var days = Math.round((new Date(holdTo.value) - new Date(holdFrom.value)) / 86400000);
      if (days < 0) { holdOut.textContent = "A data de venda é anterior à de compra."; return; }
      holdOut.textContent = "Detido durante " + days + " dias. " + (days >= 365
        ? "Pelo regime geral descrito nesta lição, a mais-valia está isenta de IRS (mas declara-se)."
        : "Pelo regime geral descrito nesta lição, a mais-valia seria tributada a 28%. Faltam " + (365 - days) + " dias para chegar aos 365.");
    };
    [holdFrom, holdTo].forEach(function (el) { el.addEventListener("input", holdRun); });
  }
  // Preço de um ativo conforme o juro (lição 3.1): o cursor muda o juro e o preço.
  var assetRange = document.getElementById("f31-range");
  if (assetRange) {
    var assetRates = [5, 4, 2.5, 2, 1.25, 1, 0.8, 0.5];
    var assetFmt = function (n) { return String(n).replace(".", ","); };
    var assetPt = function (n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, "."); };
    var assetBar = document.getElementById("f31-bar");
    var assetRun = function () {
      var r = assetRates[parseInt(assetRange.value, 10)];
      var price = 50000 / (r / 100);
      var w = Math.max(price / 10000000 * 404, 10);
      var txt = assetPt(price) + " €";
      assetBar.setAttribute("width", w.toFixed(1));
      var pr = document.getElementById("f31-price");
      pr.textContent = txt;
      if (w > 240) { pr.setAttribute("x", (8 + w - 12).toFixed(1)); pr.setAttribute("text-anchor", "end"); }
      else { pr.setAttribute("x", (8 + w + 12).toFixed(1)); pr.setAttribute("text-anchor", "start"); }
      document.getElementById("f31-rate").textContent = assetFmt(r) + "%";
      document.getElementById("f31-calc").textContent = "50.000 € ÷ " + assetFmt(r) + "% = " + txt;
      assetRange.setAttribute("aria-valuetext", "juro de " + assetFmt(r) + "%, preço de " + txt);
    };
    assetRange.closest(".fig-slider").hidden = false;
    assetRange.addEventListener("input", assetRun);
    assetRun();
  }
  // Poder de compra de 10.000 € ao longo de 20 anos (lição 3.5): o cursor muda a perda de valor por ano.
  var pcRange = document.getElementById("f35-range");
  if (pcRange) {
    var pcFmt = function (n) { return String(n).replace(".", ","); };
    var pcPt = function (n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, "."); };
    var pcRun = function () {
      var r = parseInt(pcRange.value, 10) * 0.5;
      var X0 = 70, X1 = 404, Y0 = 24, Y1 = 196, line = "", ex = 0, ey = 0, end = 0;
      for (var t = 0; t <= 20; t++) {
        var v = 10000 / Math.pow(1 + r / 100, t);
        var x = X0 + (X1 - X0) * t / 20, y = Y1 - (Y1 - Y0) * v / 10000;
        line += (t === 0 ? "M" : "L") + x.toFixed(1) + " " + y.toFixed(1) + " ";
        ex = x; ey = y; end = v;
      }
      document.getElementById("f35-line").setAttribute("d", line.trim());
      document.getElementById("f35-area").setAttribute("d", line + "L" + X1 + " " + Y1 + " L" + X0 + " " + Y1 + " Z");
      var dot = document.getElementById("f35-dot");
      dot.setAttribute("cx", ex); dot.setAttribute("cy", ey.toFixed(1));
      var lab = document.getElementById("f35-end");
      lab.textContent = pcPt(end) + " €";
      lab.setAttribute("x", ex - 8);
      lab.setAttribute("y", (ey + 30).toFixed(1));
      document.getElementById("f35-rate").textContent = r === 0 ? "Dinheiro estável" : "Perde " + pcFmt(r) + "% ao ano";
      document.getElementById("f35-sum").textContent = r === 0 ? "o mesmo que hoje" : "o que hoje compram cerca de " + pcPt(end) + " €";
      document.getElementById("f35-out").textContent = pcFmt(r) + "%";
      pcRange.setAttribute("aria-valuetext", "perda de " + pcFmt(r) + "% por ano, 10.000 € valem cerca de " + pcPt(end) + " € daqui a 20 anos");
    };
    pcRange.closest(".fig-slider").hidden = false;
    pcRange.addEventListener("input", pcRun);
    pcRun();
  }
  // Rede de participantes (lição 5.4): o cursor muda o número de participantes e de ligações possíveis.
  var netRange = document.getElementById("f54-range");
  if (netRange) {
    var NS = "http://www.w3.org/2000/svg";
    var netG = document.getElementById("f54-net");
    var netRun = function () {
      var n = parseInt(netRange.value, 10), cx = 210, cy = 122, R = 96, pts = [], i, j, e;
      while (netG.firstChild) netG.removeChild(netG.firstChild);
      for (i = 0; i < n; i++) pts.push([cx + R * Math.sin(2 * Math.PI * i / n), cy - R * Math.cos(2 * Math.PI * i / n)]);
      for (i = 0; i < n; i++) for (j = i + 1; j < n; j++) {
        e = document.createElementNS(NS, "line");
        e.setAttribute("x1", pts[i][0].toFixed(1)); e.setAttribute("y1", pts[i][1].toFixed(1));
        e.setAttribute("x2", pts[j][0].toFixed(1)); e.setAttribute("y2", pts[j][1].toFixed(1));
        e.setAttribute("stroke", "#a3a3a3"); e.setAttribute("stroke-width", n < 13 ? "1.6" : "1.1");
        netG.appendChild(e);
      }
      for (i = 0; i < n; i++) {
        e = document.createElementNS(NS, "circle");
        e.setAttribute("cx", pts[i][0].toFixed(1)); e.setAttribute("cy", pts[i][1].toFixed(1));
        e.setAttribute("r", n < 10 ? "9" : (n < 15 ? "8" : "7"));
        e.setAttribute("fill", "#f29500"); e.setAttribute("stroke", "#0a0a0a"); e.setAttribute("stroke-width", "2.2");
        netG.appendChild(e);
      }
      document.getElementById("f54-n").textContent = n;
      document.getElementById("f54-l").textContent = n * (n - 1) / 2;
      document.getElementById("f54-out").textContent = n;
      netRange.setAttribute("aria-valuetext", n + " participantes, " + (n * (n - 1) / 2) + " ligações possíveis");
    };
    netRange.closest(".fig-slider").hidden = false;
    netRange.addEventListener("input", netRun);
    netRun();
  }
  // Tamanho da posição (lição 5.8): o cursor muda a parte das poupanças em bitcoin e o efeito de uma queda de 80%.
  var posRange = document.getElementById("f57b-range");
  if (posRange) {
    var posFmt = function (n) { return String(Math.round(n * 10) / 10).replace(".", ","); };
    var posRun = function () {
      var p = parseInt(posRange.value, 10), W = 404, full = p / 100 * W, rest = full * 0.2;
      document.getElementById("f57b-a").setAttribute("width", full.toFixed(1));
      document.getElementById("f57b-b").setAttribute("width", rest.toFixed(1));
      var lost = document.getElementById("f57b-l");
      lost.setAttribute("x", (8 + rest).toFixed(1));
      lost.setAttribute("width", (full - rest).toFixed(1));
      document.getElementById("f57b-r1").textContent = "Perde " + posFmt(p * 0.8) + "% das poupanças";
      document.getElementById("f57b-r2").textContent = "o resto continua igual";
      document.getElementById("f57b-out").textContent = p + "%";
      posRange.setAttribute("aria-valuetext", p + "% das poupanças em bitcoin, perde " + posFmt(p * 0.8) + "% das poupanças com uma queda de 80%");
    };
    posRange.closest(".fig-slider").hidden = false;
    posRange.addEventListener("input", posRun);
    posRun();
  }
  // Cadeia de blocos ao vivo (Curso 2, lição 1.1): o hash de cada bloco calcula-se com o SHA-256 a partir do texto.
  var chainLive = document.getElementById("f11-live");
  if (chainLive) {
    var sha256 = function (msg) {
      var K = [], i, j;
      var isPrime = function (n) { for (var d = 2; d * d <= n; d++) if (n % d === 0) return false; return true; };
      var frac = function (x) { return ((x - Math.floor(x)) * 4294967296) | 0; };
      for (var n = 2, c = 0; c < 64; n++) if (isPrime(n)) { K[c++] = frac(Math.cbrt(n)); }
      var H = []; for (n = 2, c = 0; c < 8; n++) if (isPrime(n)) { H[c++] = frac(Math.sqrt(n)); }
      var bytes = Array.prototype.slice.call(new TextEncoder().encode(msg));
      var bitLen = bytes.length * 8;
      bytes.push(0x80);
      while (bytes.length % 64 !== 56) bytes.push(0);
      for (i = 7; i >= 0; i--) bytes.push(i >= 4 ? 0 : (bitLen >>> (i * 8)) & 255);
      var rotr = function (x, k) { return (x >>> k) | (x << (32 - k)); };
      for (var off = 0; off < bytes.length; off += 64) {
        var w = [];
        for (i = 0; i < 16; i++) w[i] = (bytes[off + 4 * i] << 24) | (bytes[off + 4 * i + 1] << 16) | (bytes[off + 4 * i + 2] << 8) | bytes[off + 4 * i + 3];
        for (i = 16; i < 64; i++) {
          var s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
          var s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
          w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
        }
        var a = H[0], b = H[1], cc = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
        for (i = 0; i < 64; i++) {
          var S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
          var ch = (e & f) ^ (~e & g);
          var t1 = (h + S1 + ch + K[i] + w[i]) | 0;
          var S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
          var maj = (a & b) ^ (a & cc) ^ (b & cc);
          var t2 = (S0 + maj) | 0;
          h = g; g = f; f = e; e = (d + t1) | 0; d = cc; cc = b; b = a; a = (t1 + t2) | 0;
        }
        H[0] = (H[0] + a) | 0; H[1] = (H[1] + b) | 0; H[2] = (H[2] + cc) | 0; H[3] = (H[3] + d) | 0;
        H[4] = (H[4] + e) | 0; H[5] = (H[5] + f) | 0; H[6] = (H[6] + g) | 0; H[7] = (H[7] + h) | 0;
      }
      var hex = ""; for (i = 0; i < 8; i++) hex += ("00000000" + (H[i] >>> 0).toString(16)).slice(-8);
      return hex;
    };
    window.ipbSha256 = sha256;
    var chainTx = ["Tomás paga 2 a Teresa", "Teresa paga 1 a Matilde", "Matilde paga 1 a Carlos", "Carlos paga 2 a Tomás"];
    var chainShort = function (txt, prev) { return sha256(prev + "|" + txt).slice(0, 8); };
    var chainPrev = ["00000000"], chainHash = [];
    var chainEls = [];
    var chainFig = chainLive.closest("figure");
    var chainBtn = document.getElementById("f11-redo");
    var chainRun = function () {
      var i, bad = false, firstBad = -1;
      for (i = 0; i < 4; i++) {
        chainHash[i] = chainShort(chainTx[i], chainPrev[i]);
        var ok = i === 0 || chainPrev[i] === chainHash[i - 1];
        if (!ok && firstBad < 0) firstBad = i;
        var valid = firstBad < 0;
        chainEls[i].block.className = "chain-block" + (valid ? "" : " bad");
        chainEls[i].prev.textContent = chainPrev[i];
        chainEls[i].hash.textContent = chainHash[i];
        chainEls[i].status.textContent = valid ? "encaixa no bloco anterior" : (i === firstBad ? "já não encaixa" : "rejeitado, vem depois");
      }
      chainBtn.hidden = firstBad < 0;
      chainBtn.dataset.from = firstBad;
    };
    for (var bi = 0; bi < 4; bi++) {
      (function (i) {
        var block = document.createElement("div");
        block.className = "chain-block";
        block.innerHTML = '<div class="chain-head"><strong>Bloco ' + (i + 1) + '</strong><span class="chain-status"></span></div>' +
          '<label>Transações<input type="text" maxlength="40" value="' + chainTx[i] + '"></label>' +
          '<div class="chain-row"><span>Hash anterior</span><code class="prev"></code></div>' +
          '<div class="chain-row"><span>O seu hash</span><code class="hash"></code></div>';
        chainLive.appendChild(block);
        chainEls[i] = { block: block, prev: block.querySelector(".prev"), hash: block.querySelector(".hash"), status: block.querySelector(".chain-status") };
        block.querySelector("input").addEventListener("input", function (ev) { chainTx[i] = ev.target.value; chainRun(); });
      })(bi);
    }
    for (var k = 1; k < 4; k++) chainPrev[k] = chainShort(chainTx[k - 1], chainPrev[k - 1]);
    chainBtn.addEventListener("click", function () {
      var from = parseInt(chainBtn.dataset.from, 10);
      for (var m = from; m < 4; m++) chainPrev[m] = chainShort(chainTx[m - 1], chainPrev[m - 1]);
      chainRun();
    });
    chainFig.querySelectorAll(".f11-static").forEach(function (el) { el.setAttribute("hidden", ""); });
    chainLive.hidden = false;
    chainFig.querySelector("figcaption").textContent = "Quatro blocos ligados pelo hash do bloco anterior. Os hashes calculam-se a sério, com o SHA-256, e mostram-se só os primeiros oito caracteres. Alterar o texto de uma transação mostra o que acontece à cadeia.";
    chainRun();
  }
  // Efeito de avalanche (Curso 2, lição 1.2): dois textos quase iguais, os dois hashes lado a lado.
  var avLive = document.getElementById("f12-live");
  if (avLive) {
    var avGrids = [], avInputs = [], avSum = document.getElementById("f12-sum");
    var avBuild = function (idx, value, label) {
      var wrap = document.createElement("div");
      wrap.className = "av-block";
      var lab = document.createElement("label");
      lab.textContent = label;
      var inp = document.createElement("input");
      inp.type = "text"; inp.maxLength = 60; inp.value = value; inp.autocomplete = "off";
      lab.appendChild(inp);
      var grid = document.createElement("div");
      grid.className = "av-grid";
      for (var c = 0; c < 64; c++) grid.appendChild(document.createElement("span"));
      wrap.appendChild(lab); wrap.appendChild(grid);
      avLive.appendChild(wrap);
      avGrids[idx] = grid; avInputs[idx] = inp;
    };
    avBuild(0, "Bitcoin", "Texto A");
    avBuild(1, "bitcoin", "Texto B");
    var avPop = function (n) { var k = 0; while (n) { k += n & 1; n >>= 1; } return k; };
    var avRun = function () {
      Promise.all([sha256Hex(avInputs[0].value), sha256Hex(avInputs[1].value)]).then(function (h) {
        var diff = 0, bits = 0, i;
        for (i = 0; i < 64; i++) {
          var d = h[0][i] !== h[1][i];
          if (d) diff++;
          bits += avPop(parseInt(h[0][i], 16) ^ parseInt(h[1][i], 16));
          avGrids[0].children[i].textContent = h[0][i]; avGrids[1].children[i].textContent = h[1][i];
          avGrids[0].children[i].className = d ? "d" : ""; avGrids[1].children[i].className = d ? "d" : "";
        }
        avSum.textContent = avInputs[0].value === avInputs[1].value
          ? "Os dois textos são iguais, por isso os hashes são iguais."
          : "Os hashes diferem em " + diff + " dos 64 caracteres e em " + bits + " dos 256 bits.";
      }).catch(function () { avSum.textContent = "O browser não suporta esta demonstração."; });
    };
    avInputs[0].addEventListener("input", avRun);
    avInputs[1].addEventListener("input", avRun);
    avLive.closest("figure").querySelectorAll(".f12-static").forEach(function (el) { el.setAttribute("hidden", ""); });
    avLive.hidden = false;
    avLive.closest("figure").querySelector("figcaption").textContent = "Os hashes de dois textos quase iguais. Os caracteres a laranja são os que mudaram, e os dois textos podem ser alterados.";
    avRun();
  }
  // Raiz de Merkle (Curso 2, lição 1.2): quatro transações, dois níveis de hashes e a raiz.
  var mkIn = document.getElementById("f12b-in");
  if (mkIn) {
    var mkBase = null, mkBox = function (id, changed) {
      document.getElementById(id + "-b").setAttribute("fill", changed ? "#f29500" : "#f5f5f5");
    };
    var mkInputs = mkIn.querySelectorAll("input");
    var mkRun = function () {
      var tx = Array.prototype.map.call(mkInputs, function (i) { return i.value; });
      Promise.all(tx.map(sha256Hex)).then(function (L) {
        return Promise.all([sha256Hex(L[0] + L[1]), sha256Hex(L[2] + L[3])]).then(function (M) {
          return sha256Hex(M[0] + M[1]).then(function (R) { return { L: L, M: M, R: R }; });
        });
      }).then(function (t) {
        if (!mkBase) mkBase = t;
        t.L.forEach(function (x, i) { document.getElementById("f12b-l" + i).textContent = x.slice(0, 6); mkBox("f12b-l" + i, x !== mkBase.L[i]); });
        t.M.forEach(function (x, i) { document.getElementById("f12b-m" + i).textContent = x.slice(0, 6); mkBox("f12b-m" + i, x !== mkBase.M[i]); });
        document.getElementById("f12b-r").textContent = t.R.slice(0, 6); mkBox("f12b-r", t.R !== mkBase.R);
      });
    };
    mkInputs.forEach(function (i) { i.addEventListener("input", mkRun); });
    mkIn.hidden = false;
    mkIn.closest("figure").querySelector("figcaption").textContent = "Os hashes das transações combinam-se aos pares até restar um só, a raiz. Alterar uma transação muda os hashes no caminho até à raiz, e esses ficam a laranja. Versão simplificada, com os seis primeiros caracteres de cada hash.";
    mkRun();
  }
  // Ajuste da dificuldade (Curso 2, lição 1.3): o cursor muda o poder de mineração e quantos blocos aparecem numa hora.
  var dfRange = document.getElementById("f13b-range");
  if (dfRange) {
    var dfVals = [1 / 2, 2 / 3, 5 / 6, 1, 4 / 3, 5 / 3, 2];
    var dfFmt = function (n) { return String(n).replace(".", ","); };
    var dfNS = "http://www.w3.org/2000/svg";
    var dfCells = function (gid, n) {
      var g = document.getElementById(gid);
      while (g.firstChild) g.removeChild(g.firstChild);
      var total = Math.max(n, 6);
      for (var i = 0; i < total; i++) {
        var r = document.createElementNS(dfNS, "rect");
        r.setAttribute("x", 8 + (i % 6) * 30); r.setAttribute("y", 82 + Math.floor(i / 6) * 30);
        r.setAttribute("width", "24"); r.setAttribute("height", "24"); r.setAttribute("rx", "5");
        if (i >= n) { r.setAttribute("fill", "#fff"); r.setAttribute("stroke", "#a3a3a3"); r.setAttribute("stroke-dasharray", "4 3"); r.setAttribute("stroke-width", "2"); }
        else if (i >= 6) { r.setAttribute("fill", "#fdeeee"); r.setAttribute("stroke", "#991b1b"); r.setAttribute("stroke-width", "2.2"); }
        else { r.setAttribute("fill", "#f29500"); r.setAttribute("stroke", "#0a0a0a"); r.setAttribute("stroke-width", "2.2"); }
        g.appendChild(r);
      }
    };
    var dfRun = function () {
      var x = dfVals[parseInt(dfRange.value, 10)], n = Math.round(6 * x), pct = Math.round(x * 100);
      dfCells("f13b-g1", n);
      document.getElementById("f13b-c1").textContent = n;
      document.getElementById("f13b-l1").setAttribute("x", n >= 10 ? 66 : 40);
      var rows = Math.ceil(Math.max(n, 6) / 6), noteY = 82 + rows * 30 + 10;
      document.getElementById("f13b-note").setAttribute("transform", "translate(0 " + noteY + ")");
      document.getElementById("f13b-svg").setAttribute("viewBox", "0 0 420 " + (noteY + 138));
      var dir = pct > 100 ? "up" : (pct < 100 ? "down" : "same");
      var col = dir === "up" ? "#991b1b" : (dir === "down" ? "#166534" : "#525252");
      var ic = document.getElementById("f13b-ic"), head = document.getElementById("f13b-n0");
      ic.setAttribute("d", dir === "up" ? "M20 4 L36 24 H27 V42 H13 V24 H4 Z" : (dir === "down" ? "M20 42 L36 22 H27 V4 H13 V22 H4 Z" : "M4 14 H36 V22 H4 Z M4 28 H36 V36 H4 Z"));
      ic.setAttribute("fill", col); head.setAttribute("fill", col);
      head.textContent = dir === "up" ? "A dificuldade sobe" : (dir === "down" ? "A dificuldade desce" : "A dificuldade fica igual");
      document.getElementById("f13b-n3").textContent = dir === "same" ? "porque o poder de mineração não mudou" : "passa a " + pct + "% do que era";
      document.getElementById("f13b-n1").textContent = "2.016 blocos demoram " + dfFmt(Math.round(14 / x * 10) / 10) + " dias";
      document.getElementById("f13b-out").textContent = pct === 100 ? "100%, o normal" : pct + "%";
      dfRange.setAttribute("aria-valuetext", "poder de mineração a " + pct + "% do normal, " + n + " blocos numa hora antes do ajuste");
    };
    dfRange.closest(".fig-slider").hidden = false;
    dfRange.addEventListener("input", dfRun);
    dfRun();
  }
  // Confirmações e finalidade (Curso 2, lição 1.4): os cursores mudam os blocos por cima da transação e o poder do atacante.
  var cfRange = document.getElementById("f14b-range");
  var cfQRange = document.getElementById("f14b-qrange");
  if (cfRange && cfQRange) {
    var cfQ = [0.1, 0.2, 0.3, 0.4, 0.45, 0.51];
    var cfPt = function (n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, "."); };
    var cfProb = function (q, z) {
      var p = 1 - q;
      if (q >= p) return 1;
      var lambda = z * q / p, sum = 1, k, j, poisson;
      for (k = 0; k <= z; k++) {
        poisson = Math.exp(-lambda);
        for (j = 1; j <= k; j++) poisson *= lambda / j;
        sum -= poisson * (1 - Math.pow(q / p, z - k));
      }
      return Math.max(0, Math.min(1, sum));
    };
    var cfNS = "http://www.w3.org/2000/svg";
    var cfG = document.getElementById("f14b-g");
    var cfRun = function () {
      var n = parseInt(cfRange.value, 10), q = cfQ[parseInt(cfQRange.value, 10)], pq = Math.round(q * 100), i;
      while (cfG.firstChild) cfG.removeChild(cfG.firstChild);
      for (i = 0; i <= n; i++) {
        var r = document.createElementNS(cfNS, "rect");
        r.setAttribute("x", 26 + i * 54); r.setAttribute("y", 46); r.setAttribute("width", "44"); r.setAttribute("height", "40"); r.setAttribute("rx", "8");
        r.setAttribute("fill", i === 0 ? "#f29500" : "#f5f5f5"); r.setAttribute("stroke", "#0a0a0a"); r.setAttribute("stroke-width", "2.5");
        cfG.appendChild(r);
        var t = document.createElementNS(cfNS, "text");
        t.setAttribute("x", 26 + i * 54 + 22); t.setAttribute("y", 72); t.setAttribute("text-anchor", "middle");
        t.setAttribute("font-size", "16"); t.setAttribute("font-weight", "700"); t.setAttribute("fill", "#0a0a0a");
        t.textContent = i === 0 ? "T" : "+" + i;
        cfG.appendChild(t);
      }
      var p = cfProb(q, n), big;
      if (n === 0 || q > 0.5) big = "100%";
      else if (p >= 0.2) big = Math.round(p * 100) + "%";
      else big = "cerca de 1 em " + cfPt(1 / p);
      document.getElementById("f14b-big").textContent = big;
      document.getElementById("f14b-s1").textContent = "é a hipótese de um atacante, com " + pq + "% do poder";
      // A mensagem segue a probabilidade, e não o número de blocos.
      var msg = n === 0 ? "Ainda pode ser desfeita, se o bloco ficar órfão"
        : q > 0.5 ? "Com a maioria do poder, desfaz sempre"
        : p >= 0.5 ? "É mais provável que seja desfeita"
        : p >= 0.2 ? "A hipótese de a desfazer é elevada"
        : p >= 0.05 ? "A hipótese de a desfazer é considerável"
        : p >= 0.01 ? "Hipótese pequena, mas ainda a ter em conta"
        : p >= 0.001 ? "A hipótese de a desfazer é muito pequena"
        : "Costuma dar-se como definitiva";
      document.getElementById("f14b-msg").textContent = msg;
      document.getElementById("f14b-out").textContent = n;
      document.getElementById("f14b-qout").textContent = pq + "%";
      cfRange.setAttribute("aria-valuetext", n + " blocos por cima da transação");
      cfQRange.setAttribute("aria-valuetext", "atacante com " + pq + "% do poder. " + big + ". " + msg);
    };
    cfRange.closest(".fig-slider").hidden = false;
    cfQRange.closest(".fig-slider").hidden = false;
    cfRange.addEventListener("input", cfRun);
    cfQRange.addEventListener("input", cfRun);
    cfRun();
  }
  // Energia por transação (Curso 2, lição 2.1): a energia de um bloco reparte-se pelas transações que ele leva.
  var enRange = document.getElementById("f21-range");
  if (enRange) {
    var enVals = [1000, 2000, 3000, 4000, 5000];
    var enNS = "http://www.w3.org/2000/svg";
    var enG = document.getElementById("f21-g");
    var enPt = function (n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, "."); };
    var enRun = function () {
      var n = enVals[parseInt(enRange.value, 10)], i, units = n / 100, w = 404 / units;
      while (enG.firstChild) enG.removeChild(enG.firstChild);
      for (i = 0; i < units; i++) {
        var r = document.createElementNS(enNS, "rect");
        r.setAttribute("x", (8 + i * w).toFixed(1)); r.setAttribute("y", "32"); r.setAttribute("width", w.toFixed(1)); r.setAttribute("height", "30");
        r.setAttribute("fill", "#f29500"); r.setAttribute("stroke", "#0a0a0a"); r.setAttribute("stroke-width", "1.8");
        enG.appendChild(r);
      }
      var share = Math.round(1000 / n * 100);
      document.getElementById("f21-bar").setAttribute("width", (404 * 1000 / n).toFixed(1));
      document.getElementById("f21-pct").textContent = n === 1000 ? "100%, a referência" : share + "% da referência";
      document.getElementById("f21-out").textContent = enPt(n);
      document.getElementById("f21-msg").textContent = n === 1000 ? "Com 1.000 transações, a referência" : "Cada transação gasta só " + share + "% da referência";
      enRange.setAttribute("aria-valuetext", enPt(n) + " transações por bloco, energia por transação a " + share + "% da referência");
    };
    enRange.closest(".fig-slider").hidden = false;
    enRange.addEventListener("input", enRun);
    enRun();
  }

  // Quando o gasto se justifica (Curso 2, lição 2.4): o cenário escolhido acende o ramo e o resultado.
  var q24 = document.getElementById("f24-q");
  if (q24) {
    var st24 = "1";
    var msg24 = {
      "1": "Com o bitcoin usado como dinheiro, a energia protege o valor de uma moeda de oferta fixa. O gasto vale a pena.",
      "0": "Se as pessoas continuarem a preferir o dólar e o euro, a energia protege o que ninguém usa. O gasto não se justifica."
    };
    var run24 = function () {
      var m = st24 === "1";
      var on = { yes: m, ok: m, no: !m, bad: !m };
      Object.keys(on).forEach(function (id) { document.getElementById("f24-" + id).setAttribute("opacity", on[id] ? "1" : "0.22"); });
      ["ok", "bad"].forEach(function (k) {
        document.getElementById("f24-" + k).querySelector("rect").setAttribute("stroke-width", on[k] ? "3.5" : "2");
      });
      q24.querySelectorAll("button").forEach(function (b) { b.setAttribute("aria-pressed", b.getAttribute("data-v") === st24 ? "true" : "false"); });
      var mm = document.getElementById("f24-msg");
      mm.textContent = msg24[st24]; mm.hidden = false;
    };
    q24.querySelectorAll("button").forEach(function (b) {
      b.addEventListener("click", function () { st24 = b.getAttribute("data-v"); run24(); });
    });
    document.getElementById("f24-ok").addEventListener("click", function () { st24 = "1"; run24(); });
    document.getElementById("f24-bad").addEventListener("click", function () { st24 = "0"; run24(); });
    q24.hidden = false;
    run24();
  }
  // Critérios da propriedade digital (Curso 2, lição 4.1): cada critério liga-se ou desliga-se e o resultado muda.
  var crBox = document.getElementById("f41-crit");
  if (crBox) {
    var crRows = crBox.querySelectorAll(".crit-row"), crRes = document.getElementById("f41-res");
    var crRun = function () {
      var off = [], i;
      for (i = 0; i < crRows.length; i++) if (crRows[i].getAttribute("aria-checked") === "false") off.push(i);
      var strong = crRes.querySelector("strong"), p = crRes.querySelector("p");
      crRes.classList.toggle("bad", off.length > 0);
      if (!off.length) {
        strong.textContent = "Propriedade digital";
        p.textContent = "Foi o que o bitcoin conseguiu. Como ninguém o controla, ninguém ganha mais do que os outros por o promover, e por isso não há conflito de interesses.";
        return;
      }
      strong.textContent = "Não é propriedade digital";
      var why = ["Ninguém consegue verificar o que o código faz, por isso é preciso confiar em quem o escreveu.", "Alguém decide quem o pode usar, e o acesso depende dessa autorização.", "Alguém pode bloquear os pagamentos, por isso nada garante que uma transação chegue ao destino.", "Quem o controla pode mudar as regras e criar mais unidades, e ganha se o preço subir. Por isso tem um conflito de interesses."];
      var t = "";
      off.forEach(function (k) { t += (t ? " " : "") + why[k]; });
      p.textContent = t;
    };
    crRows.forEach(function (b) {
      b.addEventListener("click", function () {
        b.setAttribute("aria-checked", b.getAttribute("aria-checked") === "true" ? "false" : "true");
        crRun();
      });
    });
  }
})();
