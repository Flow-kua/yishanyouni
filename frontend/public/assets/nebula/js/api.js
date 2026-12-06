/* 衣衫有你 · 接口层
 * 业务页面始终使用实时接口，离线演示通过独立入口开启。
 * - GET  /api/clothes
 * - GET  /api/clothes/{id}                (10 属性详情，D 读取 A 识别结果)
 * - POST /api/outfits                     (Idempotency-Key)
 * - POST /api/stylist/recommend           (AI 建议)
 * - POST /api/tryon/tasks + GET /api/tryon/tasks/{id}
 * - POST /api/stories                     (为套装建故事卡片，幂等冲突返回 409)
 * - POST /api/stories/{sid}/generations   (可选 prompt ≤2000，试衣后的故事卡片)
 *
 * 演示：在页面上按 F 可让下一次接口调用失败，用于展示错误提示与重试。
 */
(function () {
  "use strict";

  const params = new URLSearchParams(location.search);
  const baseParam = params.get("api");
  const BASE = (baseParam || "/api").replace(/\/$/, "");
  const IS_FILE = location.protocol === "file:";
  const MOCK_DELAY = 680;

  const mode = IS_FILE || params.get("mode") === "demo" ? "mock" : "live";
  const deviceWardrobe = mode === "live" && params.get("mode") !== "server-demo";
  let failNext = false;
  let sessionId = null;
  const mockStore = { outfits: {}, tasks: {}, idem: {}, stories: {} };

  class ApiError extends Error {
    constructor(message, status, code, fields) {
      super(message);
      this.name = "ApiError";
      this.status = status || 0;
      this.code = code || "unknown";
      this.fields = fields || null;
    }
  }

  function sleep(ms) {
    return new Promise(function (resolve) { setTimeout(resolve, ms); });
  }

  function uid(prefix) {
    const bytes = new Uint8Array(12);
    if (window.crypto && crypto.getRandomValues) crypto.getRandomValues(bytes);
    else for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
    let hex = "";
    for (let i = 0; i < bytes.length; i++) hex += bytes[i].toString(16).padStart(2, "0");
    return (prefix || "") + hex;
  }

  function makeId() {
    const bytes = new Uint8Array(16);
    if (window.crypto && crypto.getRandomValues) crypto.getRandomValues(bytes);
    else for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
    let hex = "";
    for (let i = 0; i < bytes.length; i++) hex += bytes[i].toString(16).padStart(2, "0");
    return hex;
  }

  function armFailure() {
    failNext = true;
  }

  function consumeFailure(detail) {
    if (!failNext) return;
    failNext = false;
    throw new ApiError(
      "接口异常演练：" + (detail || "服务暂时没有响应") + "。请重试。",
      502,
      "mock_failure",
      null
    );
  }

  /* ---------------------------------------------------------------- 实时接口 */
  async function request(path, options) {
    options = options || {};
    if (deviceWardrobe) {
      if (!window.LocalWardrobe) throw new ApiError("本机衣橱未加载，请刷新页面。", 0, "local_storage");
      return window.LocalWardrobe.request(path, options);
    }
    const controller = new AbortController();
    const timer = setTimeout(function () { controller.abort(); }, options.timeout || 30000);
    const headers = Object.assign({ Accept: "application/json" }, options.headers || {});
    if (options.body) headers["Content-Type"] = "application/json";
    try {
      const res = await fetch(BASE + path, {
        method: options.method || "GET",
        headers: headers,
        body: options.body ? JSON.stringify(options.body) : undefined,
        signal: controller.signal,
        credentials: "same-origin",
      });
      let body = null;
      const text = await res.text();
      if (text) {
        try { body = JSON.parse(text); } catch (e) { body = null; }
      }
      if (!res.ok) {
        const msg = (body && body.message) || ("请求失败（HTTP " + res.status + "）");
        const err = (body && body.error) || {};
        throw new ApiError(msg, res.status, err.code || "http_" + res.status, err.fields);
      }
      if (body && Object.prototype.hasOwnProperty.call(body, "data")) return body.data;
      return body;
    } catch (err) {
      if (err && err.name === "AbortError") {
        throw new ApiError("请求超时，请检查网络后重试。", 0, "timeout");
      }
      if (err instanceof ApiError) throw err;
      throw new ApiError("无法连接到业务后端，请确认服务已启动。", 0, "network");
    } finally {
      clearTimeout(timer);
    }
  }

  function absoluteImage(url) {
    if (!url) return "";
    if (/^(data:|blob:|https?:)/i.test(url)) return url;
    try {
      return new URL(url, BASE === "/api" ? location.href : BASE).href;
    } catch (e) {
      return url;
    }
  }

  function normalizeClothing(raw) {
    if (!raw || typeof raw !== "object") return null;
    const item = Object.assign({}, raw);
    item.id = String(raw.id || "");
    item.name = raw.name || "未命名单品";
    item.category = raw.category || "其他";
    item.color = raw.color || "";
    item.color_group = raw.color_group || raw.colorGroup || "";
    item.material = raw.material || "";
    item.pattern = raw.pattern || "";
    item.style = Array.isArray(raw.style) ? raw.style : [];
    item.season = Array.isArray(raw.season) ? raw.season : [];
    item.occasion = Array.isArray(raw.occasion) ? raw.occasion : [];
    item.fit = raw.fit || "";
    item.image_url = absoluteImage(raw.image_url || raw.imageUrl || "");
    item.kind = raw.kind || inferKind(item);
    item.palette = raw.palette || inferPalette(item);
    if (!item.image_url) item.image_url = Art.dataUrl(item.kind, item.palette, 260);
    return item;
  }

  function inferKind(item) {
    const name = (item.name || "") + (item.category || "");
    if (/鞋|靴/.test(name)) return "loafer";
    if (/包|tote/i.test(name)) return /托特|tote/i.test(name) ? "tote" : "tote";
    if (/裙/.test(name)) return /衬衫裙/.test(name) ? "shirtdress" : "dress";
    if (/裤/.test(name)) return /牛仔/.test(name) ? "jeans" : "trousers";
    if (/外套|风衣|西装/.test(name)) return /西装/.test(name) ? "blazer" : "trench";
    if (/针织|开衫/.test(name)) return "cardigan";
    if (/马甲/.test(name)) return "vest";
    if (/丝巾|围巾/.test(name)) return "scarf";
    return "shirt";
  }

  function inferPalette(item) {
    const map = {
      白: { light: "#fffdf6", base: "#f3ecdc", deep: "#d9cebb", accent: "#b8a88d" },
      蓝: { light: "#edf8ff", base: "#c2def2", deep: "#94bad8", accent: "#6f9fc4" },
      粉: { light: "#fff1f5", base: "#f6d0da", deep: "#e0aaba", accent: "#c58a9d" },
      绿: { light: "#edfff9", base: "#c2e9db", deep: "#94cbb8", accent: "#68a993" },
      紫: { light: "#f7f1ff", base: "#ded0f2", deep: "#c0aadf", accent: "#9f87c2" },
      灰: { light: "#f5f6f9", base: "#d9dce4", deep: "#b6bbc8", accent: "#939aab" },
      棕: { light: "#fdf6e9", base: "#ecddc4", deep: "#d2be9f", accent: "#b09a79" },
      橙: { light: "#fff4e5", base: "#f2d6b2", deep: "#d8b186", accent: "#b78e62" },
      黑: { light: "#dfe2e9", base: "#a9afbd", deep: "#7f8697", accent: "#666e82" },
    };
    return map[item.color_group] || map["白"];
  }

  /* ------------------------------------------------------------------ Mock */
  function mockClothes(category) {
    return Wardrobe.demoItems
      .filter(function (item) { return !category || item.category === category; })
      .map(function (item) { return Object.assign({}, item); });
  }

  function mockSaveOutfit(ids, style, key) {
    const payload = JSON.stringify({ ids: ids, style: style });
    if (mockStore.idem[key]) {
      if (mockStore.idem[key].payload !== payload) {
        throw new ApiError("同一个幂等键提交了不同内容，请刷新后重试。", 409, "idempotency_conflict");
      }
      return mockStore.idem[key].outfit;
    }
    if (!ids.length || ids.length > 20) {
      throw new ApiError("搭配需要 1–20 件衣物。", 422, "invalid_selection");
    }
    const items = ids.map(function (id) {
      const raw = Wardrobe.byId[id];
      if (!raw) throw new ApiError("有衣物已不在衣橱中，请重新选择。", 422, "invalid_clothing");
      return {
        clothing_id: raw.id,
        name: raw.name,
        category: raw.category,
        color: raw.color,
        image_url: raw.image_url,
      };
    });
    const outfit = {
      id: makeId(),
      created_at: new Date().toISOString(),
      style: style || "星云漫游",
      items: items,
      story: null,
      tryon_task: null,
    };
    mockStore.idem[key] = { payload: payload, outfit: outfit };
    mockStore.outfits[outfit.id] = outfit;
    return outfit;
  }

  function mockRecommend(text, selectedIds) {
    const core = Wardrobe.byId[selectedIds[0]] || Wardrobe.demoItems[0];
    const selected = selectedIds.map(function (id) { return Wardrobe.byId[id]; }).filter(Boolean);
    let index = 0;
    if (/周末|松弛/.test(text)) index = 1;
    else if (/约会|柔雾/.test(text)) index = 2;
    const scheme = Wardrobe.buildSchemes(core, selected, 3)[index];
    return {
      content: "以「" + core.name + "」为核心，" + scheme.title + "方向更合适：" + scheme.note + "。",
      clothing_ids: scheme.itemIds,
      reason: scheme.note,
      style: scheme.title,
      sources: [],
      provider: "mock",
      is_mock: true,
      session_id: sessionId || (sessionId = uid("sess-")),
      context_rounds: 5,
    };
  }

  function mockStoryResult(outfitId, userHint, useImage) {
    const outfit = mockStore.outfits[outfitId];
    if (!outfit) throw new ApiError("这套搭配已不存在，请重新应用。", 404, "outfit_not_found");
    const hint = String(userHint || "").trim().slice(0, 2000);
    const items = (outfit.items || []).map(function (entry) {
      return Wardrobe.byId[entry.clothing_id];
    }).filter(Boolean);
    const core = items[0] || Wardrobe.demoItems[0];
    const others = items.slice(1).map(function (item) { return item.name; });
    const title = "「" + core.name + "」的搭配手记";
    const content = "这套搭配以「" + core.name + "」为核心" +
      (others.length ? "，搭了" + others.join("、") : "") + "。" +
      "主色是" + (core.color || "柔和色") + "，" + (core.material || "轻盈材质") + "的质感让整体更贴近" +
      (outfit.style || "星云漫游") + "。" +
      (hint ? "\n\n你写下的感想：" + hint : "\n\n（这次没有填写感想，只保留穿搭本身的记录。）");
    let cardImage = "";
    if (useImage) {
      const width = 960;
      const height = 600;
      const slot = Math.min(180, 620 / Math.max(1, items.slice(0, 3).length));
      const startX = width / 2 - (Math.min(3, items.length) * slot) / 2;
      let groups = "";
      items.slice(0, 3).forEach(function (item, i) {
        groups += '<g transform="translate(' + (startX + i * slot + slot / 2 - 70) + ' 250) scale(.7)">' +
          (Art.group(item.kind, item.palette) || "") + "</g>";
      });
      const svg =
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + width + " " + height + '" width="' + width + '" height="' + height + '">' +
        '<defs><linearGradient id="sbg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#eef5ff"/><stop offset=".5" stop-color="#f9eef8"/><stop offset="1" stop-color="#ecf8f1"/></linearGradient></defs>' +
        '<rect width="' + width + '" height="' + height + '" fill="url(#sbg)"/>' +
        '<circle cx="480" cy="300" r="260" fill="#fff8e4" opacity=".55"/>' +
        '<text x="480" y="100" text-anchor="middle" font-family="Songti SC, STSong, serif" font-size="38" fill="#42507c" letter-spacing="4">搭配手记</text>' +
        '<text x="480" y="140" text-anchor="middle" font-family="PingFang SC, Microsoft YaHei, sans-serif" font-size="16" fill="#8a94b4" letter-spacing="3">STORY CARD · MOCK</text>' +
        groups +
        '<text x="480" y="500" text-anchor="middle" font-family="PingFang SC, Microsoft YaHei, sans-serif" font-size="18" fill="#6f7b9e">' + (outfit.style || "星云漫游") + "</text>" +
        '<text x="480" y="536" text-anchor="middle" font-family="PingFang SC, Microsoft YaHei, sans-serif" font-size="13" fill="#9aa3bf">只使用你写下的文字与衣物属性</text>' +
        "</svg>";
      cardImage = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
    }
    const story = {
      id: uid("story-"),
      outfit_id: outfitId,
      title: title,
      content: content,
      date: new Date().toISOString().slice(0, 10),
      created_at: new Date().toISOString(),
      card_image_url: cardImage,
      provider: "mock",
      is_mock: true,
    };
    mockStore.stories[story.id] = story;
    outfit.story = story;
    return {
      story_id: story.id,
      status: "succeeded",
      title: story.title,
      content: story.content,
      card_image_url: cardImage,
      date: story.date,
      provider: "mock",
      is_mock: true,
      error: null,
    };
  }

  function mockTryonResult(outfit) {
    const items = outfit.items.slice(0, 4);
    const width = 1200;
    const height = 760;
    const colors = ["#dfe9fb", "#f5e6ee", "#e4f2e9", "#f6eddb"];
    let groups = "";
    const slotW = 250;
    const startX = width / 2 - (items.length * slotW) / 2;
    items.forEach(function (entry, i) {
      const item = Wardrobe.byId[entry.clothing_id];
      const x = startX + i * slotW + slotW / 2 - 100;
      const y = 260;
      groups +=
        '<g transform="translate(' + (x - 120) + " " + y + ') scale(1.5)">' +
        '<rect x="24" y="24" width="152" height="152" rx="34" fill="#ffffff" opacity=".5"/>' +
        (item ? Art.group(item.kind, item.palette) : "") +
        "</g>";
    });
    let dots = "";
    for (let i = 0; i < 70; i++) {
      const x = (i * 137.5) % width;
      const y = (i * 89.3) % height;
      dots += '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="' + (i % 3 === 0 ? 1.6 : .9) + '" fill="#ffffff" opacity="' + (.25 + (i % 5) * .1) + '"/>';
    }
    const svg =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + width + " " + height + '" width="' + width + '" height="' + height + '">' +
      '<defs>' +
      '<linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#eef4ff"/><stop offset=".45" stop-color="#f7eef8"/><stop offset="1" stop-color="#e9f7f2"/></linearGradient>' +
      '<radialGradient id="halo" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ffe9b8" stop-opacity=".85"/><stop offset="1" stop-color="#ffe9b8" stop-opacity="0"/></radialGradient>' +
      "</defs>" +
      '<rect width="' + width + '" height="' + height + '" fill="url(#bg)"/>' +
      dots +
      '<circle cx="600" cy="360" r="300" fill="url(#halo)" opacity=".45"/>' +
      '<text x="600" y="108" text-anchor="middle" font-family="Songti SC, STSong, serif" font-size="44" fill="#43507e" letter-spacing="8">' + outfit.style + "</text>" +
      '<text x="600" y="150" text-anchor="middle" font-family="PingFang SC, Microsoft YaHei, sans-serif" font-size="18" fill="#7a86ad" letter-spacing="5">MOCK TRY-ON · 非真人试衣效果</text>' +
      '<rect x="40" y="40" width="170" height="42" rx="21" fill="#ffffff" opacity=".6"/>' +
      '<text x="125" y="68" text-anchor="middle" font-family="PingFang SC, Microsoft YaHei, sans-serif" font-size="16" fill="#9a7b4f" letter-spacing="2">MOCK 拼图</text>' +
      groups +
      '<text x="600" y="690" text-anchor="middle" font-family="PingFang SC, Microsoft YaHei, sans-serif" font-size="17" fill="#8a94b6" letter-spacing="3">衣衫有你 · 星云搭配演示</text>' +
      "</svg>";
    return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  }

  /* ------------------------------------------------------------- Public API */
  async function listClothes(category) {
    if (mode === "live") {
      const data = await request("/clothes" + (category ? "?category=" + encodeURIComponent(category) : ""));
      if (!Array.isArray(data)) throw new ApiError("衣橱数据格式有误，请重试。", 502, "invalid_response");
      return data.map(normalizeClothing).filter(Boolean);
    }
    await sleep(MOCK_DELAY);
    consumeFailure("衣物列表没有返回");
    return mockClothes(category);
  }

  async function getClothing(id) {
    if (mode === "live") {
      const data = await request("/clothes/" + encodeURIComponent(id));
      const item = normalizeClothing(data);
      if (!item) throw new ApiError("衣物详情为空。", 404, "clothing_not_found");
      return item;
    }
    await sleep(460);
    consumeFailure("衣物属性没有返回");
    const raw = Wardrobe.byId[id];
    if (!raw) throw new ApiError("这件衣物已不在衣橱中。", 404, "clothing_not_found");
    return Object.assign({}, raw);
  }

  function outfitSubmissionKey(body) {
    const payload = JSON.stringify(body);
    const key = makeId();
    try {
      const pending = JSON.parse(sessionStorage.getItem("yishan-outfit-submit") || "null");
      if (pending && pending.payload === payload && typeof pending.key === "string") return pending.key;
      sessionStorage.setItem("yishan-outfit-submit", JSON.stringify({ payload: payload, key: key }));
    } catch (e) { /* 无法访问浏览器存储时仍允许提交 */ }
    return key;
  }

  async function saveOutfit(clothingIds, style) {
    if (mode === "live") {
      const body = { clothing_ids: clothingIds, style: style };
      const data = await request("/outfits", {
        method: "POST",
        headers: { "Idempotency-Key": outfitSubmissionKey(body) },
        body: body,
      });
      try { sessionStorage.removeItem("yishan-outfit-submit"); } catch (e) {}
      return data;
    }
    await sleep(1000);
    consumeFailure("搭配没有保存成功");
    return mockSaveOutfit(clothingIds, style, makeId());
  }

  function getOutfit(id) {
    return request("/outfits/" + encodeURIComponent(id));
  }

  async function recommend(text, selectedIds, styleKey) {
    if (deviceWardrobe) {
      return { ...mockRecommend(text, selectedIds), provider: "local", is_mock: false };
    }
    if (mode === "live") {
      const data = await request("/stylist/recommend", {
        method: "POST",
        timeout: 50000,
        body: {
          text: text,
          selected_ids: selectedIds,
          session_id: sessionId,
          context_rounds: 5,
        },
      });
      return data;
    }
    await sleep(760 + (styleKey || 0) * 130);
    consumeFailure("AI 建议没有返回");
    return mockRecommend(text, selectedIds);
  }

  function pickStoryId(raw) {
    if (!raw) return "";
    if (typeof raw === "string") return raw;
    if (raw.story_id) return String(raw.story_id);
    if (raw.storyId) return String(raw.storyId);
    if (raw.story && typeof raw.story === "object") return pickStoryId(raw.story);
    if (raw.story && typeof raw.story === "string") return raw.story;
    if (raw.id) return String(raw.id);
    return "";
  }

  function storyErrorText(error) {
    if (!error) return "";
    if (typeof error === "string") return error;
    if (typeof error.message === "string") return error.message;
    if (typeof error.detail === "string") return error.detail;
    return "";
  }

  function normalizeStoryResult(raw, storyId) {
    const src = raw && raw.story && typeof raw.story === "object" ? raw.story : (raw || {});
    const content = src.content || src.text || "";
    const card = src.card_image_url || src.card_image || src.image_url || "";
    let status = String(src.status || (raw && raw.status) || "").toLowerCase();
    if (status === "success" || status === "completed" || status === "done") status = "succeeded";
    if (status === "error") status = "failed";
    if (status === "queued" || status === "running" || status === "generating") status = "processing";
    if (!status) status = content || card ? "succeeded" : "pending";
    const createdAt = src.created_at || src.createdAt || "";
    return {
      story_id: pickStoryId(src) || storyId || "",
      status: status,
      title: src.title || "",
      content: content,
      card_image_url: absoluteImage(card),
      date: src.date || (createdAt ? String(createdAt).slice(0, 10) : ""),
      provider: src.provider || (raw && raw.provider) || "",
      is_mock: !!(src.is_mock || (raw && raw.is_mock)),
      error: storyErrorText(src.error || (raw && raw.error)),
    };
  }

  async function findStoryId(outfitId) {
    try {
      const data = await request("/outfits/" + encodeURIComponent(outfitId));
      const outfit = data && data.outfit ? data.outfit : data;
      const sid = pickStoryId(outfit && (outfit.story || outfit.story_id || outfit.story_card));
      if (sid) return sid;
    } catch (err) { /* 老后端可能没有 outfit 详情，再试故事列表 */ }
    try {
      const data = await request("/stories?outfit_id=" + encodeURIComponent(outfitId));
      const list = Array.isArray(data) ? data : ((data && (data.items || data.stories)) || []);
      for (let i = 0; i < list.length; i++) {
        const item = list[i];
        if (!item) continue;
        if (item.outfit_id && String(item.outfit_id) !== String(outfitId)) continue;
        const sid = pickStoryId(item);
        if (sid) return sid;
      }
    } catch (err) { /* 没有列表接口时由上层给出可重试错误 */ }
    return "";
  }

  async function ensureStoryId(outfitId, existingStory) {
    const known = pickStoryId(existingStory);
    if (known) return known;
    try {
      const created = await request("/stories", {
        method: "POST",
        body: { outfit_id: outfitId },
        timeout: 20000,
      });
      const sid = pickStoryId(created);
      if (sid) return sid;
    } catch (err) {
      if (!(err instanceof ApiError) || (err.status !== 409 && err.status !== 400 && err.status !== 422)) throw err;
    }
    const sid = await findStoryId(outfitId);
    if (!sid) {
      throw new ApiError("故事卡片还没有准备好，请重试。", 502, "story_unavailable");
    }
    return sid;
  }

  async function waitForStoryGeneration(first) {
    let current = first;
    for (let i = 0; i <= 40; i++) {
      if (current.status === "succeeded" || current.status === "failed") return current;
      if (i === 40) break;
      await sleep(1000);
      current = await request("/story-generations/" + encodeURIComponent(first.id), { timeout: 20000 });
    }
    throw new ApiError("故事生成超时，请重试。", 504, "story_timeout");
  }

  async function generateStory(outfitId, prompt, options) {
    const opts = options && typeof options === "object" ? options : { useImage: !!options };
    const text = String(prompt || "").trim().slice(0, 2000);
    if (mode === "live") {
      const storyId = await ensureStoryId(outfitId, opts.story);
      const path = "/stories/" + encodeURIComponent(storyId);
      const first = await request(path + "/generations", {
        method: "POST",
        body: text ? { prompt: text } : {},
        timeout: 60000,
      });
      const generation = await waitForStoryGeneration(first);
      if (generation.status === "failed") return normalizeStoryResult(generation, storyId);
      const saved = await request(path + "/adopt", {
        method: "POST",
        body: { generation_id: generation.id },
      });
      return normalizeStoryResult({ ...generation, ...saved }, storyId);
    }
    await sleep(1100);
    consumeFailure("故事卡片没有生成");
    return mockStoryResult(outfitId, text, opts.useImage);
  }

  async function createTryOn(outfitId) {
    if (mode === "live") {
      return request("/tryon/tasks", { method: "POST", body: { outfit_id: outfitId } });
    }
    await sleep(820);
    consumeFailure("试衣任务没有创建成功");
    const task = {
      id: makeId(),
      outfit_id: outfitId,
      status: "pending",
      provider: "mock",
      is_mock: true,
      result_url: null,
      error: null,
      _polls: 0,
    };
    mockStore.tasks[task.id] = task;
    return Object.assign({}, task, { _polls: undefined });
  }

  async function getTryOn(taskId) {
    if (mode === "live") {
      return request("/tryon/tasks/" + encodeURIComponent(taskId));
    }
    await sleep(900);
    consumeFailure("试衣任务状态没有返回");
    const task = mockStore.tasks[taskId];
    if (!task) throw new ApiError("试衣任务不存在。", 404, "task_not_found");
    task._polls += 1;
    if (task._polls <= 1) {
      return { id: task.id, outfit_id: task.outfit_id, status: "processing", provider: "mock", is_mock: true, result_url: null, error: null };
    }
    const outfit = mockStore.outfits[task.outfit_id];
    task.status = "succeeded";
    task.result_url = mockTryonResult(outfit || { style: "星云漫游", items: [] });
    return { id: task.id, outfit_id: task.outfit_id, status: "succeeded", provider: "mock", is_mock: true, result_url: task.result_url, error: null };
  }

  async function pollTryOn(taskId, onUpdate, interval) {
    interval = interval || 1200;
    const started = Date.now();
    let latest = null;
    while (Date.now() - started < 180000) {
      latest = await getTryOn(taskId);
      if (onUpdate) onUpdate(latest);
      if (latest.status === "succeeded" || latest.status === "failed") return latest;
      await sleep(interval);
    }
    throw new ApiError("试衣排队超时，请稍后重试。", 504, "tryon_timeout");
  }

  function friendlyError(err, options) {
    const raw = !!(options && options.raw);
    if (!(err instanceof ApiError)) return { text: "操作没有完成，请重试。", retry: true };
    if (err.code === "mock_failure") return { text: err.message, retry: true };
    if (raw && err.message) {
      const retry = err.status === 0 || err.status === 502 || err.status === 504 ||
        err.code === "timeout" || err.code === "story_timeout" || /超时/.test(err.message);
      return { text: err.message, retry: retry };
    }
    if (err.status === 404) return { text: "这件衣物已不在衣橱中，请重新选择。", retry: false };
    if (err.status === 409) return { text: "搭配已保存，请勿重复提交。", retry: false };
    if (err.status === 422) return { text: "选择已失效，请调整后再试。", retry: false };
    if (err.status === 502 || err.status === 504) return { text: err.message || "AI 服务暂时不可用，可稍后重试。", retry: true };
    if (err.status === 0) return { text: err.message, retry: true };
    return { text: err.message || "服务暂时不可用。", retry: true };
  }

  window.Api = {
    listClothes: listClothes,
    getClothing: getClothing,
    getOutfit: getOutfit,
    saveOutfit: saveOutfit,
    recommend: recommend,
    generateStory: generateStory,
    createTryOn: createTryOn,
    getTryOn: getTryOn,
    pollTryOn: pollTryOn,
    friendlyError: friendlyError,
    armFailure: armFailure,
    ApiError: ApiError,
    makeId: makeId,
    info: function () { return { mode: mode, base: BASE, isFile: IS_FILE }; },
    getMode: function () { return mode; },
    isDevice: function () { return deviceWardrobe; },
  };
})();
