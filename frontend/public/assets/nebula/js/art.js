/* 衣衫有你 · 星云搭配前端
 * 本地衣物插画：全部使用内联 SVG，保证离线可运行。
 * 每个图形采用柔和渐变 + 细线描边，适配星云玻璃拟态界面。
 */
(function () {
  "use strict";

  let uid = 0;

  const SHADOW = '<ellipse cx="100" cy="180" rx="54" ry="7" fill="#6f7cab" opacity=".12"/>';

  function grad(id, p) {
    return (
      '<linearGradient id="' + id + '" x1="20" y1="20" x2="180" y2="185" gradientUnits="userSpaceOnUse">' +
      '<stop offset="0" stop-color="' + p.light + '"/>' +
      '<stop offset=".55" stop-color="' + p.base + '"/>' +
      '<stop offset="1" stop-color="' + p.deep + '"/>' +
      "</linearGradient>"
    );
  }

  function soft(id, p) {
    return (
      '<radialGradient id="' + id + '" cx=".35" cy=".25" r=".8">' +
      '<stop offset="0" stop-color="#ffffff" stop-opacity=".85"/>' +
      '<stop offset="1" stop-color="' + p.base + '" stop-opacity="0"/>' +
      "</radialGradient>"
    );
  }

  const stroke = 'stroke="#ffffff" stroke-opacity=".82" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"';
  const seam = 'fill="none" stroke="#5f6d9e" stroke-opacity=".22" stroke-width="1.15" stroke-linecap="round"';

  function buttons(x, ys, p) {
    return ys
      .map(
        (y) =>
          '<circle cx="' + x + '" cy="' + y + '" r="2.15" fill="#ffffff" stroke="' + p.accent + '" stroke-opacity=".45" stroke-width=".8"/>'
      )
      .join("");
  }

  const KINDS = {
    /* 衬衫 ------------------------------------------------------------- */
    shirt(p, id) {
      const g = "g" + id, s = "s" + id;
      return (
        "<defs>" + grad(g, p) + soft(s, p) + "</defs>" +
        SHADOW +
        '<path d="M73 43 L88 34 Q100 45 112 34 L127 43 L151 56 L166 93 L144 104 L136 84 L138 164 Q100 174 62 164 L64 84 L56 104 L34 93 L49 56 Z" fill="url(#' + g + ')" ' + stroke + "/>" +
        '<path d="M88 34 L100 55 L112 34 L105 29 L100 42 L95 29 Z" fill="' + p.deep + '" opacity=".28"/>' +
        '<path d="M88 34 L100 55 L84 60 L75 44 Z" fill="#ffffff" opacity=".42" stroke="#ffffff" stroke-opacity=".7" stroke-width="1"/>' +
        '<path d="M112 34 L100 55 L116 60 L125 44 Z" fill="#ffffff" opacity=".42" stroke="#ffffff" stroke-opacity=".7" stroke-width="1"/>' +
        '<path d="M100 56 L100 164" ' + seam + "/>" +
        buttons(100, [70, 88, 106, 124, 142], p) +
        '<path d="M64 84 L60 104 M136 84 L140 104" ' + seam + "/>" +
        '<path d="M70 148 Q78 152 86 150 M114 150 Q122 152 130 148" ' + seam + "/>" +
        '<path d="M58 70 L72 78 M142 70 L128 78" fill="none" stroke="#ffffff" stroke-opacity=".45" stroke-width="1.1"/>' +
        '<ellipse cx="82" cy="78" rx="20" ry="26" fill="url(#' + s + ')" opacity=".5"/>'
      );
    },

    /* 针织开衫 --------------------------------------------------------- */
    cardigan(p, id) {
      const g = "g" + id, s = "s" + id;
      return (
        "<defs>" + grad(g, p) + soft(s, p) + "</defs>" +
        SHADOW +
        '<path d="M68 54 L92 44 Q100 58 108 44 L132 54 L148 68 L160 106 L142 114 L134 92 L136 164 Q118 170 102 164 L100 96 L98 164 Q82 170 64 164 L66 92 L58 114 L40 106 L52 68 Z" fill="url(#' + g + ')" ' + stroke + "/>" +
        '<path d="M92 44 Q100 58 108 44" fill="none" stroke="#ffffff" stroke-opacity=".8" stroke-width="2"/>' +
        '<path d="M100 96 L100 164" ' + seam + "/>" +
        '<path d="M68 156 L68 164 M132 156 L132 164" ' + seam + "/>" +
        '<path d="M72 158 L96 158 M104 158 L128 158" fill="none" stroke="#ffffff" stroke-opacity=".5" stroke-width="2.4"/>' +
        buttons(94, [74, 92, 110, 128, 146], p) +
        '<path d="M64 92 Q72 100 80 96 M136 92 Q128 100 120 96" ' + seam + "/>" +
        '<path d="M58 68 L72 78 M142 68 L128 78" fill="none" stroke="#ffffff" stroke-opacity=".45" stroke-width="1.1"/>' +
        '<ellipse cx="80" cy="80" rx="18" ry="26" fill="url(#' + s + ')" opacity=".45"/>'
      );
    },

    /* 阔腿长裤 --------------------------------------------------------- */
    trousers(p, id) {
      const g = "g" + id, s = "s" + id;
      return (
        "<defs>" + grad(g, p) + soft(s, p) + "</defs>" +
        SHADOW +
        '<path d="M64 48 L136 48 L140 72 L138 174 L106 174 L101 104 L99 104 L94 174 L62 174 L60 72 Z" fill="url(#' + g + ')" ' + stroke + "/>" +
        '<rect x="64" y="48" width="72" height="17" rx="5" fill="' + p.light + '" opacity=".55" stroke="#ffffff" stroke-opacity=".7" stroke-width="1"/>' +
        '<path d="M80 53 L80 63 M120 53 L120 63" ' + seam + "/>" +
        '<path d="M100 66 L100 104" ' + seam + "/>" +
        '<path d="M66 78 Q80 86 92 80 M134 78 Q120 86 108 80" ' + seam + "/>" +
        '<path d="M82 68 L82 170 M118 68 L118 170" ' + seam + ' stroke-dasharray="3 7" opacity=".14"/>' +
        '<path d="M68 164 L94 164 M106 164 L132 164" ' + seam + "/>" +
        '<ellipse cx="84" cy="84" rx="20" ry="24" fill="url(#' + s + ')" opacity=".4"/>'
      );
    },

    /* 半身裙 ----------------------------------------------------------- */
    skirt(p, id) {
      const g = "g" + id, s = "s" + id;
      return (
        "<defs>" + grad(g, p) + soft(s, p) + "</defs>" +
        SHADOW +
        '<path d="M72 52 L128 52 L154 168 Q100 182 46 168 Z" fill="url(#' + g + ')" ' + stroke + "/>" +
        '<rect x="72" y="46" width="56" height="12" rx="4" fill="' + p.light + '" opacity=".7" stroke="#ffffff" stroke-opacity=".65" stroke-width="1"/>' +
        '<path d="M82 64 L70 166 M100 64 L100 174 M118 64 L130 166" ' + seam + "/>" +
        '<path d="M62 150 Q100 160 138 150" ' + seam + "/>" +
        '<path d="M78 68 Q100 78 122 68" fill="none" stroke="#ffffff" stroke-opacity=".35" stroke-width="1.2"/>' +
        '<ellipse cx="88" cy="82" rx="22" ry="24" fill="url(#' + s + ')" opacity=".4"/>'
      );
    },

    /* 长风衣 ----------------------------------------------------------- */
    trench(p, id) {
      const g = "g" + id, s = "s" + id;
      return (
        "<defs>" + grad(g, p) + soft(s, p) + "</defs>" +
        SHADOW +
        '<path d="M70 50 L88 42 L100 58 L112 42 L130 50 L148 66 L160 108 L141 116 L134 92 L136 174 Q100 182 64 174 L66 92 L59 116 L40 108 L52 66 Z" fill="url(#' + g + ')" ' + stroke + "/>" +
        '<path d="M88 42 L100 58 L112 42 L105 38 L100 48 L95 38 Z" fill="' + p.deep + '" opacity=".26"/>' +
        '<path d="M82 50 L100 90 L86 104 L72 62 Z" fill="#ffffff" opacity=".32" stroke="#ffffff" stroke-opacity=".55" stroke-width="1"/>' +
        '<path d="M118 50 L100 90 L114 104 L128 62 Z" fill="#ffffff" opacity=".32" stroke="#ffffff" stroke-opacity=".55" stroke-width="1"/>' +
        '<path d="M100 92 L100 178" ' + seam + "/>" +
        '<rect x="64" y="112" width="72" height="10" rx="3" fill="' + p.deep + '" opacity=".55"/>' +
        '<rect x="95" y="109" width="14" height="16" rx="2" fill="none" stroke="#ffffff" stroke-opacity=".8" stroke-width="1.6"/>' +
        buttons(111, [84, 146], p) +
        '<path d="M74 138 Q84 142 90 138 M126 138 Q116 142 110 138" ' + seam + "/>" +
        '<path d="M72 166 L128 166" fill="none" stroke="#ffffff" stroke-opacity=".4" stroke-width="1.4"/>' +
        '<ellipse cx="82" cy="82" rx="20" ry="26" fill="url(#' + s + ')" opacity=".45"/>'
      );
    },

    /* 西装外套 --------------------------------------------------------- */
    blazer(p, id) {
      const g = "g" + id, s = "s" + id;
      return (
        "<defs>" + grad(g, p) + soft(s, p) + "</defs>" +
        SHADOW +
        '<path d="M70 48 L90 40 L100 56 L110 40 L130 48 L148 62 L158 104 L140 112 L134 90 L136 160 Q100 168 64 160 L66 90 L60 112 L42 104 L52 62 Z" fill="url(#' + g + ')" ' + stroke + "/>" +
        '<path d="M90 40 L100 56 L110 40 L104 36 L100 44 L96 36 Z" fill="' + p.deep + '" opacity=".3"/>' +
        '<path d="M84 48 L100 86 L88 100 L74 60 Z" fill="#ffffff" opacity=".3" stroke="#ffffff" stroke-opacity=".55" stroke-width="1"/>' +
        '<path d="M116 48 L100 86 L112 100 L126 60 Z" fill="#ffffff" opacity=".3" stroke="#ffffff" stroke-opacity=".55" stroke-width="1"/>' +
        '<path d="M100 88 L100 164" ' + seam + "/>" +
        buttons(108, [104, 124, 144], p) +
        '<path d="M73 128 L92 125 L93 136 L74 139 Z M127 128 L108 125 L107 136 L126 139 Z" fill="' + p.deep + '" opacity=".28" stroke="#ffffff" stroke-opacity=".35" stroke-width="1"/>' +
        '<path d="M74 156 L96 156 M104 156 L126 156" ' + seam + "/>" +
        '<ellipse cx="80" cy="80" rx="18" ry="24" fill="url(#' + s + ')" opacity=".45"/>'
      );
    },

    /* 连衣裙 ----------------------------------------------------------- */
    dress(p, id) {
      const g = "g" + id, s = "s" + id;
      return (
        "<defs>" + grad(g, p) + soft(s, p) + "</defs>" +
        SHADOW +
        '<path d="M82 40 L94 36 Q100 44 106 36 L118 40 L122 62 L128 96 Q100 106 72 96 L78 62 Z" fill="url(#' + g + ')" ' + stroke + "/>" +
        '<path d="M72 96 L128 96 L152 172 Q100 184 48 172 Z" fill="url(#' + g + ')" opacity=".92" ' + stroke + "/>" +
        '<path d="M82 40 Q78 54 78 62 M118 40 Q122 54 122 62" fill="none" stroke="#ffffff" stroke-opacity=".75" stroke-width="1.8"/>' +
        '<path d="M78 62 Q100 72 122 62" ' + seam + "/>" +
        '<path d="M76 98 Q100 106 124 98" fill="none" stroke="#ffffff" stroke-opacity=".55" stroke-width="1.4"/>' +
        '<path d="M86 106 L76 170 M100 108 L100 178 M114 106 L124 170" ' + seam + "/>" +
        '<path d="M80 68 Q100 78 120 68" fill="none" stroke="#ffffff" stroke-opacity=".3" stroke-width="1"/>' +
        '<ellipse cx="90" cy="112" rx="22" ry="30" fill="url(#' + s + ')" opacity=".4"/>'
      );
    },

    /* 直筒牛仔裤 ------------------------------------------------------- */
    jeans(p, id) {
      const g = "g" + id, s = "s" + id;
      return (
        "<defs>" + grad(g, p) + soft(s, p) + "</defs>" +
        SHADOW +
        '<path d="M66 48 L134 48 L137 70 L135 174 L106 174 L101 106 L99 106 L94 174 L65 174 L63 70 Z" fill="url(#' + g + ')" ' + stroke + "/>" +
        '<rect x="66" y="48" width="68" height="15" rx="4" fill="' + p.light + '" opacity=".45" stroke="#ffffff" stroke-opacity=".55" stroke-width="1"/>' +
        '<path d="M78 52 L78 62 M122 52 L122 62" fill="none" stroke="#ffffff" stroke-opacity=".55" stroke-width="1.2"/>' +
        '<path d="M68 76 Q82 88 94 78 M132 76 Q118 88 106 78" fill="none" stroke="#f3d9a4" stroke-opacity=".75" stroke-width="1.2" stroke-dasharray="2.5 3"/>' +
        '<path d="M100 64 L100 106" fill="none" stroke="#f3d9a4" stroke-opacity=".65" stroke-width="1.1" stroke-dasharray="2.5 3"/>' +
        '<path d="M82 70 L82 170 M118 70 L118 170" ' + seam + ' stroke-dasharray="4 7" opacity=".2"/>' +
        '<path d="M70 148 Q78 152 86 150 M114 150 Q122 152 130 148" fill="none" stroke="#f3d9a4" stroke-opacity=".5" stroke-width="1.1"/>' +
        '<ellipse cx="84" cy="84" rx="18" ry="24" fill="url(#' + s + ')" opacity=".35"/>'
      );
    },

    /* 针织马甲 --------------------------------------------------------- */
    vest(p, id) {
      const g = "g" + id, s = "s" + id;
      return (
        "<defs>" + grad(g, p) + soft(s, p) + "</defs>" +
        SHADOW +
        '<path d="M74 50 Q88 42 94 44 L100 66 L106 44 Q112 42 126 50 L134 84 L130 158 Q100 168 70 158 L66 84 Z" fill="url(#' + g + ')" ' + stroke + "/>" +
        '<path d="M74 50 L100 66 L126 50" fill="none" stroke="#ffffff" stroke-opacity=".75" stroke-width="1.8"/>' +
        '<path d="M70 150 L130 150" ' + seam + "/>" +
        '<path d="M72 154 L72 162 M82 154 L82 162 M92 154 L92 162 M108 154 L108 162 M118 154 L118 162 M128 154 L128 162" fill="none" stroke="#ffffff" stroke-opacity=".45" stroke-width="1.6"/>' +
        '<path d="M80 82 Q100 92 120 82 M78 110 Q100 120 122 110 M80 138 Q100 146 120 138" ' + seam + ' stroke-dasharray="2 6"/>' +
        '<ellipse cx="82" cy="78" rx="16" ry="22" fill="url(#' + s + ')" opacity=".4"/>'
      );
    },

    /* 乐福鞋 ----------------------------------------------------------- */
    loafer(p, id) {
      const g = "g" + id, s = "s" + id;
      return (
        "<defs>" + grad(g, p) + soft(s, p) + "</defs>" +
        SHADOW +
        '<path d="M42 142 Q42 156 60 159 L150 159 Q166 158 168 147 L168 140 L42 140 Z" fill="' + p.deep + '" opacity=".85"/>' +
        '<path d="M42 139 Q44 118 64 106 L112 91 Q142 88 156 111 L164 139 Z" fill="url(#' + g + ')" ' + stroke + "/>" +
        '<path d="M56 137 Q58 120 76 112 L110 100 Q132 97 143 114 L149 137 Z" fill="none" stroke="#ffffff" stroke-opacity=".45" stroke-width="1.2"/>' +
        '<path d="M104 99 Q116 94 124 104 L120 110 Q112 103 102 106 Z" fill="' + p.deep + '" opacity=".45"/>' +
        '<path d="M84 118 Q106 112 128 120" fill="none" stroke="#ffffff" stroke-opacity=".6" stroke-width="2"/>' +
        '<circle cx="106" cy="116" r="2.2" fill="#f3d9a4" opacity=".9"/>' +
        '<path d="M46 146 L164 146" stroke="#ffffff" stroke-opacity=".45" stroke-width="1.2"/>' +
        '<ellipse cx="92" cy="106" rx="26" ry="12" fill="url(#' + s + ')" opacity=".4"/>'
      );
    },

    /* 芭蕾平底鞋 ------------------------------------------------------- */
    flat(p, id) {
      const g = "g" + id, s = "s" + id;
      return (
        "<defs>" + grad(g, p) + soft(s, p) + "</defs>" +
        SHADOW +
        '<path d="M40 148 Q48 138 70 132 L132 124 Q156 124 164 138 L166 147 Q120 154 40 148 Z" fill="url(#' + g + ')" ' + stroke + "/>" +
        '<path d="M40 148 Q100 154 166 147" fill="none" stroke="' + p.deep + '" stroke-opacity=".8" stroke-width="4"/>' +
        '<path d="M58 136 Q64 120 86 116 L124 111 Q144 112 152 130" fill="none" stroke="#ffffff" stroke-opacity=".55" stroke-width="1.2"/>' +
        '<path d="M94 121 Q100 112 108 116 Q104 124 100 128 Q96 124 94 121 Z" fill="' + p.deep + '" opacity=".45"/>' +
        '<path d="M88 121 Q100 114 112 121" fill="none" stroke="#ffffff" stroke-opacity=".8" stroke-width="1.4"/>' +
        '<ellipse cx="88" cy="130" rx="24" ry="8" fill="url(#' + s + ')" opacity=".45"/>'
      );
    },

    /* 托特包 ----------------------------------------------------------- */
    tote(p, id) {
      const g = "g" + id, s = "s" + id;
      return (
        "<defs>" + grad(g, p) + soft(s, p) + "</defs>" +
        SHADOW +
        '<path d="M70 70 Q70 38 100 38 Q130 38 130 70" fill="none" stroke="' + p.accent + '" stroke-width="5" stroke-linecap="round"/>' +
        '<path d="M58 72 Q56 66 64 66 L136 66 Q144 66 142 74 L150 160 Q151 170 140 170 L60 170 Q49 170 50 160 Z" fill="url(#' + g + ')" ' + stroke + "/>" +
        '<path d="M64 82 L136 82" ' + seam + "/>" +
        '<path d="M68 164 L132 164" ' + seam + "/>" +
        '<path d="M78 82 L74 164 M122 82 L126 164" fill="none" stroke="#ffffff" stroke-opacity=".28" stroke-width="1"/>' +
        '<rect x="90" y="104" width="20" height="14" rx="3" fill="' + p.deep + '" opacity=".28" stroke="#ffffff" stroke-opacity=".4" stroke-width="1"/>' +
        '<path d="M60 76 Q70 72 76 76" fill="none" stroke="#ffffff" stroke-opacity=".6" stroke-width="1.4"/>' +
        '<ellipse cx="78" cy="92" rx="18" ry="24" fill="url(#' + s + ')" opacity=".4"/>'
      );
    },

    /* 丝巾 ------------------------------------------------------------- */
    scarf(p, id) {
      const g = "g" + id, s = "s" + id;
      return (
        "<defs>" + grad(g, p) + soft(s, p) + "</defs>" +
        SHADOW +
        '<path d="M48 64 Q80 42 100 66 Q120 90 152 66 Q162 96 146 120 Q120 144 100 118 Q78 94 52 120 Q38 94 48 64 Z" fill="url(#' + g + ')" ' + stroke + "/>" +
        '<path d="M100 66 Q100 94 100 118" ' + seam + ' stroke-dasharray="3 5"/>' +
        '<path d="M56 72 Q82 54 96 72 M144 72 Q118 54 104 72" fill="none" stroke="#ffffff" stroke-opacity=".5" stroke-width="1.3"/>' +
        '<path d="M52 112 Q76 128 96 112 M148 112 Q124 128 104 112" fill="none" stroke="' + p.accent + '" stroke-opacity=".35" stroke-width="1.4"/>' +
        '<ellipse cx="80" cy="82" rx="22" ry="16" fill="url(#' + s + ')" opacity=".4"/>'
      );
    },

    /* 衬衫裙 ----------------------------------------------------------- */
    shirtdress(p, id) {
      const g = "g" + id, s = "s" + id;
      return (
        "<defs>" + grad(g, p) + soft(s, p) + "</defs>" +
        SHADOW +
        '<path d="M82 42 L94 36 L100 50 L106 36 L118 42 L124 70 L142 88 L136 98 L126 88 L130 170 Q100 180 70 170 L74 88 L64 98 L58 88 L76 70 Z" fill="url(#' + g + ')" ' + stroke + "/>" +
        '<path d="M94 36 L100 50 L106 36 L101 32 L100 40 L99 32 Z" fill="' + p.deep + '" opacity=".25"/>' +
        '<path d="M100 52 L100 174" ' + seam + "/>" +
        buttons(100, [70, 88, 106, 124, 142, 160], p) +
        '<rect x="72" y="104" width="56" height="7" rx="2" fill="' + p.deep + '" opacity=".35"/>' +
        '<path d="M78 122 Q84 126 90 122 M110 122 Q116 126 122 122" ' + seam + "/>" +
        '<ellipse cx="84" cy="80" rx="18" ry="26" fill="url(#' + s + ')" opacity=".4"/>'
      );
    },
  };

  function inner(kind, p) {
    const id = ++uid;
    const draw = KINDS[kind] || KINDS.shirt;
    return draw(p, id);
  }

  function svg(kind, p, size) {
    size = size || 240;
    return (
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="' + size + '" height="' + size + '" role="img" aria-hidden="true">' +
      inner(kind, p) +
      "</svg>"
    );
  }

  function dataUrl(kind, p, size) {
    return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg(kind, p, size || 240));
  }

  function group(kind, p) {
    return "<g>" + inner(kind, p) + "</g>";
  }

  window.Art = { svg: svg, dataUrl: dataUrl, group: group };
})();
