/* ============================================================
   星云交互视图
   两层节点：L1 属性 / L2 衣物
   AI 建议在星云内单独浮窗，采纳后加入选择
   ============================================================ */
(function () {
  "use strict";

  var svgCheck = '<svg viewBox="0 0 12 12" fill="none"><path d="M2.2 6.3 4.8 8.8 9.8 3.4" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var STYLE_OPTIONS = ["星云漫游", "通勤极简", "周末松弛"];

  var state = {
    inited: false,
    opts: {},
    open: false,
    core: null,
    selected: [],
    // 每件核心单品各自记住上一次的节点选择，关闭再进入不会丢
    selectedByCore: {},
    attr: "color_group",
    style: "星云漫游",
    history: [],
    pos: {},
    zoom: 1,
    fitZoom: 1,
    panX: 0,
    panY: 0,
    pointers: {},
    pinch: null,
    nodePress: null,
    panDrag: null,
    suppressTap: false,
    applying: false,
    returnFocus: null,
    linkRaf: 0,
  };

  var els = {};

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function rad(deg) { return (deg * Math.PI) / 180; }
  function selectedItems() {
    return state.selected.map(function (id) { return window.Wardrobe.byId[id]; }).filter(Boolean);
  }
  function getSelection() {
    var items = state.core ? [state.core].concat(selectedItems()) : [];
    return {
      core: state.core,
      items: items,
      ids: items.map(function (item) { return item.id; }),
      style: state.style,
    };
  }
  function adoptItems(ids) {
    if (!state.open || state.applying) return [];
    var added = [];
    (ids || []).forEach(function (id) {
      if (!id || id === state.core.id || state.selected.indexOf(id) >= 0) return;
      if (!window.Wardrobe.byId[id]) return;
      if (added.length >= 4) return;
      added.push(id);
    });
    if (!added.length) return [];
    pushHistory();
    state.selected = state.selected.concat(added);
    renderAll();
    return added;
  }
  function attrDef(key) {
    var list = window.Wardrobe.attrs;
    for (var i = 0; i < list.length; i++) if (list[i].key === key) return list[i];
    return list[0];
  }
  function paletteStyle(item) {
    var p = (item && item.palette) || {};
    return "--pl:" + (p.light || "#f6f0e3") + ";--pd:" + (p.deep || "#ded2bd");
  }
  function nodeKey(type, id) { return type + ":" + id; }
  function posOf(key, baseX, baseY) {
    var off = state.pos[key];
    return { x: baseX + (off ? off.dx : 0), y: baseY + (off ? off.dy : 0) };
  }
  function stylePair(key, x, y) {
    return "--x:" + x.toFixed(1) + "px;--y:" + y.toFixed(1) + "px";
  }

  /* ------------------------------------------------------------
     布局
     ------------------------------------------------------------ */
  function attrPos(def) {
    var key = nodeKey("attr", def.key);
    var baseX = Math.cos(rad(def.angle)) * 330;
    var baseY = Math.sin(rad(def.angle)) * 250;
    return posOf(key, baseX, baseY);
  }

  function itemsLayout() {
    var def = attrDef(state.attr);
    var list = window.Wardrobe.recommendForAttr(state.core, state.attr, 4, selectedItems());
    var spread = list.length >= 4 ? [-36, -12, 12, 36] :
      list.length === 3 ? [-26, 0, 26] :
      list.length === 2 ? [-15, 15] : [0];
    return list.map(function (item, i) {
      var angle = def.angle + spread[i % spread.length];
      var baseX = Math.cos(rad(angle)) * 520;
      var baseY = Math.sin(rad(angle)) * 390;
      var key = nodeKey("item", item.id);
      var p = posOf(key, baseX, baseY);
      return { item: item, key: key, x: p.x, y: p.y, angle: angle };
    });
  }

  /* ------------------------------------------------------------
     渲染：节点
     ------------------------------------------------------------ */
  function coreMarkup() {
    var core = state.core;
    var p = posOf("core", 0, 0);
    return '<div class="node node-core" data-key="core" tabindex="0" role="button" aria-label="核心单品 ' + esc(core.name) + '" style="' + stylePair("core", p.x, p.y) + '">' +
      '<div class="core-halo"></div><div class="core-ring"></div>' +
      '<div class="core-card">' +
        '<span class="core-badge">CORE · 核心</span>' +
        '<div class="core-img" style="' + paletteStyle(core) + '"><img src="' + esc(core.image_url) + '" alt="' + esc(core.name) + '" draggable="false"/></div>' +
        '<p class="core-name">' + esc(core.name) + "</p>" +
        '<p class="core-sub">' + esc(window.Wardrobe.categoryText(core)) + " · " + esc(core.color) + " · 核心单品</p>" +
        '<div class="core-glowline"></div>' +
      "</div>" +
    "</div>";
  }

  function attrMarkup(def) {
    var defs = window.Wardrobe.attrs;
    var p = attrPos(def);
    var active = state.attr === def.key;
    var count = window.Wardrobe.recommendForAttr(state.core, def.key, 4, selectedItems()).length;
    var value = window.Wardrobe.attrValue(state.core, def.key);
    var small = active ? value + " · " + count + " 件" : def.sub;
    return '<div class="node node-attr' + (active ? " is-active" : "") + '" data-key="' + nodeKey("attr", def.key) + '" tabindex="0" role="button" ' +
      'aria-label="' + esc(def.label) + "属性" + (active ? "，已选中" : "") + '" ' +
      'style="' + stylePair(nodeKey("attr", def.key), p.x, p.y) + ";--tone:" + def.tone + ";--soft:" + def.soft + '">' +
      '<div class="attr-card">' +
        '<span class="attr-glyph">' + def.glyph + "</span>" +
        '<span class="attr-text"><b>' + def.label + "</b><small>" + esc(small) + "</small></span>" +
        '<span class="attr-check">' + svgCheck + "</span>" +
      "</div>" +
      '<span class="level-tag">L1 · 属性</span>' +
    "</div>";
  }

  function itemMarkup(row, index) {
    var item = row.item;
    var selected = state.selected.indexOf(item.id) >= 0;
    var rel = window.Wardrobe.relationText(state.core, item);
    return '<div class="node node-item' + (selected ? " is-selected" : "") + '" data-key="' + row.key + '" data-id="' + esc(item.id) + '" tabindex="0" role="button" ' +
      'aria-label="衣物 ' + esc(item.name) + (selected ? "，已加入搭配" : "，未加入") + '" ' +
      'style="' + stylePair(row.key, row.x, row.y) + '">' +
      '<div class="item-orb" style="' + paletteStyle(item) + '">' +
        '<img src="' + esc(item.image_url) + '" alt="' + esc(item.name) + '" draggable="false"/>' +
        '<span class="item-check">' + svgCheck + "</span>" +
      "</div>" +
      '<div class="item-name">' + esc(item.name) + "</div>" +
      '<span class="item-rel">' + esc(rel) + "</span>" +
      '<span class="level-tag">L2 · 衣物</span>' +
    "</div>";
  }

  function emptyItemsMarkup() {
    var def = attrDef(state.attr);
    var angle = def.angle;
    var p = posOf("items:empty", Math.cos(rad(angle)) * 360, Math.sin(rad(angle)) * 300);
    return '<div class="node node-item" data-key="items:empty" tabindex="0" role="button" style="' + stylePair("items:empty", p.x, p.y) + ';opacity:.85">' +
      '<div class="item-orb" style="--pl:#f7f4ec;--pd:#e3dccb"><span style="font-family:var(--serif);font-size:20px;color:#b3a88f">✦</span></div>' +
      '<div class="item-name">这个属性下暂无同频单品</div>' +
      '<span class="item-rel">换一个属性试试</span>' +
    "</div>";
  }


  function renderNodes() {
    if (!els.nodes || !state.core) return;
    var html = coreMarkup();
    window.Wardrobe.attrs.forEach(function (def) {
      if (def.key === state.attr) return;
      html += attrMarkup(def);
    });
    // active attr drawn last for emphasis
    html += attrMarkup(attrDef(state.attr));

    var rows = itemsLayout();
    if (rows.length) html += rows.map(itemMarkup).join("");
    else html += emptyItemsMarkup();

    els.nodes.innerHTML = html;
  }

  /* ------------------------------------------------------------
     渲染：连接线
     ------------------------------------------------------------ */
  function curve(x1, y1, x2, y2, bend) {
    var mx = (x1 + x2) / 2;
    var my = (y1 + y2) / 2;
    var dx = x2 - x1;
    var dy = y2 - y1;
    var len = Math.sqrt(dx * dx + dy * dy) || 1;
    var nx = -dy / len;
    var ny = dx / len;
    var k = len * (bend == null ? 0.1 : bend);
    var cx = mx + nx * k;
    var cy = my + ny * k;
    return "M" + x1.toFixed(1) + " " + y1.toFixed(1) + " Q" + cx.toFixed(1) + " " + cy.toFixed(1) + " " + x2.toFixed(1) + " " + y2.toFixed(1);
  }

  function linkMarkup(d, color, width, dash, opacity) {
    return '<path class="link halo" d="' + d + '" stroke="' + color + '" stroke-width="' + (width * 5) + '" opacity="' + (opacity * 0.5) + '"></path>' +
      '<path class="link" d="' + d + '" stroke="' + color + '" stroke-width="' + width + '" opacity="' + opacity + '"' +
      (dash ? ' stroke-dasharray="' + dash + '"' : ' class="link solid"') + "></path>";
  }

  function renderLinks() {
    if (!els.links || !state.core) return;
    var out = [];
    var core = posOf("core", 0, 0);
    var defs = window.Wardrobe.attrs;
    defs.forEach(function (def) {
      var p = attrPos(def);
      var d = Math.atan2(p.y - core.y, p.x - core.x);
      var sx = core.x + Math.cos(d) * 82;
      var sy = core.y + Math.sin(d) * 90;
      var ex = p.x - Math.cos(d) * 62;
      var ey = p.y - Math.sin(d) * 30;
      out.push(linkMarkup(curve(sx, sy, ex, ey, 0.06), def.tone, 1.4, "3 7", state.attr === def.key ? 0.92 : 0.36));
    });
    var rows = itemsLayout();
    var activeDef = attrDef(state.attr);
    var active = attrPos(activeDef);
    rows.forEach(function (row) {
      var d = Math.atan2(row.y - active.y, row.x - active.x);
      var sx = active.x + Math.cos(d) * 74;
      var sy = active.y + Math.sin(d) * 34;
      out.push(linkMarkup(curve(sx, sy, row.x, row.y - 22, 0.1), activeDef.tone, 1.3, "2 6", state.selected.indexOf(row.item.id) >= 0 ? 0.95 : 0.68));
    });
    els.links.innerHTML = out.join("");
  }

  function scheduleLinks() {
    if (state.linkRaf) return;
    state.linkRaf = requestAnimationFrame(function () {
      state.linkRaf = 0;
      renderLinks();
    });
  }

  /* ------------------------------------------------------------
     渲染：右侧选择面板 / 工具栏
     ------------------------------------------------------------ */
  function renderSelection() {
    var items = selectedItems();
    var rows = [state.core].concat(items);
    els.spCount.textContent = rows.length + " 件";
    els.nebulaCount.textContent = "已选 " + rows.length + " 件";

    var html = rows.map(function (item) {
      var core = item.id === state.core.id;
      return '<div class="sp-row' + (core ? " is-core" : "") + '" data-id="' + esc(item.id) + '">' +
        '<span class="sp-thumb" style="' + paletteStyle(item) + '"><img src="' + esc(item.image_url) + '" alt=""/></span>' +
        '<div class="sp-text"><strong>' + esc(item.name) + "</strong><span>" +
          (core ? "核心单品 · 始终保留" : esc(window.Wardrobe.relationText(state.core, item))) +
        "</span></div>" +
        (core ? '<span class="sp-core">CORE</span>' : '<button class="sp-remove" type="button" data-remove="' + esc(item.id) + '" aria-label="移出搭配">×</button>') +
      "</div>";
    }).join("");

    if (!items.length) {
      html += '<div class="sp-empty">点击 L2 衣物节点加入搭配<br/>至少再加入一件，才能应用这套搭配</div>';
    }
    els.spList.innerHTML = html;

    els.undoBtn.disabled = !state.history.length || state.applying;
    els.clearBtn.disabled = !items.length || state.applying;
    els.applyBtn.disabled = !items.length || state.applying;

    els.spNote.textContent = items.length
      ? "本次搭配共 " + rows.length + " 件，应用后同步到右侧预览。"
      : "核心单品会始终保留，至少再加入一件。";
  }

  function renderAll() {
    renderNodes();
    renderLinks();
    renderSelection();
  }

  /* ------------------------------------------------------------
     操作
     ------------------------------------------------------------ */
  function pushHistory() {
    state.history.push({
      selected: state.selected.slice(),
      attr: state.attr,
      style: state.style,
    });
    if (state.history.length > 30) state.history.shift();
  }

  function selectAttr(key) {
    if (state.applying) return;
    if (state.attr === key) {
      window.UI.toast("info", "已在「" + attrDef(key).label + "」筛选", "点击其他 L1 属性可以切换筛选维度。");
      return;
    }
    pushHistory();
    state.attr = key;
    renderAll();
    computeFit(true);
    hideTip();
  }

  function toggleItem(id) {
    if (state.applying) return;
    var idx = state.selected.indexOf(id);
    if (idx >= 0) {
      pushHistory();
      state.selected.splice(idx, 1);
      window.UI.toast("info", "已移出搭配", "可以撤销，或重新点击该衣物。");
    } else {
      pushHistory();
      state.selected.push(id);
      var item = window.Wardrobe.byId[id];
      if (item) window.UI.toast("success", "已加入「" + item.name + "」", "继续挑选，或换一个属性看看。");
    }
    renderAll();
  }

  function removeItem(id) {
    var idx = state.selected.indexOf(id);
    if (idx < 0) return;
    pushHistory();
    state.selected.splice(idx, 1);
    renderAll();
  }

  function undo() {
    if (!state.history.length || state.applying) return;
    var snap = state.history.pop();
    state.selected = snap.selected.slice();
    state.attr = snap.attr;
    state.style = snap.style;
    renderAll();
    window.UI.toast("info", "已撤销一步", "可以继续调整星云。");
  }

  function clearAll() {
    if (!state.selected.length || state.applying) return;
    pushHistory();
    state.selected = [];
    renderAll();
    window.UI.toast("info", "已清空节点选择", "核心单品保留在星云中心。");
  }

  async function apply() {
    if (state.applying) return;
    var items = [state.core].concat(selectedItems());
    if (items.length < 2) {
      window.UI.toast("error", "还差一件", "至少选择两件衣物（含核心单品）才能应用搭配。");
      return;
    }
    state.applying = true;
    els.applyBtn.classList.add("is-loading");
    els.applyBtn.disabled = true;
    els.undoBtn.disabled = true;
    els.clearBtn.disabled = true;
    try {
      var ok = await state.opts.onApply({
        core: state.core,
        items: items,
        style: state.style,
        tags: window.Wardrobe.moodOf(items),
      });
      if (ok) {
        state.applying = false;
        close();
      }
    } catch (err) {
      window.UI.toast("error", "应用没有完成", window.Api.friendlyError(err).text);
    } finally {
      state.applying = false;
      els.applyBtn.classList.remove("is-loading");
      renderSelection();
    }
  }

  function activateNode(el) {
    if (!el || !state.open) return;
    var key = el.getAttribute("data-key") || "";
    var parts = key.split(":");
    var type = parts[0];
    if (type === "attr") return selectAttr(parts[1]);
    if (type === "item") {
      if (parts[1] === "empty") return;
      return toggleItem(parts[1]);
    }
    if (type === "core") {
      window.UI.toast("info", state.core.name, window.Wardrobe.relationText(state.core, state.core) + " · " + state.core.note);
    }
  }

  function removeFromPanel(id) {
    removeItem(id);
  }

  /* ------------------------------------------------------------
     视图变换
     ------------------------------------------------------------ */
  function applyTransform() {
    if (!els.world) return;
    els.world.style.setProperty("--pan-x", state.panX.toFixed(1) + "px");
    els.world.style.setProperty("--pan-y", state.panY.toFixed(1) + "px");
    els.world.style.setProperty("--zoom", state.zoom.toFixed(3));
    if (els.zoomLabel) els.zoomLabel.textContent = Math.round((state.zoom / state.fitZoom) * 100) + "%";
  }

  function contentBounds() {
    var minX = -82, maxX = 82, minY = -100, maxY = 100;
    function add(x, y, hw, hh) {
      minX = Math.min(minX, x - hw);
      maxX = Math.max(maxX, x + hw);
      minY = Math.min(minY, y - hh);
      maxY = Math.max(maxY, y + hh);
    }
    window.Wardrobe.attrs.forEach(function (def) {
      var p = attrPos(def);
      add(p.x, p.y, 76, 34);
    });
    itemsLayout().forEach(function (row) {
      add(row.x, row.y, 64, 82);
    });
    return { minX: minX, maxX: maxX, minY: minY, maxY: maxY };
  }

  function fitMetrics() {
    var W = window.innerWidth;
    var H = window.innerHeight;
    var legend = els.legend;
    var panel = els.panel;
    var legendVisible = legend && window.getComputedStyle(legend).display !== "none";
    var panelVisible = panel && window.getComputedStyle(panel).display !== "none";
    var padL = 24;
    var padR = 24;
    if (legendVisible) {
      var lr = legend.getBoundingClientRect();
      padL = Math.max(padL, lr.right + 30);
    }
    if (panelVisible) {
      var pr = panel.getBoundingClientRect();
      padR = Math.max(padR, W - pr.left + 30);
    }
    return {
      W: W,
      H: H,
      padL: padL,
      padR: padR,
      availW: Math.max(340, W - padL - padR),
      availH: Math.max(320, H - 108 - 100)
    };
  }

  // 以八个属性中占地最大的一个为准，避免切换 L1 时整片星云忽大忽小。
  function globalFitZoom(m) {
    var keep = state.attr;
    var best = 1.06;
    window.Wardrobe.attrs.forEach(function (def) {
      state.attr = def.key;
      var b = contentBounds();
      var bw = b.maxX - b.minX;
      var bh = b.maxY - b.minY;
      best = Math.min(best, m.availW / (bw + 40), m.availH / (bh + 18));
    });
    state.attr = keep;
    return Math.max(0.56, best);
  }

  function computeFit(keepZoom) {
    var m = fitMetrics();
    var b = contentBounds();
    if (!keepZoom) {
      state.fitZoom = globalFitZoom(m);
      state.zoom = state.fitZoom;
    }
    var targetX = m.padL + m.availW / 2;
    var targetY = 108 + m.availH / 2;
    state.panX = targetX - m.W * 0.47 - ((b.minX + b.maxX) / 2) * state.zoom;
    state.panY = targetY - m.H * 0.47 - ((b.minY + b.maxY) / 2) * state.zoom;
    applyTransform();
  }

  function zoomAt(nextZoom, sx, sy) {
    var min = state.fitZoom * 0.62;
    var max = state.fitZoom * 1.8;
    var z = clamp(nextZoom, min, max);
    var W = window.innerWidth;
    var H = window.innerHeight;
    var cx = W * 0.47;
    var cy = H * 0.47;
    var px = (sx - cx - state.panX) / state.zoom;
    var py = (sy - cy - state.panY) / state.zoom;
    state.zoom = z;
    state.panX = sx - cx - px * z;
    state.panY = sy - cy - py * z;
    applyTransform();
  }

  function resetView() {
    computeFit();
    window.UI.toast("info", "视图已重置", "星云回到初始位置与比例。");
  }

  function screenCenter() { return { x: window.innerWidth / 2, y: window.innerHeight / 2 }; }

  /* ------------------------------------------------------------
     拖拽 / 平移 / 缩放
     ------------------------------------------------------------ */
  function onPointerDown(e) {
    if (!state.open) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    state.pointers[e.pointerId] = { x: e.clientX, y: e.clientY };

    var node = e.target.closest ? e.target.closest(".node") : null;
    var isTouch = e.pointerType === "touch";

    if (isTouch && Object.keys(state.pointers).length === 2) {
      startPinch();
      return;
    }
    if (state.pinch) return;

    if (node) {
      state.nodePress = {
        el: node,
        key: node.getAttribute("data-key"),
        startX: e.clientX,
        startY: e.clientY,
        moved: false,
        pointerId: e.pointerId,
      };
      hideTip();
    } else {
      state.panDrag = {
        startX: e.clientX,
        startY: e.clientY,
        panX: state.panX,
        panY: state.panY,
        moved: false,
        pointerId: e.pointerId,
      };
      els.stage.classList.add("is-panning");
    }
    if (isTouch && e.cancelable) e.preventDefault();
  }

  function startPinch() {
    var ids = Object.keys(state.pointers);
    var a = state.pointers[ids[0]];
    var b = state.pointers[ids[1]];
    var mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    var dist = Math.hypot(a.x - b.x, a.y - b.y) || 1;
    var W = window.innerWidth;
    var H = window.innerHeight;
    var cx = W * 0.47;
    var cy = H * 0.47;
    state.pinch = {
      dist: dist,
      mid: mid,
      zoom: state.zoom,
      panX: state.panX,
      panY: state.panY,
      px: (mid.x - cx - state.panX) / state.zoom,
      py: (mid.y - cy - state.panY) / state.zoom,
    };
    state.nodePress = null;
    state.panDrag = null;
    state.suppressTap = true;
    els.stage.classList.remove("is-panning");
    hideTip();
  }

  function onPointerMove(e) {
    if (!state.open) return;
    if (state.pointers[e.pointerId]) {
      state.pointers[e.pointerId] = { x: e.clientX, y: e.clientY };
    }

    if (state.pinch) {
      var ids = Object.keys(state.pointers);
      if (ids.length < 2) return;
      var a = state.pointers[ids[0]];
      var b = state.pointers[ids[1]];
      var mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      var dist = Math.hypot(a.x - b.x, a.y - b.y) || 1;
      var min = state.fitZoom * 0.62;
      var max = state.fitZoom * 1.8;
      var z = clamp(state.pinch.zoom * (dist / state.pinch.dist), min, max);
      var W = window.innerWidth;
      var H = window.innerHeight;
      var cx = W * 0.47;
      var cy = H * 0.47;
      state.zoom = z;
      state.panX = mid.x - cx - state.pinch.px * z;
      state.panY = mid.y - cy - state.pinch.py * z;
      applyTransform();
      return;
    }

    if (state.nodePress) {
      var press = state.nodePress;
      var ddx = e.clientX - press.startX;
      var ddy = e.clientY - press.startY;
      if (!press.moved && Math.abs(ddx) + Math.abs(ddy) > 6) {
        press.moved = true;
        hideTip();
      }
      return;
    }

    if (state.panDrag) {
      var pd = state.panDrag;
      var pdx = e.clientX - pd.startX;
      var pdy = e.clientY - pd.startY;
      if (!pd.moved && Math.abs(pdx) + Math.abs(pdy) > 4) pd.moved = true;
      if (pd.moved) {
        state.panX = pd.panX + pdx;
        state.panY = pd.panY + pdy;
        applyTransform();
      }
    }
  }

  function onPointerUp(e) {
    if (!state.open) return;
    var pointerCount = Object.keys(state.pointers).length;
    delete state.pointers[e.pointerId];

    if (state.pinch) {
      if (pointerCount <= 2) {
        state.pinch = null;
        state.suppressTap = true;
        setTimeout(function () { state.suppressTap = false; }, 180);
      }
      return;
    }

    if (state.nodePress) {
      var press = state.nodePress;
      state.nodePress = null;
      if (!press.moved && !state.suppressTap) activateNode(press.el);
      state.suppressTap = false;
      return;
    }

    if (state.panDrag) {
      var pd = state.panDrag;
      state.panDrag = null;
      els.stage.classList.remove("is-panning");
      if (!pd.moved && Math.abs(e.clientX - pd.startX) < 6 && Math.abs(e.clientY - pd.startY) < 6) {
        close();
      }
    }
  }


  function onWheel(e) {
    if (!state.open) return;
    e.preventDefault();
    var factor = e.deltaY < 0 ? 1.11 : 0.9;
    zoomAt(state.zoom * factor, e.clientX, e.clientY);
    hideTip();
  }

  /* ------------------------------------------------------------
     Tooltip
     ------------------------------------------------------------ */
  function tipContent(key) {
    var parts = key.split(":");
    var type = parts[0];
    if (type === "core") {
      var c = state.core;
      return {
        title: c.name,
        sub: "CORE · 核心单品",
        desc: c.note || "这套搭配的起点。",
        tags: [window.Wardrobe.categoryText(c), c.color, c.material, c.fit],
        hint: "点击空白处收起星云 · 滚轮缩放",
      };
    }
    if (type === "attr") {
      var def = attrDef(parts[1]);
      var count = window.Wardrobe.recommendForAttr(state.core, def.key, 4, selectedItems()).length;
      return {
        title: "L1 · " + def.label,
        sub: "属性节点",
        desc: "核心单品的" + def.label + "是「" + window.Wardrobe.attrValue(state.core, def.key) + "」。" + def.hint + "，当前有 " + count + " 件同频单品。",
        tags: [def.sub, count + " 件"],
        hint: "点击切换筛选维度",
      };
    }
    if (type === "item") {
      if (parts[1] === "empty") {
        return { title: "暂无同频单品", sub: "L2 · 衣物节点", desc: "换一个 L1 属性，看看其他维度的同频单品。", tags: [], hint: "" };
      }
      var item = window.Wardrobe.byId[parts[1]];
      if (!item) return null;
      var selected = state.selected.indexOf(item.id) >= 0;
      return {
        title: item.name,
        sub: "L2 · 衣物节点",
        desc: item.note || "与核心单品同频的单品。",
        tags: [window.Wardrobe.relationText(state.core, item), item.color, item.material],
        hint: selected ? "点击移出搭配" : "点击加入搭配",
      };
    }
    return null;
  }

  function showTip(nodeEl) {
    if (!state.open) return;
    if (window.matchMedia && window.matchMedia("(pointer: coarse)").matches) return;
    var data = tipContent(nodeEl.getAttribute("data-key"));
    if (!data) return;
    els.tooltip.innerHTML = "<h4>" + esc(data.title) + "</h4>" +
      '<div class="tt-sub">' + esc(data.sub) + "</div>" +
      "<p>" + esc(data.desc) + "</p>" +
      (data.tags && data.tags.length ? '<div class="tt-tags">' + data.tags.map(function (t) { return "<span>" + esc(t) + "</span>"; }).join("") + "</div>" : "") +
      (data.hint ? '<div class="tt-hint">' + esc(data.hint) + "</div>" : "");
    els.tooltip.classList.add("is-visible");
    els.tooltip.setAttribute("aria-hidden", "false");

    var r = nodeEl.getBoundingClientRect();
    var tw = els.tooltip.offsetWidth;
    var th = els.tooltip.offsetHeight;
    var left = r.right + 14;
    if (left + tw > window.innerWidth - 16) left = r.left - tw - 14;
    if (left < 12) left = 12;
    var top = r.top + r.height / 2 - th / 2;
    top = clamp(top, 84, window.innerHeight - th - 16);
    els.tooltip.style.left = Math.round(left) + "px";
    els.tooltip.style.top = Math.round(top) + "px";
  }

  function hideTip() {
    if (!els.tooltip) return;
    els.tooltip.classList.remove("is-visible");
    els.tooltip.setAttribute("aria-hidden", "true");
  }

  /* ------------------------------------------------------------
     打开 / 关闭
     ------------------------------------------------------------ */
  function open(core, preset) {
    if (!core) return;
    if (!state.inited) init({});
    if (state.open) return;
    state.core = core;
    // 没有携带搭配时，恢复这件单品上次的选择；有 preset 时仍按 preset 初始化
    var remembered = !preset && state.selectedByCore[core.id];
    state.selected = remembered ? remembered.slice() : [];
    if (preset && preset.selectedIds) {
      preset.selectedIds.forEach(function (id) {
        if (id !== core.id && state.selected.indexOf(id) < 0 && window.Wardrobe.byId[id]) state.selected.push(id);
      });
    }
    state.attr = "color_group";
    state.style = preset && STYLE_OPTIONS.indexOf(preset.style) >= 0 ? preset.style : "星云漫游";
    state.history = [];
    state.pos = {};
    state.nodePress = null;
    state.applying = false;
    if (state.opts && typeof state.opts.onClose === "function") state.opts.onClose();
    state.open = true;
    state.returnFocus = document.activeElement;
    hideTip();

    els.nebula.classList.add("is-open");
    els.nebula.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
    els.applyBtn.classList.remove("is-loading");
    els.nebulaSub.textContent = "以「" + core.name + "」为核心";
    els.spList.scrollTop = 0;

    renderAll();
    computeFit();

    setTimeout(function () {
      if (els.back) els.back.focus();
    }, 80);
  }

  function close() {
    if (!state.open || state.applying) return;
    state.open = false;
    // 关闭前把这次的选择记到当前核心名下
    if (state.core) state.selectedByCore[state.core.id] = state.selected.slice();
    state.history = [];
    state.nodePress = null;
    state.panDrag = null;
    state.pinch = null;
    state.pointers = {};
    hideTip();
    els.nebula.classList.remove("is-open");
    els.nebula.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
    els.stage.classList.remove("is-panning");
    if (state.opts && typeof state.opts.onClose === "function") state.opts.onClose();
    if (state.returnFocus && state.returnFocus.focus) {
      try { state.returnFocus.focus(); } catch (e) {}
    }
  }

  /* ------------------------------------------------------------
     事件绑定
     ------------------------------------------------------------ */
  function bind() {
    els.back.addEventListener("click", close);
    els.close.addEventListener("click", close);
    els.undoBtn.addEventListener("click", undo);
    els.clearBtn.addEventListener("click", clearAll);
    if (els.aiBtn) els.aiBtn.addEventListener("click", function () {
      if (state.opts && typeof state.opts.onAI === "function") state.opts.onAI();
    });
    els.applyBtn.addEventListener("click", apply);
    els.spList.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-remove]");
      if (btn) removeFromPanel(btn.getAttribute("data-remove"));
    });

    els.stage.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove, { passive: false });
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);
    els.stage.addEventListener("wheel", onWheel, { passive: false });

    els.zoomIn.addEventListener("click", function () {
      var c = screenCenter();
      zoomAt(state.zoom * 1.16, c.x, c.y);
    });
    els.zoomOut.addEventListener("click", function () {
      var c = screenCenter();
      zoomAt(state.zoom * 0.86, c.x, c.y);
    });
    els.zoomReset.addEventListener("click", resetView);

    els.nodes.addEventListener("mouseover", function (e) {
      var node = e.target.closest ? e.target.closest(".node") : null;
      if (node && !node.contains(e.relatedTarget)) showTip(node);
    });
    els.nodes.addEventListener("mouseout", function (e) {
      var node = e.target.closest ? e.target.closest(".node") : null;
      if (node && !node.contains(e.relatedTarget)) hideTip();
    });
    els.nodes.addEventListener("focusin", function (e) {
      var node = e.target.closest ? e.target.closest(".node") : null;
      if (node) showTip(node);
    });
    els.nodes.addEventListener("focusout", hideTip);
    els.nodes.addEventListener("keydown", function (e) {
      if (e.key !== "Enter" && e.key !== " ") return;
      var node = e.target.closest ? e.target.closest(".node") : null;
      if (!node) return;
      e.preventDefault();
      hideTip();
      activateNode(node);
    });

    window.addEventListener("resize", function () {
      if (!state.open) return;
      clearTimeout(bind._resize);
      bind._resize = setTimeout(function () {
        if (!state.open) return;
        computeFit();
      }, 220);
    });

    document.addEventListener("keydown", function (e) {
      if (!state.open) return;
      if (e.key === "Escape") {
        if (document.querySelector(".modal.is-open")) return;
        close();
      }
    });

    document.addEventListener("visibilitychange", function () {
      if (document.hidden) hideTip();
    });
  }

  /* ------------------------------------------------------------
     初始化
     ------------------------------------------------------------ */
  function init(opts) {
    if (state.inited) {
      if (opts) state.opts = opts;
      return;
    }
    state.opts = opts || {};
    els.nebula = $("nebula");
    els.stage = $("nebulaStage");
    els.world = $("nebulaWorld");
    els.nodes = $("nebulaNodes");
    els.links = $("nebulaLinks");
    els.legend = $("legend");
    els.panel = $("selectionPanel");
    els.spList = $("selectionList");
    els.spCount = $("spCount");
    els.spNote = $("spNote");
    els.nebulaCount = $("nebulaCount");
    els.nebulaSub = $("nebulaSub");
    els.undoBtn = $("undoBtn");
    els.clearBtn = $("clearBtn");
    els.aiBtn = $("aiBtn");
    els.applyBtn = $("applyBtn");
    els.zoomIn = $("zoomIn");
    els.zoomOut = $("zoomOut");
    els.zoomReset = $("zoomReset");
    els.zoomLabel = $("zoomLabel");
    els.tooltip = $("tooltip");
    els.back = $("nebulaBack");
    els.close = $("nebulaClose");

    if (!els.nebula || !els.stage) return;
    bind();
    state.inited = true;
  }

  window.Nebula = {
    init: init,
    open: open,
    close: close,
    isOpen: function () { return state.open; },
    getSelection: getSelection,
    adoptItems: adoptItems,
    _state: state,
  };
})();
