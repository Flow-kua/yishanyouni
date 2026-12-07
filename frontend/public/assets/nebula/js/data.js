/* 衣衫有你 · 演示数据
 * 字段对齐 Star v1.1 的 Clothing 契约（color_group / 多值数组 / snake_case）。
 * 本地 Mock 只用于离线演示；接入 D 后端时由接口返回真实数据。
 */
(function () {
  "use strict";

  const P = {
    silkWhite:  { light: "#fffdf6", base: "#f3ecdc", deep: "#d9cebb", accent: "#b8a88d" },
    blueKnit:   { light: "#edf8ff", base: "#c2def2", deep: "#94bad8", accent: "#6f9fc4" },
    oat:        { light: "#fdf6e9", base: "#ecddc4", deep: "#d2be9f", accent: "#b09a79" },
    pink:       { light: "#fff1f5", base: "#f6d0da", deep: "#e0aaba", accent: "#c58a9d" },
    trench:     { light: "#fcf5e7", base: "#e8d8bd", deep: "#cbb391", accent: "#a98f6d" },
    cream:      { light: "#fffaf1", base: "#eee2cd", deep: "#d2c1a3", accent: "#ab9271" },
    pearl:      { light: "#fffdfb", base: "#f4ecdf", deep: "#ddd1bd", accent: "#bcaa8d" },
    gray:       { light: "#f5f6f9", base: "#d9dce4", deep: "#b6bbc8", accent: "#939aab" },
    mint:       { light: "#edfff9", base: "#c2e9db", deep: "#94cbb8", accent: "#68a993" },
    denim:      { light: "#d3e7f6", base: "#a5c7e0", deep: "#779dba", accent: "#5c809d" },
    apricot:    { light: "#fff4e5", base: "#f2d6b2", deep: "#d8b186", accent: "#b78e62" },
    lilac:      { light: "#f7f1ff", base: "#ded0f2", deep: "#c0aadf", accent: "#9f87c2" },
    duskBlue:   { light: "#eef8ff", base: "#cce3f4", deep: "#9dc1db", accent: "#769cb8" },
  };

  const RAW = [
    {
      id: "a1f4c9e28b7d4a13b6e05c92d4f1a701",
      name: "月白真丝衬衫",
      category: "上衣",
      color: "月白",
      color_group: "白",
      material: "丝绸",
      pattern: "纯色",
      style: ["通勤", "极简"],
      season: ["春", "夏"],
      occasion: ["通勤", "约会"],
      fit: "合身",
      kind: "shirt",
      palette: P.silkWhite,
      note: "柔光缎面，领口留白很轻。",
    },
    {
      id: "b2e5d0f39c8e4b24c7f16d03e5a2b812",
      name: "雾蓝针织开衫",
      category: "上衣",
      color: "雾蓝",
      color_group: "蓝",
      material: "针织",
      pattern: "纯色",
      style: ["休闲", "甜美"],
      season: ["春", "秋"],
      occasion: ["日常", "约会"],
      fit: "宽松",
      kind: "cardigan",
      palette: P.blueKnit,
      note: "柔软的雾面蓝，像云层边缘。",
    },
    {
      id: "c3f6e1a4ad9f5c35d8027e14f6b3c923",
      name: "米杏阔腿长裤",
      category: "下装",
      color: "米杏",
      color_group: "白",
      material: "棉",
      pattern: "纯色",
      style: ["通勤", "极简"],
      season: ["春", "秋"],
      occasion: ["通勤", "日常"],
      fit: "阔腿",
      kind: "trousers",
      palette: P.oat,
      note: "垂坠感很好，走路时会轻轻荡开。",
    },
    {
      id: "d4a7f2b5be0a6d46e9138f25a7c4d034",
      name: "烟粉丝缎半裙",
      category: "下装",
      color: "烟粉",
      color_group: "粉",
      material: "丝绸",
      pattern: "纯色",
      style: ["甜美", "复古"],
      season: ["春", "夏"],
      occasion: ["约会", "日常"],
      fit: "合身",
      kind: "skirt",
      palette: P.pink,
      note: "低饱和的粉，和月色很合拍。",
    },
    {
      id: "e5b8a3c6cf1b7e57f0249a36b8d5e145",
      name: "燕麦色长风衣",
      category: "外套",
      color: "燕麦",
      color_group: "棕",
      material: "棉",
      pattern: "纯色",
      style: ["通勤", "复古"],
      season: ["春", "秋"],
      occasion: ["通勤", "户外"],
      fit: "廓形",
      kind: "trench",
      palette: P.trench,
      note: "披上就有风，适合有云的天气。",
    },
    {
      id: "f6c9b4d7d02c8f68a1350b47c9e6f256",
      name: "奶油乐福鞋",
      category: "鞋",
      color: "奶油",
      color_group: "白",
      material: "皮革",
      pattern: "纯色",
      style: ["通勤", "学院"],
      season: ["春", "秋"],
      occasion: ["通勤", "日常"],
      fit: "合身",
      kind: "loafer",
      palette: P.cream,
      note: "圆头软皮，走一整天也不累。",
    },
    {
      id: "a7d0c5e8e13d9a79b2461c58d0f7a367",
      name: "月白托特包",
      category: "配饰",
      color: "月白",
      color_group: "白",
      material: "皮革",
      pattern: "纯色",
      style: ["极简", "通勤"],
      season: ["春", "夏", "秋", "冬"],
      occasion: ["通勤", "日常"],
      fit: "其他",
      kind: "tote",
      palette: P.pearl,
      note: "装得下电脑，也装得下一小束花。",
    },
    {
      id: "b8e1d6f9f24eab8ac3572d69e1a8b478",
      name: "浅灰西装外套",
      category: "外套",
      color: "浅灰",
      color_group: "灰",
      material: "羊毛",
      pattern: "纯色",
      style: ["通勤", "极简"],
      season: ["春", "秋"],
      occasion: ["通勤", "正式"],
      fit: "廓形",
      kind: "blazer",
      palette: P.gray,
      note: "肩线利落，能把整身搭配收住。",
    },
    {
      id: "c9f2e7a0a35fbc9bd4683e7af2b9c589",
      name: "薄荷吊带长裙",
      category: "连衣裙",
      color: "薄荷",
      color_group: "绿",
      material: "丝绸",
      pattern: "纯色",
      style: ["甜美", "极简"],
      season: ["夏"],
      occasion: ["约会", "度假"],
      fit: "修身",
      kind: "dress",
      palette: P.mint,
      note: "像把夏天的风穿在身上。",
    },
    {
      id: "d0a3f8b1b46acdace5794f8bf3c0d69a",
      name: "深蓝直筒牛仔裤",
      category: "下装",
      color: "深蓝",
      color_group: "蓝",
      material: "牛仔",
      pattern: "纯色",
      style: ["休闲", "街头"],
      season: ["春", "夏", "秋", "冬"],
      occasion: ["日常", "户外"],
      fit: "直筒",
      kind: "jeans",
      palette: P.denim,
      note: "衣柜里最不需要思考的一条裤子。",
    },
    {
      id: "e1b4a9c2c57bdebdaf685a9c04d1e7ab",
      name: "杏色针织马甲",
      category: "上衣",
      color: "杏色",
      color_group: "橙",
      material: "针织",
      pattern: "纯色",
      style: ["学院", "复古"],
      season: ["春", "秋"],
      occasion: ["日常", "通勤"],
      fit: "宽松",
      kind: "vest",
      palette: P.apricot,
      note: "叠在衬衫外面，像多加一层暖光。",
    },
    {
      id: "f2c5b0d3d68cefceb0796b0d15e2f8bc",
      name: "珍珠白芭蕾鞋",
      category: "鞋",
      color: "珍珠白",
      color_group: "白",
      material: "皮革",
      pattern: "纯色",
      style: ["甜美", "通勤"],
      season: ["春", "夏"],
      occasion: ["约会", "通勤"],
      fit: "合身",
      kind: "flat",
      palette: P.pearl,
      note: "鞋头有一点珠光，走起来很轻。",
    },
    {
      id: "a3d6c1e4e79dfadfc18a7c1e26f3a9cd",
      name: "雾紫薄纱丝巾",
      category: "配饰",
      color: "雾紫",
      color_group: "紫",
      material: "丝绸",
      pattern: "印花",
      style: ["复古", "甜美"],
      season: ["春", "秋"],
      occasion: ["约会", "度假"],
      fit: "其他",
      kind: "scarf",
      palette: P.lilac,
      note: "系在颈间，像一小片晚霞。",
    },
    {
      id: "b4e7d2f5f80eabeda29b8d2f37a4bade",
      name: "暮蓝衬衫裙",
      category: "连衣裙",
      color: "暮蓝",
      color_group: "蓝",
      material: "棉",
      pattern: "纯色",
      style: ["通勤", "极简"],
      season: ["春", "夏"],
      occasion: ["通勤", "日常"],
      fit: "直筒",
      kind: "shirtdress",
      palette: P.duskBlue,
      note: "一件就能出门，腰带随心情系。",
    },
  ];

  RAW.forEach(function (item) {
    item.image_url = Art.dataUrl(item.kind, item.palette, 260);
  });

  const ATTRS = [
    {
      key: "category",
      label: "品类",
      sub: "上衣 · 下装 · 鞋包",
      angle: -90,
      tone: "#d9a06b",
      soft: "#fbeedc",
      glyph: "▤",
      hint: "点击按品类筛选",
    },
    {
      key: "color_group",
      label: "颜色",
      sub: "同色系与邻近色",
      angle: -45,
      tone: "#7cb9dd",
      soft: "#dceffb",
      glyph: "◐",
      hint: "点击按颜色筛选",
    },
    {
      key: "material",
      label: "材质",
      sub: "相同材质肌理",
      angle: 0,
      tone: "#88b79a",
      soft: "#e2f2e7",
      glyph: "◇",
      hint: "点击按材质筛选",
    },
    {
      key: "pattern",
      label: "图案",
      sub: "花纹与印花肌理",
      angle: 45,
      tone: "#b49bc9",
      soft: "#f0e8f8",
      glyph: "▨",
      hint: "点击按图案筛选",
    },
    {
      key: "style",
      label: "风格",
      sub: "同一种穿搭气质",
      angle: 90,
      tone: "#dd9dba",
      soft: "#fbe7ef",
      glyph: "✧",
      hint: "点击按风格筛选",
    },
    {
      key: "season",
      label: "季节",
      sub: "适季穿着",
      angle: 135,
      tone: "#dda76f",
      soft: "#faecd9",
      glyph: "✳",
      hint: "点击按季节筛选",
    },
    {
      key: "occasion",
      label: "场合",
      sub: "通勤 / 约会 / 度假",
      angle: 180,
      tone: "#8fa7d8",
      soft: "#e6edfb",
      glyph: "◈",
      hint: "点击按场合筛选",
    },
    {
      key: "fit",
      label: "廓形",
      sub: "相近剪裁与线条",
      angle: -135,
      tone: "#a98fd2",
      soft: "#ece3f9",
      glyph: "⌒",
      hint: "点击按廓形筛选",
    },
  ];

  const COLOR_KIN = {
    白: ["白", "灰", "蓝"],
    灰: ["灰", "白", "黑", "蓝"],
    蓝: ["蓝", "白", "灰", "绿"],
    粉: ["粉", "紫", "白"],
    紫: ["紫", "粉", "蓝"],
    绿: ["绿", "蓝", "白"],
    棕: ["棕", "橙", "白"],
    橙: ["橙", "棕", "粉"],
    黄: ["黄", "橙", "棕"],
    红: ["红", "粉", "橙"],
    黑: ["黑", "灰", "白"],
  };

  const FIT_KIN = {
    修身: ["修身", "合身"],
    合身: ["合身", "修身", "直筒"],
    宽松: ["宽松", "廓形", "其他"],
    廓形: ["廓形", "宽松"],
    直筒: ["直筒", "合身", "阔腿"],
    阔腿: ["阔腿", "直筒", "宽松"],
    其他: ["其他"],
  };

  const SCHEMES = [
    {
      title: "通勤极简",
      note: "利落线条 · 低饱和",
      styles: ["通勤", "极简", "正式"],
      categories: ["外套", "下装", "鞋", "配饰"],
      tone: "#7faed6",
      glyph: "✦",
    },
    {
      title: "周末松弛",
      note: "柔软针织 · 轻松廓形",
      styles: ["休闲", "甜美", "复古"],
      categories: ["上衣", "下装", "鞋", "配饰"],
      tone: "#d795b0",
      glyph: "❋",
    },
    {
      title: "约会柔雾",
      note: "轻盈材质 · 同色呼应",
      styles: ["甜美", "极简", "复古"],
      categories: ["连衣裙", "下装", "鞋", "配饰"],
      tone: "#a08bd0",
      glyph: "✧",
    },
  ];

  let items = [];

  function setItems(nextItems) {
    const byId = Object.create(null);
    nextItems.forEach(function (item) { byId[item.id] = item; });
    items = nextItems;
    window.Wardrobe.byId = byId;
  }

  function groupOf(item) {
    if (!item) return "其他";
    if (item.category === "鞋") return "鞋包";
    if (item.category === "配饰" || item.kind === "tote" || item.kind === "scarf") return "配饰";
    if (item.category === "连衣裙" || item.kind === "dress" || item.kind === "shirtdress") return "连衣裙";
    if (item.kind === "trousers" || item.kind === "jeans" || item.kind === "skirt") return "下装";
    if (item.category === "外套") return "外套";
    if (item.category === "袜子") return "袜子";
    return "上衣";
  }

  function overlap(a, b) {
    if (!a || !b) return 0;
    var n = 0;
    for (var i = 0; i < a.length; i++) if (b.indexOf(a[i]) >= 0) n++;
    return n;
  }

  function attrMatch(core, item, key) {
    if (!core || !item || core.id === item.id) return false;
    if (key === "category") return item.category !== core.category;
    if (key === "color_group") {
      if (!core.color_group || !item.color_group) return false;
      var kin = COLOR_KIN[core.color_group] || [core.color_group];
      return kin.indexOf(item.color_group) >= 0;
    }
    if (key === "material") return Boolean(core.material) && item.material === core.material;
    if (key === "pattern") return Boolean(core.pattern) && item.pattern === core.pattern;
    if (key === "style") return overlap(core.style, item.style) > 0;
    if (key === "season") return overlap(core.season, item.season) > 0;
    if (key === "occasion") return overlap(core.occasion, item.occasion) > 0;
    if (key === "fit") {
      if (!core.fit || !item.fit) return false;
      var fits = FIT_KIN[core.fit] || [core.fit];
      return fits.indexOf(item.fit) >= 0;
    }
    return false;
  }

  function attrValue(core, key) {
    if (!core) return "";
    if (key === "category") return core.category || "未知";
    if (key === "color_group") return core.color_group || "未知";
    if (key === "material") return core.material || "未知";
    if (key === "pattern") return core.pattern || "未知";
    if (key === "style") return (core.style || []).join(" / ");
    if (key === "season") return (core.season || []).join(" / ");
    if (key === "occasion") return (core.occasion || []).join(" / ");
    if (key === "fit") return core.fit || "未知";
    return "";
  }

  // 互补品类优先级：上装↔下装 最高，其次鞋/外套，再帽子/配饰
  var CATEGORY_PRIORITY = {
    "上衣": { "下装": 10, "鞋": 6, "外套": 5, "帽子": 3, "配饰": 2, "袜子": 1, "连衣裙": 1, "其他": 1 },
    "下装": { "上衣": 10, "鞋": 6, "外套": 5, "帽子": 3, "配饰": 2, "袜子": 3, "其他": 1 },
    "连衣裙": { "鞋": 8, "外套": 6, "配饰": 4, "袜子": 3, "帽子": 2, "上衣": 2, "其他": 1 },
    "外套": { "上衣": 6, "下装": 6, "连衣裙": 5, "鞋": 5, "帽子": 3, "配饰": 2, "袜子": 1, "其他": 1 },
    "鞋": { "上衣": 5, "下装": 5, "连衣裙": 5, "外套": 4, "袜子": 4, "帽子": 3, "配饰": 2, "其他": 1 },
    "帽子": { "上衣": 4, "下装": 4, "连衣裙": 4, "外套": 4, "鞋": 3, "配饰": 2, "袜子": 1, "其他": 1 },
    "配饰": { "上衣": 3, "下装": 3, "连衣裙": 3, "外套": 3, "鞋": 3, "帽子": 2, "袜子": 1, "其他": 1 },
    "袜子": { "鞋": 4, "下装": 3, "连衣裙": 3, "配饰": 2, "上衣": 1, "其他": 1 },
    "其他": { "鞋": 3, "配饰": 2, "上衣": 1, "下装": 1, "其他": 1 },
  };
  function categoryPriority(core, item) {
    var map = CATEGORY_PRIORITY[core.category] || {};
    return map[item.category] || 0;
  }

  function scoreItem(core, item, key) {
    var score = 0;
    if (attrMatch(core, item, key)) score += 50;
    score += categoryPriority(core, item) * 10;
    score += overlap(item.style, core.style) * 3;
    score += overlap(item.occasion, core.occasion) * 3;
    score += overlap(item.season, core.season) * 3;
    if (core.color_group && item.color_group === core.color_group) score += 1;
    return score;
  }

  function recommendForAttr(core, key, limit) {
    limit = limit || 4;
    return items
      .filter(function (item) { return attrMatch(core, item, key); })
      .map(function (item) { return { item: item, score: scoreItem(core, item, key) }; })
      .sort(function (a, b) { return b.score - a.score; })
      .slice(0, limit)
      .map(function (row) { return row.item; });
  }

  function scoreSchemeItem(core, selected, item, scheme) {
    var score = 0;
    score += overlap(item.style, scheme.styles) * 8;
    score += overlap(item.style, core.style) * 5;
    score += overlap(item.season, core.season) * 2;
    if (scheme.categories.indexOf(item.category) >= 0) score += 6;
    if (core.color_group && item.color_group === core.color_group) score += 5;
    if (["白", "灰", "黑", "棕"].indexOf(item.color_group) >= 0) score += 2;
    for (var i = 0; i < selected.length; i++) {
      score += overlap(item.style, selected[i].style) * 2;
      if (item.category !== selected[i].category) score += 2.5;
      if (item.color_group && item.color_group === selected[i].color_group) score += 2;
    }
    if (selected.some(function (s) { return s.id === item.id; })) score -= 500;
    return score;
  }

  function buildSchemes(core, selected, count) {
    count = count || 3;
    var chosen = selected.filter(function (s) { return s.id !== core.id; });
    var pool = items.filter(function (item) { return item.id !== core.id; });
    return SCHEMES.slice(0, count).map(function (scheme, index) {
      var usedCats = {};
      var picks = pool
        .map(function (item) { return { item: item, score: scoreSchemeItem(core, chosen, item, scheme) }; })
        .sort(function (a, b) { return b.score - a.score; })
        .filter(function (row) {
          if (usedCats[row.item.category]) return false;
          usedCats[row.item.category] = true;
          return true;
        })
        .slice(0, 2)
        .map(function (row) { return row.item; });
      return {
        id: "scheme-" + index + "-" + scheme.title,
        title: scheme.title,
        note: scheme.note,
        styles: scheme.styles,
        tone: scheme.tone,
        glyph: scheme.glyph,
        itemIds: picks.map(function (item) { return item.id; }),
        items: picks,
      };
    });
  }

  function relationText(core, item) {
    if (!item || item.id === core.id) return "核心单品";
    var bits = [];
    if (core.color_group && item.color_group === core.color_group) bits.push("同色系");
    else if (attrMatch(core, item, "color_group")) bits.push("邻近色");
    if (attrMatch(core, item, "material")) bits.push("同材质");
    if (core.fit && item.fit === core.fit) bits.push("同廓形");
    var seasonHits = (item.season || []).filter(function (s) { return (core.season || []).indexOf(s) >= 0; });
    if (seasonHits.length) bits.push(seasonHits.join("·") + "适季");
    if (!bits.length) bits.push("可搭配单品");
    return bits.slice(0, 2).join(" · ");
  }

  function moodOf(items) {
    var counts = {};
    items.forEach(function (item) {
      (item.style || []).forEach(function (s) { counts[s] = (counts[s] || 0) + 1; });
    });
    return Object.keys(counts).sort(function (a, b) { return counts[b] - counts[a]; }).slice(0, 3);
  }

  window.Wardrobe = {
    demoItems: RAW,
    setItems: setItems,
    attrs: ATTRS,
    schemes: SCHEMES,
    groupOf: groupOf,
    attrMatch: attrMatch,
    attrValue: attrValue,
    recommendForAttr: recommendForAttr,
    buildSchemes: buildSchemes,
    relationText: relationText,
    moodOf: moodOf,
  };
  setItems([]);
})();
