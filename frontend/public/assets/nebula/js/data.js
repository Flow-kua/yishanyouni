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
      category: "裤子",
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
      category: "其他",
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
      category: "其他",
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
      category: "裤子",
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
      category: "其他",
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
      categories: ["外套", "裤子", "鞋", "配饰"],
      tone: "#7faed6",
      glyph: "✦",
    },
    {
      title: "周末松弛",
      note: "柔软针织 · 轻松廓形",
      styles: ["休闲", "甜美", "复古"],
      categories: ["上衣", "裤子", "鞋", "配饰"],
      tone: "#d795b0",
      glyph: "❋",
    },
    {
      title: "约会柔雾",
      note: "轻盈材质 · 同色呼应",
      styles: ["甜美", "极简", "复古"],
      categories: ["其他", "鞋", "配饰"],
      tone: "#a08bd0",
      glyph: "✧",
    },
  ];

  const byId = {};
  RAW.forEach(function (item) { byId[item.id] = item; });

  // 衣橱的一级分类（下装包含原来的「裤子」；配饰之外同类互斥）。
  const SLOTS = ["帽子", "鞋", "上衣", "下装", "外套", "配饰", "袜子", "连衣裙", "其他"];
  const SUBS = {
    下装: ["长裤", "短裤", "短裙", "长裙"],
    配饰: ["戒指", "项链", "耳环", "手链", "包", "围巾", "其他"],
  };

  function slotOf(item) {
    if (!item) return "";
    var cat = item.category || "";
    if (cat === "裤子") return "下装";
    // 「其他」是旧数据的兜底值，先按 kind 细分，避免裙装/连衣裙被归进其他。
    if (cat && cat !== "其他" && SLOTS.indexOf(cat) >= 0) return cat;
    if (item.kind === "trousers" || item.kind === "jeans" || item.kind === "skirt") return "下装";
    if (item.kind === "dress" || item.kind === "shirtdress") return "连衣裙";
    if (item.kind === "hat" || item.kind === "cap") return "帽子";
    if (item.kind === "sock" || item.kind === "socks") return "袜子";
    if (["tote", "bag", "scarf", "ring", "necklace", "earring", "bracelet"].indexOf(item.kind) >= 0) return "配饰";
    return "其他";
  }

  function subOf(item) {
    var slot = slotOf(item);
    var name = (item && item.name) || "";
    if (slot === "下装") {
      if (item.kind === "trousers" || item.kind === "jeans" || /裤/.test(name)) {
        return /短裤/.test(name) ? "短裤" : "长裤";
      }
      return /长裙/.test(name) ? "长裙" : "短裙";
    }
    if (slot === "配饰") {
      if (item.kind === "tote" || item.kind === "bag" || /包/.test(name)) return "包";
      if (item.kind === "scarf" || /围巾|丝巾/.test(name)) return "围巾";
      if (item.kind === "ring" || /戒指|指环/.test(name)) return "戒指";
      if (item.kind === "necklace" || /项链/.test(name)) return "项链";
      if (item.kind === "earring" || /耳环|耳钉|耳夹/.test(name)) return "耳环";
      if (item.kind === "bracelet" || /手链|手镯|手串/.test(name)) return "手链";
      return "其他";
    }
    return "";
  }

  function categoryText(item) {
    var slot = slotOf(item);
    var sub = subOf(item);
    return sub ? slot + " · " + sub : slot;
  }

  // 配饰可以多件，其余一级分类同一时间只保留一件。
  function sameSlotConflict(a, b) {
    var sa = slotOf(a);
    var sb = slotOf(b);
    if (!sa || !sb) return false;
    if (sa === "配饰" || sb === "配饰") return false;
    return sa === sb;
  }

  // 推荐优先级：上衣→下装；下装→上衣；外套/鞋→上衣、下装；
  // 帽子/配饰不做品类限制，交给风格、季节、场合等次级因素排序。
  // 一级权重高于次级加分总和，保证「优先推荐」真的排在前面。
  function categoryPriority(coreSlot, itemSlot) {
    if (coreSlot === "帽子" || coreSlot === "配饰") return 0;
    if (itemSlot === "配饰") return 14;
    if (coreSlot === "上衣") {
      if (itemSlot === "下装") return 70;
      if (itemSlot === "连衣裙") return 50;
      return 10;
    }
    if (coreSlot === "下装") {
      if (itemSlot === "上衣") return 70;
      if (itemSlot === "外套") return 20;
      return 10;
    }
    if (coreSlot === "外套" || coreSlot === "鞋") {
      return itemSlot === "上衣" || itemSlot === "下装" ? 70 : 12;
    }
    if (coreSlot === "连衣裙") {
      return itemSlot === "外套" || itemSlot === "鞋" ? 50 : 12;
    }
    if (coreSlot === "袜子") {
      return itemSlot === "鞋" ? 70 : 10;
    }
    return 10;
  }

  function groupOf(item) {
    if (!item) return "其他";
    if (item.category === "鞋") return "鞋包";
    if (item.category === "配饰" || item.kind === "tote" || item.kind === "scarf") return "配饰";
    if (item.kind === "trousers" || item.kind === "jeans" || item.kind === "skirt" || item.kind === "dress" || item.kind === "shirtdress") {
      return "下装";
    }
    if (item.category === "外套") return "外套";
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
    if (key === "category") return !sameSlotConflict(core, item);
    if (key === "color_group") {
      var kin = COLOR_KIN[core.color_group] || [core.color_group];
      return kin.indexOf(item.color_group) >= 0;
    }
    if (key === "material") return item.material === core.material;
    if (key === "pattern") return item.pattern === core.pattern;
    if (key === "style") return overlap(core.style, item.style) > 0;
    if (key === "season") return overlap(core.season, item.season) > 0;
    if (key === "occasion") return overlap(core.occasion, item.occasion) > 0;
    if (key === "fit") {
      var fits = FIT_KIN[core.fit] || [core.fit];
      return fits.indexOf(item.fit) >= 0;
    }
    return false;
  }

  function attrValue(core, key) {
    if (!core) return "";
    if (key === "category") return slotOf(core) || "未知";
    if (key === "color_group") return core.color_group || "未知";
    if (key === "material") return core.material || "未知";
    if (key === "pattern") return core.pattern || "未知";
    if (key === "style") return (core.style || []).join(" / ");
    if (key === "season") return (core.season || []).join(" / ");
    if (key === "occasion") return (core.occasion || []).join(" / ");
    if (key === "fit") return core.fit || "未知";
    return "";
  }

  function scoreItem(core, item, key) {
    var score = 0;
    if (attrMatch(core, item, key)) score += 100;
    score += overlap(item.style, core.style) * 9;
    score += overlap(item.occasion, core.occasion) * 4;
    score += overlap(item.season, core.season) * 2;
    if (item.color_group === core.color_group) score += 4;
    if (item.category !== core.category) score += 1.5;
    if (key === "category") score += categoryPriority(slotOf(core), slotOf(item));
    return score;
  }

  function recommendForAttr(core, key, limit, taken) {
    limit = limit || 4;
    taken = taken || [];
    var takenIds = {};
    taken.forEach(function (t) { takenIds[t.id] = true; });
    return RAW
      .filter(function (item) {
        if (!attrMatch(core, item, key)) return false;
        // 已选单品保留在星云里（用于高亮），只过滤其他同类候选
        if (takenIds[item.id]) return true;
        if (sameSlotConflict(core, item)) return false;
        if (taken.some(function (t) { return sameSlotConflict(t, item); })) return false;
        return true;
      })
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
    if (item.color_group === core.color_group) score += 5;
    if (["白", "灰", "黑", "棕"].indexOf(item.color_group) >= 0) score += 2;
    for (var i = 0; i < selected.length; i++) {
      score += overlap(item.style, selected[i].style) * 2;
      if (item.category !== selected[i].category) score += 2.5;
      if (item.color_group === selected[i].color_group) score += 2;
    }
    if (selected.some(function (s) { return s.id === item.id; })) score -= 500;
    return score;
  }

  function buildSchemes(core, selected, count) {
    count = count || 3;
    var chosen = selected.filter(function (s) { return s.id !== core.id; });
    var pool = RAW.filter(function (item) { return item.id !== core.id; });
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
    if (item.color_group === core.color_group) bits.push("同色系");
    else if ((COLOR_KIN[core.color_group] || []).indexOf(item.color_group) >= 0) bits.push("邻近色");
    if (item.material === core.material) bits.push("同材质");
    if (item.fit === core.fit) bits.push("同廓形");
    var seasonHits = (item.season || []).filter(function (s) { return (core.season || []).indexOf(s) >= 0; });
    if (seasonHits.length) bits.push(seasonHits.join("·") + "适季");
    if (!bits.length) bits.push("风格呼应");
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
    items: RAW,
    byId: byId,
    attrs: ATTRS,
    schemes: SCHEMES,
    SLOTS: SLOTS,
    SUBS: SUBS,
    slotOf: slotOf,
    subOf: subOf,
    categoryText: categoryText,
    sameSlotConflict: sameSlotConflict,
    categoryPriority: categoryPriority,
    groupOf: groupOf,
    attrMatch: attrMatch,
    attrValue: attrValue,
    recommendForAttr: recommendForAttr,
    buildSchemes: buildSchemes,
    relationText: relationText,
    moodOf: moodOf,
  };
})();
