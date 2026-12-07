/* ============================================================
   衣衫有你 · 主页面逻辑
   ============================================================ */
(function () {
  "use strict";

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  var esc = function (s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  };

  var CATEGORIES = ["全部", "上衣", "下装", "鞋", "帽子", "外套", "配饰", "袜子", "连衣裙", "其他"];
  var HOLD_MS = 620;
  var params = new URLSearchParams(location.search);
  var requestedCoreId = params.get("core");

  var state = {
    clothes: [],
    filter: "全部",
    loading: true,
    failed: null,
    currentOutfit: null,
    lastCoreId: null,
    applying: false,
    tryonToken: 0,
    holdTimer: null,
    holdCard: null,
    holdStart: null,
    holdFired: false,
    holdMoved: false,
    suppressClick: false,
    storyBusy: false,
    storyOutfitId: null,
    storyTryon: false,
    tryonReady: null,
    detailToken: 0,
    detailClothId: null,
    ai: { open: false, token: 0, contextKey: "", baseIds: [], schemes: [] },
  };

  /* ------------------------------------------------------------
     通用 UI：toast / modal
     ------------------------------------------------------------ */
  function toast(type, title, message, actions) {
    var wrap = $("#toasts");
    if (!wrap) return;
    while (wrap.children.length >= 4) wrap.removeChild(wrap.firstChild);

    var icons = { success: "✓", error: "!", info: "✦", loading: "·" };
    var el = document.createElement("div");
    el.className = "toast is-" + (type || "info");
    el.innerHTML =
      '<span class="toast-icon">' + (icons[type] || "✦") + "</span>" +
      '<div class="toast-body"><strong>' + esc(title) + "</strong>" +
      (message ? "<p>" + esc(message) + "</p>" : "") +
      (actions && actions.length ? '<div class="toast-actions"></div>' : "") +
      "</div>" +
      '<button class="toast-close" type="button" aria-label="关闭">×</button>';

    if (actions && actions.length) {
      var box = $(".toast-actions", el);
      actions.forEach(function (action) {
        var b = document.createElement("button");
        b.type = "button";
        b.textContent = action.label;
        b.addEventListener("click", function () {
          close();
          if (typeof action.onClick === "function") action.onClick();
        });
        box.appendChild(b);
      });
    }

    var timer = setTimeout(close, type === "error" ? 7200 : 4600);
    function close() {
      clearTimeout(timer);
      if (!el.parentNode) return;
      el.classList.add("is-leaving");
      setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 320);
    }
    $(".toast-close", el).addEventListener("click", close);
    wrap.appendChild(el);
  }

  var lastFocus = null;
  function openModal(id) {
    var modal = document.getElementById(id);
    if (!modal) return;
    lastFocus = document.activeElement;
    modal.classList.add("is-open");
    modal.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
    var closeBtn = $(".modal-close", modal);
    if (closeBtn) setTimeout(function () { closeBtn.focus(); }, 60);
  }
  function closeModal(id) {
    var modal = document.getElementById(id);
    if (!modal) return;
    modal.classList.remove("is-open");
    modal.setAttribute("aria-hidden", "true");
    if (id === "clothModal") {
      state.detailClothId = null;
      state.detailToken += 1;
    }
    if (!$(".modal.is-open")) document.body.style.overflow = "";
    if (id === "tryonModal" && state.tryonReady) {
      var ready = state.tryonReady;
      state.tryonReady = null;
      setTimeout(function () {
        if (state.currentOutfit && state.currentOutfit.id === ready) openStoryInvite();
      }, 280);
    }
    if (lastFocus && lastFocus.focus) { try { lastFocus.focus(); } catch (e) {} }
  }

  /* ------------------------------------------------------------
     背景星点
     ------------------------------------------------------------ */
  function paintStars(canvas, count, opacity) {
    if (!canvas) return;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var w = canvas.clientWidth || window.innerWidth;
    var h = canvas.clientHeight || window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    var ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, w, h);

    var seed = 20240601;
    function rnd() {
      seed = (seed * 9301 + 49297) % 233280;
      return seed / 233280;
    }
    for (var i = 0; i < count; i++) {
      var x = rnd() * w;
      var y = rnd() * h;
      var r = rnd();
      var size = r > 0.965 ? 1.9 : r > 0.86 ? 1.2 : 0.75;
      var alpha = (0.18 + rnd() * 0.62) * (opacity || 1);
      ctx.beginPath();
      ctx.fillStyle = "rgba(255,255,255," + alpha.toFixed(2) + ")";
      ctx.arc(x, y, size, 0, Math.PI * 2);
      ctx.fill();

      if (r > 0.978) {
        ctx.strokeStyle = "rgba(255,255,255," + (alpha * 0.7).toFixed(2) + ")";
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        ctx.moveTo(x - 4, y); ctx.lineTo(x + 4, y);
        ctx.moveTo(x, y - 4); ctx.lineTo(x, y + 4);
        ctx.stroke();
      }
    }
  }

  function paintAllStars() {
    paintStars($("#homeStars"), 100, 0.8);
    paintStars($("#nebulaStars"), 150, 0.95);
  }

  /* ------------------------------------------------------------
     卡片与衣橱
     ------------------------------------------------------------ */
  function cardHTML(item, index) {
    var p = item.palette || { light: "#f5f0e5", base: "#e6ddcc", deep: "#d8cdb9" };
    var tags = (item.style || []).slice(0, 2).concat([item.material]).filter(Boolean);
    return (
      '<article class="cloth-card" data-id="' + esc(item.id) + '" tabindex="0" role="button" ' +
        'aria-label="' + esc(item.name) + '，短按查看属性，长按唤起星云" title="短按查看属性 · 长按唤起星云" style="--i:' + index + ";--pl:" + esc(p.light) + ";--pd:" + esc(p.deep) + '">' +
        '<div class="cloth-visual">' +
          '<img src="' + esc(item.image_url) + '" alt="' + esc(item.name) + '" draggable="false"/>' +
          '<span class="cloth-cat">' + esc(item.category) + "</span>" +
          '<span class="cloth-hold">长按 · 唤起星云</span>' +
          '<svg class="hold-progress" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="27"/></svg>' +
        "</div>" +
        '<div class="cloth-info">' +
          "<h3>" + esc(item.name) + "</h3>" +
          "<p>" + esc(item.color) + " · " + esc(item.material) + " · " + esc(item.fit) + "</p>" +
          '<div class="cloth-tags">' + tags.map(function (t) { return "<span>" + esc(t) + "</span>"; }).join("") + "</div>" +
        "</div>" +
      "</article>"
    );
  }

  function renderSkeletons(n) {
    var grid = $("#wardrobeGrid");
    var html = "";
    for (var i = 0; i < n; i++) {
      html += '<div class="cloth-skeleton"><div class="sk-img"></div><div class="sk-line"></div><div class="sk-line short"></div></div>';
    }
    grid.innerHTML = html;
  }

  function renderFilters() {
    var box = $("#filterChips");
    var present = {};
    state.clothes.forEach(function (item) { present[item.category] = true; });
    var list = CATEGORIES.filter(function (c) { return c === "全部" || present[c]; });
    box.innerHTML = list.map(function (c) {
      return '<button type="button" role="tab" class="' + (state.filter === c ? "is-active" : "") + '" data-filter="' + esc(c) + '">' + esc(c) + "</button>";
    }).join("");
  }

  function renderClothes() {
    var grid = $("#wardrobeGrid");
    var list = state.clothes.filter(function (item) {
      return state.filter === "全部" || item.category === state.filter;
    });
    if (!list.length) {
      grid.innerHTML = '<div class="cloth-empty" style="grid-column:1/-1;padding:56px 20px;text-align:center;color:#8d97b4;font-size:11px;letter-spacing:.6px">' +
        (state.clothes.length ? '这个分类下还没有衣物。' : '衣橱里还没有衣物。<a href="/#wardrobe" target="_top">去衣橱上传</a>') + '</div>';
      return;
    }
    grid.innerHTML = list.map(cardHTML).join("");
  }

  function showLoadError(message) {
    var grid = $("#wardrobeGrid");
    grid.innerHTML =
      '<div style="grid-column:1/-1;display:flex;flex-direction:column;align-items:center;gap:10px;padding:46px 16px;text-align:center">' +
        '<strong style="font-size:12px;color:#6b7699;letter-spacing:.5px">衣橱没有加载出来</strong>' +
        '<p style="margin:0;font-size:10px;line-height:1.7;color:#98a1ba;max-width:360px">' + esc(message) + "</p>" +
        '<div style="display:flex;gap:8px;margin-top:4px">' +
          '<button type="button" class="modal-btn" id="retryClothes" style="height:34px">重试</button>' +
        "</div>" +
      "</div>";
    var retry = $("#retryClothes");
    if (retry) retry.addEventListener("click", loadClothes);
  }

  async function loadClothes() {
    state.loading = true;
    state.failed = null;
    $("#navNebula").disabled = true;
    updateApiPill();
    renderSkeletons(8);
    try {
      var list = await window.Api.listClothes();
      state.clothes = list;
      window.Wardrobe.setItems(list);
      state.loading = false;
      $("#statClothes").textContent = String(list.length);
      $("#navNebula").disabled = !list.length;
      renderFilters();
      renderClothes();
      updateApiPill();
      await restoreOutfit();
      if (requestedCoreId && !(state.currentOutfit && params.get("view") === "preview")) {
        var requested = window.Wardrobe.byId[requestedCoreId];
        requestedCoreId = null;
        if (requested) {
          openNebula(requested);
        } else {
          toast("error", "没有找到这件衣物", "请从衣橱重新选择星云核心。");
        }
      }
    } catch (err) {
      state.loading = false;
      state.failed = err;
      var fe = window.Api.friendlyError(err);
      showLoadError(fe.text);
      updateApiPill();
    }
  }

  /* ------------------------------------------------------------
     长按唤起
     ------------------------------------------------------------ */
  function clearHold() {
    if (state.holdTimer) { clearTimeout(state.holdTimer); state.holdTimer = null; }
    if (state.holdCard) state.holdCard.classList.remove("is-holding");
    state.holdCard = null;
    state.holdStart = null;
  }

  function beginHold(card, event) {
    if (event.button != null && event.button !== 0) return;
    if (state.holdCard) return;
    var item = window.Wardrobe.byId[card.getAttribute("data-id")];
    if (!item) return;

    state.holdCard = card;
    state.holdStart = { x: event.clientX, y: event.clientY };
    state.holdFired = false;
    state.holdMoved = false;
    card.classList.remove("is-holding");
    void card.offsetWidth;
    card.classList.add("is-holding");

    state.holdTimer = setTimeout(function () {
      state.holdFired = true;
      clearHold();
      card.classList.add("is-summoning");
      setTimeout(function () { card.classList.remove("is-summoning"); }, 520);
      openNebula(item);
    }, HOLD_MS);
  }

  function moveHold(event) {
    if (!state.holdStart) return;
    var dx = event.clientX - state.holdStart.x;
    var dy = event.clientY - state.holdStart.y;
    if (dx * dx + dy * dy > 180) {
      state.holdMoved = true;
      clearHold();
    }
  }

  function endHold(event) {
    if (!state.holdCard) return;
    var card = state.holdCard;
    var fired = state.holdFired;
    var moved = state.holdMoved;
    var start = state.holdStart;
    clearHold();
    if (fired || moved || !start) return;
    var dx = event.clientX - start.x;
    var dy = event.clientY - start.y;
    if (dx * dx + dy * dy > 180) return;
    openClothDetail(card.getAttribute("data-id"));
  }

  function updateRoute(values) {
    function update(query) {
      Object.keys(values).forEach(function (key) {
        if (values[key]) query.set(key, values[key]);
        else query.delete(key);
      });
    }
    var frameUrl = new URL(location.href);
    update(frameUrl.searchParams);
    if (frameUrl.href !== location.href) {
      window.history.replaceState(window.history.state, "", frameUrl);
    }
    if (window.parent === window || params.get("layout") !== "full") return;
    try {
      var pageUrl = new URL(window.parent.location.href);
      var route = pageUrl.hash.split("?", 2);
      if (route[0] !== "#nebula") return;
      var query = new URLSearchParams(route[1]);
      update(query);
      var search = query.toString();
      pageUrl.hash = route[0] + (search ? "?" + search : "");
      // 只更新当前历史条目，保持 iframe 和画布状态。
      if (pageUrl.href !== window.parent.location.href) {
        window.parent.history.replaceState(window.parent.history.state, "", pageUrl);
      }
    } catch (error) {
      if (error.name !== "SecurityError") throw error;
    }
  }

  function openNebula(item, preset) {
    if (!window.Nebula) {
      toast("error", "星云组件尚未就绪", "请确认 js/nebula.js 已正确加载。");
      return;
    }
    if (!item || window.Nebula.isOpen()) return;
    window.Nebula.open(item, preset);
    requestedCoreId = null;
    state.lastCoreId = item.id;
    updateRoute({ core: item.id, view: null });
  }

  /* ------------------------------------------------------------
     预览面板
     ------------------------------------------------------------ */
  function collageHTML(items) {
    var list = items.slice(0, 4);
    var transforms = list.length <= 1
      ? ["translate(-50%,-50%) scale(1)"]
      : list.length === 2
        ? ["translate(-78%,-50%) scale(.92)", "translate(22%,-50%) scale(.92)"]
        : list.length === 3
          ? ["translate(-118%,-52%) scale(.82)", "translate(-50%,-58%) scale(1)", "translate(18%,-52%) scale(.82)"]
          : null;
    return '<div class="preview-collage">' + list.map(function (item, i) {
      var p = item.palette || {};
      return '<span class="collage-item" style="--pl:' + esc(p.light || "#f6f0e3") + ";--pd:" + esc(p.deep || "#ded2bd") +
        (transforms ? ";transform:" + transforms[i] : "") + '"><img src="' + esc(item.image_url) + '" alt="' + esc(item.name) + '"/></span>';
    }).join("") + "</div>";
  }

  function previewRecord(saved, draft) {
    var items = draft ? draft.items : saved.items.map(function (item) {
      return Object.assign({}, window.Wardrobe.byId[item.clothing_id], item, { id: item.clothing_id });
    });
    return {
      id: saved.id,
      coreId: items[0].id,
      style: saved.style,
      items: items,
      tags: draft ? draft.tags : null,
      story: saved.story,
      tryonTask: saved.tryon_task,
    };
  }

  async function restoreOutfit() {
    var id = new URLSearchParams(location.search).get("outfit");
    if (!id || state.currentOutfit || window.Api.getMode() !== "live") return;
    try {
      state.currentOutfit = previewRecord(await window.Api.getOutfit(id));
      state.lastCoreId = window.Wardrobe.byId[requestedCoreId] ? requestedCoreId : state.currentOutfit.coreId;
      renderPreview(state.currentOutfit);
    } catch (err) {
      toast("error", "这套穿搭没有载入", err.message, [{
        label: "重试",
        onClick: restoreOutfit,
      }]);
    }
  }

  function updateTryonButton() {
    var button = $("#tryonBtn");
    var task = state.currentOutfit && state.currentOutfit.tryonTask;
    var labels = { pending: "查看试衣进度", processing: "查看试衣进度", succeeded: "查看试衣效果", failed: "重试试衣" };
    button.disabled = !state.currentOutfit;
    button.classList.remove("is-loading");
    $(".btn-label", button).textContent = window.Api.isDevice()
      ? (task && task.status === "succeeded" ? "查看搭配预览" : "生成搭配预览")
      : (task ? labels[task.status] || "去试衣" : "去试衣");
  }

  function renderPreview(outfit) {
    var body = $("#previewBody");
    var count = $("#previewCount");
    var editBtn = $("#editOutfitBtn");
    var clearBtn = $("#clearOutfitBtn");
    var links = $("#previewLinks");
    var styleBox = $("#previewStyle");
    var styleTags = $("#previewStyleTags");
    var viewLink = $("#viewOutfitLink");

    if (!outfit || !outfit.items || !outfit.items.length) {
      body.innerHTML =
        '<div class="preview-empty">' +
          '<div class="orbit-illo" aria-hidden="true">' +
            '<span class="orbit-ring r1"></span><span class="orbit-ring r2"></span>' +
            '<span class="orbit-core"></span><span class="orbit-dot d1"></span>' +
            '<span class="orbit-dot d2"></span><span class="orbit-dot d3"></span>' +
          "</div>" +
          "<h3>星云还未展开</h3>" +
          "<p>长按左边任意一件衣物，<br/>把它的同频单品一层层找出来。</p>" +
          '<span class="preview-empty-tag">长按衣物 · 唤起星云</span>' +
        "</div>";
      count.textContent = "0 件";
      updateTryonButton();
      links.hidden = true;
      editBtn.hidden = true;
      clearBtn.hidden = true;
      styleBox.hidden = true;
      return;
    }

    var core = window.Wardrobe.byId[outfit.coreId] || outfit.items[0];
    var items = outfit.items;
    var mood = window.Wardrobe.moodOf(items);
    var html = collageHTML(items);
    html += '<div class="preview-mood"><b>' + esc(outfit.style || "星云漫游") + "</b>" +
      mood.map(function (m) { return "<span>" + esc(m) + "</span>"; }).join("") + "</div>";
    html += '<div class="preview-list">' + items.map(function (item) {
      var p = item.palette || {};
      var rel = window.Wardrobe.relationText(core, item);
      return '<div class="preview-row">' +
        '<span class="preview-thumb" style="--pl:' + esc(p.light || "#f6f0e3") + ";--pd:" + esc(p.deep || "#ded2bd") + '"><img src="' + esc(item.image_url) + '" alt=""/></span>' +
        '<div class="preview-meta"><strong>' + esc(item.name) + "</strong><span>" + esc(item.category) + " · " + esc(item.color) + " · " + esc(item.material) + "</span></div>" +
        '<span class="row-relation">' + esc(rel) + "</span>" +
      "</div>";
    }).join("") + "</div>";
    html += '<div class="preview-total"><span>本次搭配共 <b>' + items.length + "</b> 件</span><span>" +
      (window.Api.isDevice() ? "仅本机" : window.Api.getMode() === "mock" ? "本地演示" : "已同步") + "</span></div>";

    body.innerHTML = html;
    count.textContent = items.length + " 件";
    updateTryonButton();
    viewLink.hidden = window.Api.getMode() !== "live";
    viewLink.href = "/#memories?" + new URLSearchParams({ outfit: outfit.id }).toString();
    links.hidden = false;
    editBtn.hidden = false;
    clearBtn.hidden = false;
    styleBox.hidden = false;
    styleTags.innerHTML = (outfit.tags || mood).map(function (t) { return "<span>" + esc(t) + "</span>"; }).join("") ||
      "<span>" + esc(outfit.style || "星云漫游") + "</span>";

    var panel = $("#previewPanel");
    panel.classList.remove("is-pulsing");
    void panel.offsetWidth;
    panel.classList.add("is-pulsing");
    setTimeout(function () { panel.classList.remove("is-pulsing"); }, 1200);
  }

  function clearCurrentOutfit() {
    var previous = state.currentOutfit;
    if (!previous) return;
    state.currentOutfit = null;
    updateRoute({ outfit: null, view: null });
    state.tryonToken++;
    state.tryonReady = null;
    state.storyOutfitId = null;
    state.storyTryon = false;
    state.ai.token++;
    state.ai.schemes = [];
    state.ai.contextKey = "";
    closeAIFloat();
    renderPreview(null);
    toast("info", "已清空当前搭配", "右侧预览回到空状态，可以重新长按衣物开始。", [{
      label: "撤销",
      onClick: function () {
        state.currentOutfit = previous;
        if (window.Api.getMode() === "live") updateRoute({ outfit: previous.id, view: "preview" });
        renderPreview(previous);
        toast("success", "已恢复搭配", "这套搭配重新回到预览里。");
      },
    }]);
  }

  /* ------------------------------------------------------------
     衣物属性档案（短按卡片 / GET /clothes/{id}）
     ------------------------------------------------------------ */
  function detailCell(label, value) {
    return '<div class="cd-cell"><span>' + esc(label) + "</span><strong" +
      (value ? "" : ' class="is-empty"') + ">" + esc(value || "未标注") + "</strong></div>";
  }

  function detailTags(label, list) {
    var arr = Array.isArray(list) ? list.filter(Boolean) : [];
    return '<div class="cd-group"><span>' + esc(label) + '</span><div class="cd-tags">' +
      (arr.length ? arr.map(function (t) { return "<i>" + esc(t) + "</i>"; }).join("") : '<i class="is-empty">未标注</i>') +
      "</div></div>";
  }

  function renderClothDetail(item) {
    var live = window.Api.getMode() === "live";
    var p = item.palette || {};
    var body = $("#clothDetailBody");
    var color = [item.color, item.color_group].filter(Boolean).join(" · ");
    body.innerHTML =
      '<div class="cloth-detail">' +
        '<div class="cd-visual" style="--pl:' + esc(p.light || "#f6f0e3") + ";--pd:" + esc(p.deep || "#ded2bd") + '">' +
          '<img src="' + esc(item.image_url) + '" alt="' + esc(item.name) + '"/>' +
          '<span class="cd-cat">' + esc(item.category) + "</span>" +
          '<span class="cd-id">ID · ' + esc((item.id || "").slice(0, 8)) + "</span>" +
        "</div>" +
        '<div class="cd-main">' +
          '<p class="cd-eyebrow">' + (live ? "LIVE ARCHIVE · 与 A 识别结果同步" : "LOCAL ARCHIVE · 字段与 A 识别结果一致") + "</p>" +
          "<h3>" + esc(item.name) + "</h3>" +
          '<p class="cd-note">' + esc(item.note || "这件单品的属性会作为星云筛选与搭配关系的依据。") + "</p>" +
          '<div class="cd-grid">' +
            detailCell("品类", item.category) +
            detailCell("颜色", color) +
            detailCell("材质", item.material) +
            detailCell("图案", item.pattern) +
            detailCell("廓形", item.fit) +
          "</div>" +
          '<div class="cd-groups">' +
            detailTags("风格", item.style) +
            detailTags("季节", item.season) +
            detailTags("场合", item.occasion) +
          "</div>" +
          '<p class="cd-source">' + (live
            ? "属性由 D 从 A 的识别结果读取，前端只展示，不直接调用 A。"
            : "本地演示档案；接入 D 后由 GET /api/clothes/{id} 读取 A 识别结果。") + "</p>" +
        "</div>" +
      "</div>";
    $("#clothModalFoot").textContent = live
      ? "属性来自实时衣物档案。点「完成」，以这件衣物作为核心进入星云。"
      : "当前为演示档案。点「完成」，以这件衣物作为核心进入星云。";
    var badge = $("#clothModeBadge");
    badge.textContent = live ? "LIVE" : "MOCK";
    badge.classList.toggle("is-live", live);
  }

  async function loadClothDetail(id, token) {
    var body = $("#clothDetailBody");
    try {
      var item = await window.Api.getClothing(id);
      if (token !== state.detailToken) return;
      if (!item) throw new Error("衣物详情为空。");
      renderClothDetail(item);
    } catch (err) {
      if (token !== state.detailToken) return;
      var fe = window.Api.friendlyError(err);
      $("#clothModalFoot").textContent = "属性没有读取成功，可以重试或关闭。";
      body.innerHTML =
        '<div class="cd-error">' +
          '<span class="err-icon">!</span>' +
          "<strong>衣物属性没有读出来</strong>" +
          "<p>" + esc(fe.text) + "</p>" +
          (fe.retry ? '<button class="modal-btn primary" type="button" id="clothDetailRetry">重试</button>' : "") +
        "</div>";
      var retry = $("#clothDetailRetry");
      if (retry) retry.addEventListener("click", function () {
        $("#clothDetailBody").innerHTML = '<div class="cd-loading"><div class="spinner"></div><strong>正在重新读取衣物档案</strong></div>';
        loadClothDetail(id, token);
      });
    }
  }

  function openClothDetail(id) {
    var item = window.Wardrobe.byId[id];
    if (!item) {
      toast("error", "没有找到这件衣物", "它可能已经不在衣橱里了。");
      return;
    }
    state.detailClothId = item.id;
    var token = ++state.detailToken;
    var p = item.palette || {};
    var body = $("#clothDetailBody");
    $("#clothModalFoot").textContent = "正在读取这件衣物的 10 项属性…";
    var badge = $("#clothModeBadge");
    badge.textContent = window.Api.getMode() === "live" ? "LIVE" : "MOCK";
    badge.classList.toggle("is-live", window.Api.getMode() === "live");
    body.innerHTML =
      '<div class="cloth-detail is-loading-detail">' +
        '<div class="cd-visual" style="--pl:' + esc(p.light || "#f6f0e3") + ";--pd:" + esc(p.deep || "#ded2bd") + '">' +
          '<img src="' + esc(item.image_url) + '" alt="' + esc(item.name) + '"/>' +
          '<span class="cd-cat">' + esc(item.category) + "</span>" +
        "</div>" +
        '<div class="cd-loading"><div class="spinner"></div><strong>正在读取衣物档案</strong><p>从后端读取 10 项业务属性，短按即可查看。</p></div>' +
      "</div>";
    openModal("clothModal");
    loadClothDetail(item.id, token);
  }

  async function applyDraft(draft) {
    if (state.applying) return false;
    if (!draft || !draft.items || !draft.items.length) {
      toast("error", "还没有选衣物", "请先选择一件衣物作为搭配起点。");
      return false;
    }
    state.applying = true;
    try {
      var ids = draft.items.map(function (i) { return i.id; });
      var saved = await window.Api.saveOutfit(ids, draft.style);
      window.Nebula.forgetDraft(draft.core.id);
      var record = previewRecord(saved, draft);
      state.currentOutfit = record;
      if (window.Api.getMode() === "live") updateRoute({ outfit: record.id, view: "preview" });
      state.tryonReady = null;
      state.storyTryon = false;
      state.ai.schemes = [];
      state.ai.contextKey = "";
      closeAIFloat();
      renderPreview(record);
      if (window.Api.getMode() === "mock") {
        toast("success", "演示搭配已生成", "这套搭配只保留在本次离线演示。");
      } else {
        toast("success", "穿搭已保存", window.Api.isDevice()
          ? "已存到此浏览器。可以先生成试衣效果，再决定是否公开。"
          : "可以继续试衣或查看这套穿搭。");
      }
      setTimeout(function () {
        var panel = $("#previewPanel");
        if (panel && panel.scrollIntoView) panel.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }, 120);
      return true;
    } catch (err) {
      var fe = window.Api.friendlyError(err);
      toast("error", "搭配没有保存成功", fe.text, fe.retry ? [{
        label: "重试",
        onClick: function () {
          applyDraft(draft).then(function (ok) {
            if (ok && window.Nebula) window.Nebula.close();
          });
        },
      }] : null);
      return false;
    } finally {
      state.applying = false;
    }
  }

  /* ------------------------------------------------------------
     AI 建议浮窗（星云内独立浮窗，采纳只加入选择）
     ------------------------------------------------------------ */
  var AI_DIRECTIONS = [
    { key: "commute", title: "通勤极简", prompt: "请以这套搭配为基础，给出通勤极简方向的建议：利落、克制、方便行动。" },
    { key: "weekend", title: "周末松弛", prompt: "请以这套搭配为基础，给出周末松弛方向的建议：柔软、轻便、可以慢慢走。" },
    { key: "date", title: "约会柔雾", prompt: "请以这套搭配为基础，给出约会柔雾方向的建议：轻盈、有一点光泽、颜色柔和。" },
  ];

  function aiItems(ids) {
    return (ids || []).map(function (id) { return window.Wardrobe.byId[id]; }).filter(Boolean);
  }

  function aiThumbs(items, max) {
    return '<div class="aif-thumbs">' + items.slice(0, max || 3).map(function (item) {
      return '<span class="aif-thumb" style="--pl:' + esc((item.palette || {}).light || "#f6f0e3") +
        ";--pd:" + esc((item.palette || {}).deep || "#ded2bd") + '"><img src="' + esc(item.image_url) +
        '" alt="' + esc(item.name) + '"/></span>';
    }).join("") + (items.length > (max || 3) ? '<span class="aif-more">+' + (items.length - (max || 3)) + "</span>" : "") + "</div>";
  }

  function aiCardHTML(scheme, index) {
    if (!scheme || scheme.status === "pending") {
      return '<div class="aif-card is-loading" data-ai-index="' + index + '">' +
        '<div class="aif-skel-line"></div><div class="aif-skel-line short"></div><div class="aif-skel-thumbs"></div></div>';
    }
    if (scheme.status === "error") {
      return '<div class="aif-card is-error" data-ai-index="' + index + '">' +
        '<div class="aif-card-top"><b>' + esc(AI_DIRECTIONS[index].title) + '</b><span class="aif-state">生成失败</span></div>' +
        '<p>' + esc(scheme.error || "AI 建议没有返回，请重试。") + "</p>" +
        '<button class="aif-apply" type="button" data-ai-retry="' + index + '">重新推演</button></div>';
    }
    var items = aiItems(scheme.clothing_ids);
    var adopted = !!scheme.adopted;
    var full = window.Nebula.remainingSlots() <= 0;
    var disabled = adopted || full || !items.length;
    var label = adopted ? "已加入星云" : full ? "已达衣物上限" : items.length ? "采纳到星云" : "没有新增单品";
    return '<div class="aif-card' + (adopted ? " is-adopted" : "") + '" data-ai-index="' + index + '">' +
      '<div class="aif-card-top"><b>' + esc(scheme.style || AI_DIRECTIONS[index].title) + "</b>" +
      '<span class="aif-state">' + (adopted ? "已采纳" : items.length + " 件") + "</span></div>" +
      "<p>" + esc(scheme.content || scheme.reason || "围绕当前搭配给出的方向。") + "</p>" +
      aiSourcesHTML(scheme.sources) +
      aiThumbs(items, 3) +
      '<button class="aif-apply" type="button" data-ai-apply="' + index + '"' + (disabled ? " disabled" : "") + ">" + label + "</button></div>";
  }

  function aiSourcesHTML(sources) {
    var links = (sources || []).map(function (source) {
      try {
        var url = new URL(source.url);
        if (url.protocol !== "http:" && url.protocol !== "https:") return "";
        return '<li><a href="' + esc(url.href) + '" target="_blank" rel="noopener noreferrer">' + esc(source.title || "查看来源") + '</a></li>';
      } catch (e) { return ""; }
    }).filter(Boolean);
    return links.length ? '<ul class="aif-sources" aria-label="参考来源">' + links.join("") + '</ul>' : "";
  }

  function renderAIBody() {
    var body = $("#aiFloatBody");
    if (!body) return;
    body.innerHTML = state.ai.schemes.map(aiCardHTML).join("");
    var busy = state.ai.schemes.some(function (s) { return !s || s.status === "pending"; });
    var adopted = state.ai.schemes.some(function (s) { return s && s.adopted; });
    $("#aiFloatSub").textContent = busy
      ? "AI 正在围绕当前星云选择推演三种方向…"
      : adopted
        ? "建议已加入星云选择，关闭浮窗后继续调整或应用搭配。"
        : "三种方向各自独立，采纳后加入星云选择，不会自动提交。";
  }

  function closeAIFloat() {
    var box = $("#aiFloat");
    if (!box) return;
    state.ai.open = false;
    state.ai.token++;
    box.classList.remove("is-open");
    box.setAttribute("aria-hidden", "true");
    var nebula = $("#nebula");
    if (nebula) nebula.classList.remove("ai-open");
  }

  async function loadAISuggestions(force) {
    var sel = window.Nebula && window.Nebula.isOpen() ? window.Nebula.getSelection() : null;
    if (!sel || !sel.ids || !sel.ids.length) {
      closeAIFloat();
      toast("info", "先选一件衣物", "星云里至少要有核心单品，才能让 AI 围绕它给建议。");
      return;
    }
    var key = sel.ids.join("|") + "::" + sel.style;
    if (!force && state.ai.contextKey === key && state.ai.schemes.length === 3 &&
      state.ai.schemes.every(function (s) { return s && s.status === "ready"; })) {
      renderAIBody();
      return;
    }
    var token = ++state.ai.token;
    state.ai.contextKey = key;
    state.ai.baseIds = sel.ids.slice();
    state.ai.schemes = [{ status: "pending" }, { status: "pending" }, { status: "pending" }];
    renderAIBody();
    var ids = sel.ids.slice();
    for (var i = 0; i < AI_DIRECTIONS.length; i++) {
      (function (index) {
        window.Api.recommend(AI_DIRECTIONS[index].prompt, ids, index).then(function (rec) {
          if (token !== state.ai.token) return;
          state.ai.schemes[index] = {
            status: "ready",
            title: AI_DIRECTIONS[index].title,
            style: rec.style || AI_DIRECTIONS[index].title,
            content: rec.content || rec.reason || "",
            sources: rec.sources,
            clothing_ids: (rec.clothing_ids || []).filter(function (id) {
              return window.Wardrobe.byId[id] && ids.indexOf(id) < 0;
            }),
          };
          renderAIBody();
        }).catch(function (err) {
          if (token !== state.ai.token) return;
          state.ai.schemes[index] = {
            status: "error",
            title: AI_DIRECTIONS[index].title,
            error: window.Api.friendlyError(err).text,
          };
          renderAIBody();
        });
      })(i);
    }
  }

  function openAIFloat() {
    if (!window.Nebula || !window.Nebula.isOpen()) {
      toast("info", "AI 建议在星云里打开", "先长按衣物进入星云，再点工具栏的 AI 建议。");
      return;
    }
    var box = $("#aiFloat");
    if (!box) return;
    if (state.ai.open) { closeAIFloat(); return; }
    state.ai.open = true;
    var nebula = $("#nebula");
    if (nebula) nebula.classList.add("ai-open");
    box.classList.add("is-open");
    box.setAttribute("aria-hidden", "false");
    loadAISuggestions(false);
  }

  function applyAIScheme(index) {
    var scheme = state.ai.schemes[index];
    if (!scheme || scheme.status !== "ready" || scheme.adopted) return;
    if (!window.Nebula || !window.Nebula.isOpen()) {
      toast("info", "星云已经收起", "重新进入星云后再采纳 AI 建议。");
      return;
    }
    var added = window.Nebula.adoptItems(scheme.clothing_ids);
    if (!added.length) {
      toast("info", "这些单品已经在星云里", "换一个方向看看，或直接在星云里继续挑选。");
      return;
    }
    scheme.adopted = true;
    scheme.addedCount = added.length;
    renderAIBody();
    var names = added.map(function (id) {
      var item = window.Wardrobe.byId[id];
      return item ? "「" + item.name + "」" : "";
    }).filter(Boolean);
    toast("success", "已采纳「" + (scheme.style || AI_DIRECTIONS[index].title) + "」",
      "加入 " + added.length + " 件：" + names.join("、") + "。可继续采纳或关闭浮窗。");
  }

  /* ------------------------------------------------------------
     故事卡片
     ------------------------------------------------------------ */
  function updateStoryCount() {
    var input = $("#storyHint");
    var btn = $("#storyGenerate");
    if (!input || !btn) return;
    var len = input.value.trim().length;
    $("#storyHintCount").textContent = len + " / 2000" + (len ? "" : " · 可留空");
    btn.disabled = state.storyBusy;
    btn.textContent = state.storyBusy ? "正在生成…" : "生成故事卡片";
  }

  function openStoryInvite() {
    var outfit = state.currentOutfit;
    if (!outfit) return;
    var story = outfit.story;
    if (story && (story.title || story.content || story.card_image_ref || story.card_image_url)) return;
    state.storyOutfitId = outfit.id;
    state.storyBusy = false;
    state.storyTryon = true;
    var core = window.Wardrobe.byId[outfit.coreId] || outfit.items[0];
    $("#storyInviteOutfit").textContent = "搭配预览已完成。" +
      "以「" + core.name + "」为核心的 " + outfit.items.length + " 件搭配，留下一句感想，或这次跳过。";
    $("#storyHint").value = "";
    var imageOption = $("#storyWithImage");
    imageOption.checked = true;
    imageOption.closest("label").hidden = window.Api.getMode() === "live";
    var btn = $("#storyGenerate");
    btn.disabled = false;
    btn.textContent = "生成故事卡片";
    $("#storySkip").disabled = false;
    $("#storyHintCount").textContent = "0 / 2000 · 可留空";
    openModal("storyInviteModal");
    setTimeout(function () { var input = $("#storyHint"); if (input) input.focus(); }, 180);
  }

  function renderStoryCard(story) {
    var outfit = state.currentOutfit || {};
    var core = window.Wardrobe.byId[outfit.coreId] || (outfit.items && outfit.items[0]);
    var mock = story.is_mock || window.Api.getMode() === "mock";
    $("#storyCardHeading").textContent = story.title || "搭配手记";
    $("#storyMockBadge").style.display = mock ? "" : "none";
    var art = story.card_image_url
      ? '<img class="story-card-img" src="' + esc(story.card_image_url) + '" alt="故事卡片图"/>'
      : '<div class="story-card-fallback"><span>STORY CARD</span><b>' + esc(story.title || "搭配手记") + "</b></div>";
    var tags = core ? [core.category, core.color, core.material].filter(Boolean) : [];
    $("#storyCardPreview").innerHTML =
      '<div class="story-card-art">' + art + '<span class="story-card-date">' + esc(story.date || "") + "</span></div>" +
      '<div class="story-card-copy"><p class="story-card-eyebrow">STORY CARD · OUTFIT MEMORY</p>' +
      "<h3>" + esc(story.title || "搭配手记") + "</h3>" +
      "<p>" + esc(story.content || "").replace(/\n/g, "<br/>") + "</p>" +
      '<div class="story-card-tags">' + tags.map(function (t) { return "<span>" + esc(t) + "</span>"; }).join("") + "</div></div>";
    $("#storySavedNote").textContent = window.Api.getMode() === "mock"
      ? "故事仅保留在本次离线演示。" : "故事已和「" + (core ? core.name : "这套搭配") + "」一同存入穿搭记忆。";
  }

  async function generateStoryCard() {
    if (state.storyBusy) return;
    var outfit = state.currentOutfit;
    var input = $("#storyHint");
    var hint = input ? input.value.trim().slice(0, 2000) : "";
    if (!outfit || state.storyOutfitId !== outfit.id) {
      toast("error", "这套搭配已更新", "请重新应用搭配后再生成故事卡片。");
      return;
    }
    state.storyBusy = true;
    var btn = $("#storyGenerate");
    var skip = $("#storySkip");
    btn.disabled = true;
    btn.textContent = "正在生成…";
    skip.disabled = true;
    try {
      var res = await window.Api.generateStory(outfit.id, hint, {
        story: outfit.story,
        useImage: $("#storyWithImage").checked,
        style: outfit.style,
        useTryonResult: state.storyTryon,
      });
      if (res && res.status === "failed") {
        throw new window.Api.ApiError(res.error || "故事卡片生成失败。", 502, "story_failed");
      }
      var story = {
        id: (res && (res.story_id || res.id)) || "story-" + Date.now(),
        outfit_id: outfit.id,
        title: (res && res.title) || "搭配手记",
        content: (res && res.content) || hint,
        date: (res && res.date) || new Date().toISOString().slice(0, 10),
        card_image_url: (res && res.card_image_url) || "",
        provider: (res && res.provider) || "mock",
        is_mock: !!(res && res.is_mock) || window.Api.getMode() === "mock",
      };
      outfit.story = story;
      state.currentOutfit.story = story;
      state.storyBusy = false;
      closeModal("storyInviteModal");
      renderStoryCard(story);
      openModal("storyCardModal");
      toast("success", "故事卡片已生成", $("#storySavedNote").textContent);
    } catch (err) {
      var fe = window.Api.friendlyError(err, { raw: true });
      toast("error", "故事卡片没有生成", fe.text, fe.retry ? [{
        label: "重试",
        onClick: generateStoryCard,
      }] : null);
    } finally {
      state.storyBusy = false;
      if (document.getElementById("storyInviteModal").classList.contains("is-open")) {
        skip.disabled = false;
        updateStoryCount();
      }
    }
  }

  /* ------------------------------------------------------------
     试衣
     ------------------------------------------------------------ */
  function tryonFoot(html) { $("#tryonFoot").innerHTML = html; }

  function renderTryonLoading(step) {
    $("#tryonStage").innerHTML =
      '<div class="tryon-loading">' +
        '<div class="spinner"></div>' +
        "<strong>正在为你披上这套搭配</strong>" +
        "<p>AI 会保留衣物细节，并重新计算光影与身形。</p>" +
        '<div class="tryon-steps"><span>解析版型</span><span>捕捉材质</span><span>合成光影</span></div>' +
      "</div>";
    tryonFoot(
      '<p>任务已提交，正在轮询试衣状态。' + (step ? "· " + esc(step) : "") + "</p>" +
      '<div class="foot-actions"><button type="button" class="modal-btn" data-close="tryon">先收起来</button></div>'
    );
  }

  function renderTryonResult(task) {
    state.tryonReady = state.currentOutfit ? state.currentOutfit.id : null;
    var mock = task.is_mock || window.Api.getMode() === "mock";
    $(".mock-badge", $("#tryonModal")).style.display = mock ? "" : "none";
    $("#tryonStage").innerHTML = task.result_url
      ? '<img src="' + esc(task.result_url) + '" alt="AI 试衣效果"/>'
      : '<div class="tryon-error"><span class="err-icon">∅</span><strong>没有生成试衣图</strong><p>服务返回成功，但没有试衣结果地址。</p></div>';
    tryonFoot(
      "<p>" + (mock ? "当前为本地演示结果，画面为衣物拼图，不是真人试衣。" : "试衣已完成，可保存或再次生成。") + "</p>" +
      '<div class="foot-actions">' +
        '<button type="button" class="modal-btn" data-close="tryon">完成</button>' +
        '<button type="button" class="modal-btn primary" id="tryonAgain">再试一次</button>' +
      "</div>"
    );
    var again = $("#tryonAgain");
    if (again) again.addEventListener("click", function () { startTryOn(true); });
  }

  function renderTryonError(err) {
    var fe = window.Api.friendlyError(err, { raw: true });
    $("#tryonStage").innerHTML =
      '<div class="tryon-error">' +
        '<span class="err-icon">!</span>' +
        "<strong>试衣没有完成</strong>" +
        "<p>" + esc(fe.text) + "</p>" +
      "</div>";
    tryonFoot(
      '<p>试衣失败不会回滚已保存的搭配，可以放心重试。</p>' +
      '<div class="foot-actions">' +
        '<button type="button" class="modal-btn" data-close="tryon">关闭</button>' +
        (fe.retry ? '<button type="button" class="modal-btn primary" id="tryonRetry">重试</button>' : "") +
      "</div>"
    );
    var retry = $("#tryonRetry");
    if (retry) retry.addEventListener("click", function () { startTryOn(true); });
  }

  function tryonTaskError(value) {
    if (!value) return "试衣任务失败。";
    if (typeof value === "string") return value;
    if (typeof value.message === "string") return value.message;
    if (typeof value.detail === "string") return value.detail;
    return "试衣任务失败。";
  }

  async function startTryOn(regenerate) {
    if (!state.currentOutfit) {
      toast("error", "还没有搭配", "先在星云里完成一套搭配，再发起试衣。");
      return;
    }
    var outfit = state.currentOutfit;
    var token = ++state.tryonToken;
    state.tryonReady = null;
    closeAIFloat();
    $(".mock-badge", $("#tryonModal")).style.display = "";
    openModal("tryonModal");
    renderTryonLoading("");
    var btn = $("#tryonBtn");
    btn.classList.add("is-loading");
    btn.disabled = true;
    $(".btn-label", btn).textContent = "试衣中…";

    try {
      var task = !regenerate && outfit.tryonTask && outfit.tryonTask.status !== "failed"
        ? outfit.tryonTask : await window.Api.createTryOn(outfit.id);
      if (token !== state.tryonToken) return;
      outfit.tryonTask = task;
      if (task.status === "failed") {
        throw new window.Api.ApiError(tryonTaskError(task.error), 502, "tryon_failed");
      }
      var latest = task;
      if (task.status !== "succeeded") {
        latest = await window.Api.pollTryOn(task.id, function (update) {
          if (token !== state.tryonToken) return;
          if (update.status === "processing") renderTryonLoading("正在合成");
        });
      }
      if (token !== state.tryonToken) return;
      outfit.tryonTask = latest;
      if (latest.status === "failed") {
        throw new window.Api.ApiError(tryonTaskError(latest.error), 502, "tryon_failed");
      }
      renderTryonResult(latest);
      toast("success", "试衣完成", "结果已生成，可关闭弹窗查看搭配。");
    } catch (err) {
      if (token !== state.tryonToken) return;
      renderTryonError(err);
      var fe = window.Api.friendlyError(err, { raw: true });
      toast("error", "试衣没有完成", fe.text);
    } finally {
      if (token === state.tryonToken) {
        updateTryonButton();
      }
    }
  }

  function openTryOn() {
    var outfit = state.currentOutfit;
    if (!outfit) return;
    if (window.Api.getMode() === "mock") {
      startTryOn(false);
    } else if (window.parent !== window && params.get("layout") === "full") {
      window.parent.postMessage({ type: "yishan:open-tryon", outfitId: outfit.id }, location.origin);
    } else {
      window.top.location.href = "/#memories?" + new URLSearchParams({ outfit: outfit.id }).toString();
    }
  }

  function syncTryOn(event) {
    if (event.origin !== location.origin || event.source !== window.parent) return;
    var message = event.data;
    var outfit = state.currentOutfit;
    if (!outfit || !message || message.outfitId !== outfit.id) return;
    if (message.type !== "yishan:tryon-updated" && message.type !== "yishan:write-story") return;
    window.Api.getOutfit(outfit.id).then(function (saved) {
      if (state.currentOutfit !== outfit) return;
      outfit.story = saved.story;
      outfit.tryonTask = saved.tryon_task;
      updateTryonButton();
      if (message.type === "yishan:write-story") openStoryInvite();
    }).catch(function (err) {
      toast("error", "试衣状态未更新", err.message, [{
        label: "重试",
        onClick: function () { syncTryOn(event); },
      }]);
    });
  }

  /* ------------------------------------------------------------
     接口状态 / 帮助
     ------------------------------------------------------------ */
  function updateApiPill() {
    var pill = $("#apiPill");
    var text = $("#apiPillText");
    var foot = $("#footMode");
    if (!pill) return;
    var mode = window.Api.getMode();
    pill.classList.remove("is-live", "is-loading");
    if (mode === "mock") {
      text.textContent = "离线演示";
      foot.textContent = "MOCK MODE";
    } else if (state.loading || state.failed) {
      text.textContent = state.loading ? "连接中" : "连接失败";
      pill.classList.toggle("is-loading", state.loading);
      foot.textContent = state.loading ? "正在连接" : "连接失败";
    } else if (window.Api.isDevice()) {
      pill.classList.add("is-live");
      text.textContent = "本机衣橱";
      foot.textContent = "仅此浏览器";
    } else {
      pill.classList.add("is-live");
      text.textContent = "实时接口";
      foot.textContent = "LIVE API";
    }
    var status = $("#helpStatus");
    if (status) {
      status.textContent = mode === "mock" ? "衣物和生成结果仅保留在本次演示。"
        : state.failed ? "衣橱接口连接失败，请在衣物列表重试。"
        : state.loading ? "正在读取衣橱。" : window.Api.isDevice() ? "当前穿搭只保存在此浏览器。" : "当前使用项目衣橱。";
    }
  }

  function bindShell() {
    $("#navNebula").addEventListener("click", function () {
      var outfit = state.currentOutfit;
      var core = window.Wardrobe.byId[state.lastCoreId] ||
        (outfit && window.Wardrobe.byId[outfit.coreId]) || state.clothes[0];
      if (core) openNebula(core, outfit && outfit.coreId === core.id ? {
        selectedIds: outfit.items.map(function (i) { return i.id; }),
        style: outfit.style,
      } : null);
    });
    $("#clothConfirm").addEventListener("click", function () {
      var item = window.Wardrobe.byId[state.detailClothId];
      closeModal("clothModal");
      if (!item) {
        toast("error", "没有找到这件衣物", "它可能已经不在衣橱里了。");
        return;
      }
      openNebula(item);
    });
    $("#apiPill").addEventListener("click", function () {
      toast(state.failed ? "error" : "info", $("#apiPillText").textContent, $("#helpStatus").textContent);
    });
    $("#helpBtn").addEventListener("click", function () { updateApiPill(); openModal("helpModal"); });
    document.addEventListener("click", function (e) {
      var closer = e.target.closest ? e.target.closest("[data-close]") : null;
      if (!closer) return;
      var map = {
        tryon: "tryonModal",
        cloth: "clothModal",
        help: "helpModal",
        storyInvite: "storyInviteModal",
        storyCard: "storyCardModal",
      };
      var id = map[closer.getAttribute("data-close")];
      if (id) closeModal(id);
    });
    $("#tryonBtn").addEventListener("click", openTryOn);
    $("#clearOutfitBtn").addEventListener("click", clearCurrentOutfit);
    $("#aiFloatClose").addEventListener("click", closeAIFloat);
    $("#aiFloatBody").addEventListener("click", function (e) {
      var apply = e.target.closest("[data-ai-apply]");
      if (apply) { applyAIScheme(parseInt(apply.getAttribute("data-ai-apply"), 10)); return; }
      var retry = e.target.closest("[data-ai-retry]");
      if (retry) { loadAISuggestions(true); }
    });
    $("#storyHint").addEventListener("input", updateStoryCount);
    $("#storyGenerate").addEventListener("click", generateStoryCard);
    $("#storySkip").addEventListener("click", function () {
      closeModal("storyInviteModal");
      toast("info", "已跳过故事卡片", "这次试衣与搭配都已保留，可以关闭弹窗查看。");
    });
    $("#editOutfitBtn").addEventListener("click", function () {
      if (!state.currentOutfit) return;
      var items = state.currentOutfit.items.map(function (item) { return window.Wardrobe.byId[item.id]; }).filter(Boolean);
      if (!items.length) {
        toast("info", "这套穿搭的衣物已移出衣橱", "历史记录仍可在穿搭记忆查看。");
        return;
      }
      var core = items[0];
      openNebula(core, {
        selectedIds: items.map(function (item) { return item.id; }),
        style: state.currentOutfit.style,
      });
    });
    $("#filterChips").addEventListener("click", function (e) {
      if (state.loading || state.failed) return;
      var btn = e.target.closest("button[data-filter]");
      if (!btn) return;
      state.filter = btn.getAttribute("data-filter");
      renderFilters();
      renderClothes();
    });
    $("#wardrobeGrid").addEventListener("pointerdown", function (e) {
      var card = e.target.closest(".cloth-card");
      if (card) beginHold(card, e);
    });
    $("#wardrobeGrid").addEventListener("pointerup", endHold);
    $("#wardrobeGrid").addEventListener("pointercancel", clearHold);
    $("#wardrobeGrid").addEventListener("pointerleave", clearHold);
    $("#wardrobeGrid").addEventListener("pointermove", moveHold);
    $("#wardrobeGrid").addEventListener("contextmenu", function (e) {
      if (e.target.closest(".cloth-card")) e.preventDefault();
    });
    $("#wardrobeGrid").addEventListener("keydown", function (e) {
      if (e.key !== "Enter" && e.key !== " ") return;
      var card = e.target.closest(".cloth-card");
      if (!card) return;
      e.preventDefault();
      if (e.shiftKey) {
        var item = window.Wardrobe.byId[card.getAttribute("data-id")];
        if (item) openNebula(item);
      } else {
        openClothDetail(card.getAttribute("data-id"));
      }
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") {
        if ($("#aiFloat").classList.contains("is-open")) {
          closeAIFloat();
          e.preventDefault();
          e.stopImmediatePropagation();
          return;
        }
        if ($("#clothModal").classList.contains("is-open")) { closeModal("clothModal"); return; }
        if ($("#storyCardModal").classList.contains("is-open")) { closeModal("storyCardModal"); return; }
        if ($("#storyInviteModal").classList.contains("is-open")) { closeModal("storyInviteModal"); return; }
        if ($("#helpModal").classList.contains("is-open")) closeModal("helpModal");
        else if ($("#tryonModal").classList.contains("is-open")) closeModal("tryonModal");
      }
      if ((e.key === "f" || e.key === "F") && !e.metaKey && !e.ctrlKey && !e.altKey) {
        var tag = (e.target.tagName || "").toLowerCase();
        if (tag === "input" || tag === "textarea") return;
        window.Api.armFailure();
        toast("info", "已布置一次失败", "下一次接口调用会返回错误，用来查看异常提示与重试。");
      }
    });
    window.addEventListener("resize", function () {
      clearTimeout(bindShell._t);
      bindShell._t = setTimeout(paintAllStars, 260);
    });
    window.addEventListener("pageshow", function (event) {
      if (event.persisted) loadClothes();
    });
  }

  /* ------------------------------------------------------------
     启动
     ------------------------------------------------------------ */
  function boot() {
    document.body.classList.toggle("is-embedded", window.parent !== window && params.get("layout") !== "full");
    paintAllStars();
    bindShell();
    window.addEventListener("message", syncTryOn);
    if (window.Nebula && window.Nebula.init) {
      window.Nebula.init({
        onApply: applyDraft,
        onAI: openAIFloat,
        onClose: function (closed) {
          closeAIFloat();
          if (closed && state.currentOutfit && window.Api.getMode() === "live") updateRoute({ view: "preview" });
        },
        onEdit: function (item) { openNebula(item); },
      });
    }
    loadClothes();
  }

  window.UI = { toast: toast, openModal: openModal, closeModal: closeModal, esc: esc };
  window.App = {
    state: state,
    applyDraft: applyDraft,
    applyDraftFromNebula: applyDraft,
    renderPreview: renderPreview,
    openClothDetail: openClothDetail,
    clearCurrentOutfit: clearCurrentOutfit,
    openAIFloat: openAIFloat,
    toast: toast,
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
