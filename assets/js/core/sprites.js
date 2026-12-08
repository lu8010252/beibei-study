/* 原创「字灵」精灵、界面图标、故事示意图。
   全部为原创 SVG 绘制，未使用任何第三方游戏素材。 */
(function () {
  var BB = (window.BB = window.BB || {});
  var U = BB.utils;
  var GC = 0; // 保证同页多个 SVG 的渐变 id 唯一

  var CREATURES = [
    { id: 'beibei',   name: '贝贝', body: '#F2B93C', light: '#FFDE87', dark: '#C9952A', belly: '#FFF3CE', blush: '#E97A4E', eye: '#4A3405', feat: 'star',   scarf: '#2F8F83' },
    { id: 'tuantuan', name: '团团', body: '#EF8350', light: '#FFC39F', dark: '#C8603A', belly: '#FFE3D0', blush: '#D9534F', eye: '#5A2C1C', feat: 'flame' },
    { id: 'yaya',     name: '芽芽', body: '#54AD72', light: '#A6E3B8', dark: '#358556', belly: '#DFF5E5', blush: '#E98B7B', eye: '#1E4A31', feat: 'sprout' },
    { id: 'paopao',   name: '泡泡', body: '#4A8FD0', light: '#A8D2F2', dark: '#2F6BA8', belly: '#DDEEFB', blush: '#E98BA6', eye: '#173E68', feat: 'bubble' },
    { id: 'xingzai',  name: '星仔', body: '#F2C744', light: '#FFE89B', dark: '#C99A20', belly: '#FFF4CC', blush: '#E98A5B', eye: '#4A3608', feat: 'star' },
    { id: 'yunduo',   name: '云朵', body: '#8779CF', light: '#C4B9EE', dark: '#6252A6', belly: '#EDE8FB', blush: '#E98BA8', eye: '#2E2456', feat: 'cloud' },
    { id: 'momo',     name: '墨墨', body: '#2F8F83', light: '#8FD5C6', dark: '#1F6F68', belly: '#D7F0EA', blush: '#E98B7B', eye: '#123F3A', feat: 'ink' },
    { id: 'huomiao',  name: '火苗', body: '#E2604C', light: '#FFB49C', dark: '#B64030', belly: '#FFDCD0', blush: '#F0A24B', eye: '#5A231C', feat: 'flame' },
    { id: 'xiaoyu',   name: '小鱼', body: '#3FA9C9', light: '#A5E0EE', dark: '#2C87A3', belly: '#D9F3F8', blush: '#E98BA6', eye: '#124A5C', feat: 'fin' },
    { id: 'guoguo',   name: '果果', body: '#E07BA8', light: '#FBC0D9', dark: '#B65583', belly: '#FDE6EF', blush: '#E9A05B', eye: '#5A2340', feat: 'berry' },
    { id: 'shishi',   name: '石石', body: '#8C9AA8', light: '#C9D4DE', dark: '#616E7C', belly: '#E6EDF2', blush: '#E98B7B', eye: '#2C3540', feat: 'stone' },
    { id: 'dengdeng', name: '灯灯', body: '#E9A23B', light: '#FFD996', dark: '#B87A22', belly: '#FFF0CE', blush: '#E97A4E', eye: '#4E3408', feat: 'bulb' }
  ];
  var BY_ID = {};
  CREATURES.forEach(function (c) { BY_ID[c.id] = c; });

  function starPts(cx, cy, ro, ri, n) {
    var a = [];
    for (var i = 0; i < n * 2; i++) {
      var ang = -Math.PI / 2 + i * Math.PI / n;
      var r = i % 2 === 0 ? ro : ri;
      a.push((cx + Math.cos(ang) * r).toFixed(1) + ',' + (cy + Math.sin(ang) * r).toFixed(1));
    }
    return a.join(' ');
  }

  function feature(c, kind) {
    switch (kind) {
      case 'sprout':
        return '<rect x="57" y="16" width="6" height="20" rx="3" fill="#358556"/>' +
          '<path d="M58 20 C48 8 38 10 38 17 C38 24 50 26 58 22 Z" fill="#54AD72"/>' +
          '<path d="M62 20 C72 8 82 10 82 17 C82 24 70 26 62 22 Z" fill="#6FC28A"/>';
      case 'flame':
        return '<path d="M60 8 C68 18 74 22 74 30 C74 38 68 42 60 42 C52 42 46 38 46 30 C46 24 50 20 54 16 C55 22 58 22 58 18 C58 14 60 11 60 8 Z" fill="#F5A93C"/>' +
          '<path d="M60 20 C64 26 66 29 66 33 C66 37 63 39 60 39 C57 39 54 37 54 33 C54 29 57 26 60 20 Z" fill="#FFE08A"/>';
      case 'star':
        return '<polygon points="' + starPts(60, 24, 18, 8, 5) + '" fill="#FFD85E" stroke="#C9952A" stroke-width="2" stroke-linejoin="round"/>';
      case 'bubble':
        return '<circle cx="48" cy="22" r="9" fill="#FFFFFF" opacity=".55"/>' +
          '<circle cx="70" cy="16" r="6" fill="#FFFFFF" opacity=".5"/>' +
          '<circle cx="78" cy="30" r="4" fill="#FFFFFF" opacity=".45"/>';
      case 'cloud':
        return '<path d="M40 34 C32 34 30 24 38 21 C39 12 52 10 57 17 C64 8 78 12 79 21 C88 21 90 34 80 34 Z" fill="#FFFFFF" opacity=".85"/>';
      case 'ink':
        return '<path d="M60 8 C66 18 72 25 72 31 C72 38 67 42 60 42 C53 42 48 38 48 31 C48 25 54 18 60 8 Z" fill="#3A4A5C"/>' +
          '<circle cx="56" cy="29" r="3" fill="#FFFFFF" opacity=".45"/>';
      case 'fin':
        return '<path d="M60 10 C68 18 70 26 60 34 C50 26 52 18 60 10 Z" fill="#8FE0EE"/>' +
          '<circle cx="60" cy="14" r="3" fill="#FFFFFF" opacity=".6"/>';
      case 'berry':
        return '<circle cx="50" cy="24" r="9" fill="#D9536F"/><circle cx="70" cy="24" r="9" fill="#E8738C"/>' +
          '<path d="M60 16 C58 8 66 6 70 9 C68 14 64 16 60 16 Z" fill="#54AD72"/>';
      case 'stone':
        return '<path d="M44 34 L48 18 L66 14 L78 24 L76 34 Z" fill="#B7C2CD" stroke="#7A8794" stroke-width="2" stroke-linejoin="round"/>';
      case 'bulb':
        return '<circle cx="60" cy="24" r="14" fill="#FFE08A" stroke="#B87A22" stroke-width="2"/>' +
          '<rect x="55" y="36" width="10" height="5" rx="2" fill="#8A8880"/>' +
          '<path d="M56 12 A9 9 0 0 1 64 12" stroke="#FFFFFF" stroke-width="2" fill="none" opacity=".8"/>';
      default: return '';
    }
  }

  function creatureSvg(id) {
    var c = BY_ID[id] || CREATURES[0];
    var gid = 'bbg' + (++GC);
    var scarf = c.scarf
      ? '<path d="M34 90 Q60 100 86 90 L86 96 Q60 106 34 96 Z" fill="' + c.scarf + '"/>'
      : '';
    return '<svg viewBox="0 0 120 120" width="120" height="120" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid meet" aria-hidden="true">' +
      '<defs><linearGradient id="' + gid + '" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0" stop-color="' + c.light + '"/><stop offset="1" stop-color="' + c.body + '"/></linearGradient></defs>' +
      '<ellipse cx="60" cy="106" rx="34" ry="7" fill="rgba(44,43,53,.13)"/>' +
      feature(c, c.feat) +
      '<rect x="33" y="86" width="19" height="16" rx="8" fill="' + c.dark + '"/>' +
      '<rect x="68" y="86" width="19" height="16" rx="8" fill="' + c.dark + '"/>' +
      '<rect x="20" y="34" width="80" height="68" rx="23" fill="url(#' + gid + ')"/>' +
      '<rect x="27" y="40" width="66" height="16" rx="9" fill="#FFFFFF" opacity=".28"/>' +
      '<path d="M100 58 V79 Q100 102 77 102 H70 Q94 102 94 79 V58 Z" fill="' + c.dark + '" opacity=".20"/>' +
      '<rect x="36" y="58" width="48" height="34" rx="15" fill="' + c.belly + '" opacity=".92"/>' +
      '<ellipse cx="34" cy="76" rx="6.5" ry="3.6" fill="' + c.blush + '" opacity=".5"/>' +
      '<ellipse cx="86" cy="76" rx="6.5" ry="3.6" fill="' + c.blush + '" opacity=".5"/>' +
      '<ellipse cx="46" cy="65" rx="7" ry="8.6" fill="#FFFFFF"/>' +
      '<ellipse cx="74" cy="65" rx="7" ry="8.6" fill="#FFFFFF"/>' +
      '<circle cx="47" cy="66" r="3.6" fill="' + c.eye + '"/>' +
      '<circle cx="75" cy="66" r="3.6" fill="' + c.eye + '"/>' +
      '<circle cx="48.3" cy="64.3" r="1.3" fill="#FFFFFF"/>' +
      '<circle cx="76.3" cy="64.3" r="1.3" fill="#FFFFFF"/>' +
      '<path d="M54 77 Q60 83 66 77" stroke="' + c.eye + '" stroke-width="2.4" fill="none" stroke-linecap="round"/>' +
      scarf +
      '</svg>';
  }

  /* ---------------- UI 图标 ---------------- */
  var ICONS = {
    home: '<path d="M3 10.6 12 3l9 7.6V20a1 1 0 0 1-1 1h-5.5v-6.5h-5V21H4a1 1 0 0 1-1-1z"/>',
    learn: '<path d="M4 5.5h6.5M4 11h6.5M4 16.5h4"/><circle cx="17" cy="15" r="4"/><path d="m20 18 2.5 2.5"/>',
    review: '<path d="M20 11a8 8 0 1 0-2.3 6.2"/><path d="M20 5v6h-6"/><path d="m9 12 2 2 4-4"/>',
    book: '<path d="M12 6.5C9.5 4.5 6 4.3 3 5v13c3-.7 6.5-.5 9 1.5 2.5-2 6-2.2 9-1.5V5c-3-.7-6.5-.5-9 1.5z"/><path d="M12 6.5v13"/>',
    list: '<path d="M8 6h13M8 12h13M8 18h13"/><circle cx="4" cy="6" r="1"/><circle cx="4" cy="12" r="1"/><circle cx="4" cy="18" r="1"/>',
    parent: '<circle cx="12" cy="8" r="3.5"/><path d="M4.5 20c0-4 3.4-6 7.5-6s7.5 2 7.5 6"/>',
    star: '<path d="m12 2.8 2.8 5.9 6.4.9-4.6 4.5 1.1 6.4-5.7-3-5.7 3 1.1-6.4-4.6-4.5 6.4-.9z"/>',
    sound: '<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>',
    volume: '<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16 9a4 4 0 0 1 0 6"/>',
    left: '<path d="M15 5 8 12l7 7"/>',
    right: '<path d="m9 5 7 7-7 7"/>',
    up: '<path d="m5 15 7-7 7 7"/>',
    down: '<path d="m5 9 7 7 7-7"/>',
    check: '<path d="m4 12.5 5 5L20 6.5"/>',
    close: '<path d="M6 6 18 18M18 6 6 18"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    edit: '<path d="M4 20h4l10-10-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
    upload: '<path d="M12 16V4M7 9l5-5 5 5"/><path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/>',
    download: '<path d="M12 4v12M7 11l5 5 5-5"/><path d="M4 17v2a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-2"/>',
    play: '<path d="M8 5.5v13l11-6.5z"/>',
    lock: '<rect x="4.5" y="10.5" width="15" height="10" rx="2"/><path d="M8 10.5V7a4 4 0 0 1 8 0v3.5"/>',
    sparkle: '<path d="m12 3 1.7 5.3L19 10l-5.3 1.7L12 17l-1.7-5.3L5 10l5.3-1.7z"/><path d="m19 16 .7 2.3L22 19l-2.3.7L19 22l-.7-2.3L16 19l2.3-.7z"/>',
    tv: '<rect x="2.5" y="5" width="19" height="13" rx="2"/><path d="M8 21h8M12 18v3"/><path d="M7 9h4"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M19.1 4.9 17 7M7 17l-2.1 2.1"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/><path d="M10 11v6M14 11v6"/>',
    eye: '<path d="M2 12s3.8-6 10-6 10 6 10 6-3.8 6-10 6-10-6-10-6z"/><circle cx="12" cy="12" r="2.6"/>',
    eyeoff: '<path d="M3 3l18 18M10.6 6.2A9.8 9.8 0 0 1 12 6c6.2 0 10 6 10 6a17 17 0 0 1-3.1 3.6M6.3 7.7C3.6 9.4 2 12 2 12s3.8 6 10 6a9.6 9.6 0 0 0 3.4-.6"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
    film: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 4v16M17 4v16M3 9h4M3 15h4M17 9h4M17 15h4"/>',
    scissors: '<circle cx="6" cy="6" r="2.5"/><circle cx="6" cy="18" r="2.5"/><path d="M8 7.5 20 20M20 4 8 16.5"/>',
    wand: '<path d="M4 20 16 8M14 4l1 2.5L17.5 8 15 9l-1 2.5L13 9l-2.5-1L13 6.5z"/><path d="M19 13l.6 1.6L21 15l-1.4.4L19 17l-.6-1.6L17 15l1.4-.4z"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    trophy: '<path d="M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3M10 14v3M14 14v3M8 20h8"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.4"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M19.1 4.9l-1.4 1.4M6.3 17.7l-1.4 1.4"/>',
    moon: '<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5z"/>',
    mountain: '<path d="m2 19 7-12 4 6 2.5-3.5L22 19z"/><path d="M7 10.5 9 7l2 3"/>',
    water: '<path d="M12 3c3 4 6 7.5 6 11a6 6 0 0 1-12 0c0-3.5 3-7 6-11z"/>',
    flag: '<path d="M5 21V4M5 4h12l-2 4 2 4H5"/>',
    gift: '<rect x="3" y="9" width="18" height="12" rx="2"/><path d="M3 13h18M12 9v12M12 9c-4 0-6-1-6-3s3-2 6 3c3-5 6-3 6-1s-2 3-6 1z"/>',
    key: '<circle cx="8" cy="15" r="4"/><path d="M11 12 20 3M17 6l2 2M15 8l2 2"/>',
    help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.6 2.6 0 1 1 3.4 2.5c-.8.3-1.1 1-1.1 1.8v.4M12 17v.5"/>',
    chevron: '<path d="m9 6 6 6-6 6"/>',
    copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>',
    save: '<path d="M4 4h13l3 3v13H4z"/><path d="M8 4v6h8V4M8 20v-6h8v6"/>',
    refresh: '<path d="M20 11a8 8 0 1 0-2.3 6.2"/><path d="M20 5v6h-6"/>',
    book2: '<path d="M5 4h11a2 2 0 0 1 2 2v14H7a2 2 0 0 1-2-2z"/><path d="M5 18a2 2 0 0 1 2-2h11"/>',
    pencil: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m14 6 4 4"/>',
    music: '<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',
    user: '<circle cx="12" cy="8" r="3.5"/><path d="M4.5 20c0-4 3.4-6 7.5-6s7.5 2 7.5 6"/>',
    archive: '<rect x="3" y="4" width="18" height="5" rx="1"/><path d="M5 9v10h14V9M9 13h6"/>'
  };

  function iconSvg(name, size) {
    var body = ICONS[name] || ICONS.info;
    return '<svg class="ico" viewBox="0 0 24 24" width="' + (size || 24) + '" height="' + (size || 24) +
      '" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' + body + '</svg>';
  }

  /* ---------------- 故事示意图 ---------------- */
  var SCENES = {
    sunrise: { sky: ['#FDEBC8', '#F8C98B'], sun: '#F5B840', hillA: '#8FBF9F', hillB: '#6AA37F', ground: '#79AE88', accent: '#FFF0C8' },
    mountain:{ sky: ['#DCEFF6', '#B4DBEA'], sun: '#FFF3D0', hillA: '#9BB4C6', hillB: '#718EA6', ground: '#8FB09B', accent: '#FFFFFF' },
    river:   { sky: ['#DDF2F6', '#BCE6EE'], sun: '#FFE9A8', hillA: '#9AC9AE', hillB: '#6FA98A', ground: '#7FB79A', water: '#63BCD4', accent: '#FFFFFF' },
    moon:    { sky: ['#303C60', '#4C5880'], sun: '#FBE9A8', hillA: '#43517A', hillB: '#333E60', ground: '#2E3A5C', accent: '#FFF6D8', night: true },
    forest:  { sky: ['#EAF4DE', '#CFE6BE'], sun: '#F7D986', hillA: '#A9CD9C', hillB: '#79AE7E', ground: '#88B77C', accent: '#FFFFFF' },
    history: { sky: ['#F5E9D3', '#E6D3B4'], sun: '#EBB96A', hillA: '#C0A687', hillB: '#9C8468', ground: '#A9977A', accent: '#FFFAEC' },
    home:    { sky: ['#FFF2DC', '#F8DDB5'], sun: '#F5B840', hillA: '#A9C79B', hillB: '#7FAE86', ground: '#8CBB88', accent: '#FFFFFF' },
    default: { sky: ['#E9F2F7', '#CDE4EE'], sun: '#FFE9A8', hillA: '#A2C7B4', hillB: '#7DA98F', ground: '#8BB99A', accent: '#FFFFFF' }
  };

  /* 导入的故事常用更细的场景名（pond / garden / bedroom…）。
     不必为每个场景都画一套插画：映射到最接近的已有场景，避免全部落到 default 灰图。 */
  var SCENE_ALIAS = {
    garden: 'forest', park: 'forest', yard: 'forest', field: 'forest', farm: 'forest',
    pond: 'river', lake: 'river', sea: 'river',
    sky: 'sunrise', sunny: 'sunrise', sunset: 'sunrise', morning: 'sunrise',
    rain: 'mountain', snow: 'mountain', cloud: 'mountain',
    street: 'home', city: 'home', school: 'home',
    bedroom: 'home', kitchen: 'home', livingroom: 'home', bathroom: 'home', room: 'home',
    night: 'moon'
  };

  function sceneSvg(theme, seed) {
    theme = SCENE_ALIAS[theme] || theme;
    var p = SCENES[theme] || SCENES.default;
    var r = U.rng('scene-' + (theme || '') + '-' + (seed || '0'));
    var gid = 'scg' + (++GC);
    var W = 480, H = 240;
    var s = '<svg viewBox="0 0 ' + W + ' ' + H + '" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' +
      '<defs><linearGradient id="' + gid + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + p.sky[0] + '"/><stop offset="1" stop-color="' + p.sky[1] + '"/></linearGradient></defs>' +
      '<rect width="' + W + '" height="' + H + '" fill="url(#' + gid + ')"/>';

    // 星 / 日月
    if (p.night) {
      for (var i = 0; i < 14; i++) {
        var x = 20 + r() * 440, y = 12 + r() * 95, rr = 1 + r() * 1.6;
        s += '<circle cx="' + x.toFixed(0) + '" cy="' + y.toFixed(0) + '" r="' + rr.toFixed(1) + '" fill="#FFF6D8" opacity="' + (0.5 + r() * 0.5).toFixed(2) + '"/>';
      }
      s += '<circle cx="382" cy="52" r="27" fill="' + p.sun + '"/>' +
           '<circle cx="394" cy="44" r="25" fill="' + p.sky[0] + '" opacity=".9"/>';
    } else {
      s += '<circle cx="' + (90 + r() * 300).toFixed(0) + '" cy="' + (44 + r() * 22).toFixed(0) + '" r="26" fill="' + p.sun + '" opacity=".92"/>';
      for (var c = 0; c < 3; c++) {
        var cx = 40 + r() * 400, cy = 28 + r() * 52, cw = 34 + r() * 26;
        s += '<g opacity=".65"><ellipse cx="' + cx.toFixed(0) + '" cy="' + cy.toFixed(0) + '" rx="' + (cw / 2).toFixed(0) + '" ry="10" fill="#FFFFFF"/>' +
             '<ellipse cx="' + (cx + 14).toFixed(0) + '" cy="' + (cy - 5).toFixed(0) + '" rx="' + (cw / 3).toFixed(0) + '" ry="11" fill="#FFFFFF"/></g>';
      }
    }

    // 远山
    s += '<path d="M0 150 L70 96 L128 140 L196 78 L268 146 L340 92 L408 142 L480 104 L480 240 L0 240 Z" fill="' + p.hillB + '" opacity=".85"/>';
    s += '<path d="M0 176 L88 128 L160 168 L242 118 L318 172 L392 132 L480 170 L480 240 L0 240 Z" fill="' + p.hillA + '"/>';
    // 山顶积雪
    if (theme === 'mountain') {
      s += '<path d="M196 78 L214 96 L204 94 L196 102 L188 94 L178 96 Z" fill="' + p.accent + '" opacity=".9"/>';
      s += '<path d="M340 92 L354 108 L346 106 L340 112 L334 106 L326 108 Z" fill="' + p.accent + '" opacity=".9"/>';
    }

    // 地面 / 水面
    s += '<path d="M0 186 Q120 172 240 188 T480 184 L480 240 L0 240 Z" fill="' + p.ground + '"/>';
    if (p.water) {
      s += '<path d="M0 208 Q120 198 240 210 T480 204 L480 240 L0 240 Z" fill="' + p.water + '" opacity=".9"/>';
      for (var w = 0; w < 5; w++) s += '<path d="M' + (20 + r() * 380).toFixed(0) + ' ' + (218 + r() * 14).toFixed(0) + ' q18 -4 36 0" stroke="#FFFFFF" stroke-width="2" fill="none" opacity=".55"/>';
    }

    // 树 / 屋 / 历史建筑
    if (theme === 'home') {
      s += '<g><rect x="196" y="150" width="88" height="56" rx="4" fill="#F7E3C4" stroke="#B98C63" stroke-width="3"/>' +
           '<path d="M182 152 L240 112 L298 152 Z" fill="#D97B57" stroke="#A85537" stroke-width="3" stroke-linejoin="round"/>' +
           '<rect x="226" y="174" width="28" height="32" rx="3" fill="#8C6B4E"/><rect x="204" y="164" width="18" height="18" rx="3" fill="#9FD3E8" stroke="#B98C63" stroke-width="2"/>' +
           '<rect x="258" y="164" width="18" height="18" rx="3" fill="#9FD3E8" stroke="#B98C63" stroke-width="2"/></g>';
    } else if (theme === 'history') {
      s += '<g opacity=".92"><rect x="150" y="146" width="180" height="12" rx="3" fill="#8E6A4C"/>' +
           '<path d="M138 146 L240 112 L342 146 Z" fill="#9C5B45"/><path d="M150 146 L240 118 L330 146" stroke="#D9A97A" stroke-width="3" fill="none"/>' +
           '<rect x="168" y="158" width="12" height="46" fill="#8E6A4C"/><rect x="228" y="158" width="12" height="46" fill="#8E6A4C"/><rect x="300" y="158" width="12" height="46" fill="#8E6A4C"/>' +
           '<rect x="150" y="204" width="180" height="8" rx="2" fill="#7C5B41"/></g>';
    } else {
      for (var t = 0; t < 5; t++) {
        var tx = 26 + r() * 430, ty = 168 + r() * 22, th = 26 + r() * 20;
        s += '<g><rect x="' + (tx - 3).toFixed(0) + '" y="' + (ty + th * 0.5).toFixed(0) + '" width="6" height="' + (th * 0.5 + 8).toFixed(0) + '" rx="2" fill="#6E5A43"/>' +
             '<path d="M' + (tx - 15).toFixed(0) + ' ' + (ty + th * 0.45).toFixed(0) + ' L' + tx.toFixed(0) + ' ' + (ty - th * 0.45).toFixed(0) + ' L' + (tx + 15).toFixed(0) + ' ' + (ty + th * 0.45).toFixed(0) + ' Z" fill="' + (p.night ? '#2A4A46' : '#4E9A6B') + '"/>' +
             '<path d="M' + (tx - 12).toFixed(0) + ' ' + (ty + th * 0.05).toFixed(0) + ' L' + tx.toFixed(0) + ' ' + (ty - th * 0.7).toFixed(0) + ' L' + (tx + 12).toFixed(0) + ' ' + (ty + th * 0.05).toFixed(0) + ' Z" fill="' + (p.night ? '#356057' : '#65B584') + '"/></g>';
      }
    }

    // 前景小动物剪影（原创方块伙伴）
    var sp = CREATURES[Math.floor(r() * CREATURES.length)];
    s += '<g transform="translate(354 168) scale(.55)" opacity=".95">' +
      '<rect x="0" y="0" width="80" height="68" rx="22" fill="' + sp.body + '"/>' +
      '<rect x="16" y="24" width="48" height="34" rx="15" fill="' + sp.belly + '" opacity=".9"/>' +
      '<ellipse cx="26" cy="31" rx="7" ry="8.6" fill="#FFFFFF"/><ellipse cx="54" cy="31" rx="7" ry="8.6" fill="#FFFFFF"/>' +
      '<circle cx="27" cy="32" r="3.5" fill="' + sp.eye + '"/><circle cx="55" cy="32" r="3.5" fill="' + sp.eye + '"/></g>';

    // 明确的示意图水印
    s += '<text x="' + (W - 12) + '" y="' + (H - 10) + '" text-anchor="end" font-size="12" font-family="sans-serif" fill="rgba(255,255,255,.85)" stroke="rgba(44,43,53,.45)" stroke-width="2" paint-order="stroke">示意图 · 原创绘制</text>';
    s += '</svg>';
    return s;
  }

  BB.sprites = {
    list: CREATURES,
    get: function (id) { return BY_ID[id] || CREATURES[0]; },
    svg: creatureSvg,
    icon: iconSvg,
    scene: sceneSvg,
    nameOf: function (id) { return (BY_ID[id] || CREATURES[0]).name; },
    /* 每个汉字稳定对应一只字灵，便于「收集伙伴」 */
    pick: function (ch) { return CREATURES[U.hash(String(ch)) % CREATURES.length].id; },
    wrap: function (id, cls, style) {
      return '<span class="sprite-wrap ' + (cls || '') + '"' + (style ? ' style="' + style + '"' : '') + '>' + creatureSvg(id) + '</span>';
    }
  };
})();
