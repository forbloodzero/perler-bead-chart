(function () {
  var grid = DATA.grid, legend = DATA.legend;
  var NR = grid.length, NC = grid[0].length, CELL = 16;
  var cmap = {}, gmap = {}, byCode = {}, indexOf = {};
  legend.forEach(function (l, i) {
    cmap[l.code] = l.hex; gmap[l.code] = hex2gray(l.hex); indexOf[l.code] = i;
    byCode[l.code] = { rows: new Array(NR).fill(0), cols: new Array(NC).fill(0), total: 0 };
  });
  for (var r = 0; r < NR; r++) for (var c = 0; c < NC; c++) {
    var code = grid[r][c]; if (!code || !byCode[code]) continue;
    byCode[code].rows[r]++; byCode[code].cols[c]++; byCode[code].total++;
  }
  var rowTotals = new Array(NR).fill(0), colTotals = new Array(NC).fill(0);
  for (var r2 = 0; r2 < NR; r2++) for (var c2 = 0; c2 < NC; c2++) if (grid[r2][c2]) { rowTotals[r2]++; colTotals[c2]++; }

  var selected = {}, anchor = null, flipped = false, bw = false, cardsReady = false, cardsMode = 'all';
  var edgeOn = true, countMode = 'run';   // run = 连续段长(default), line = 整排/整列合计
  var selRows = new Array(NR).fill(0), selCols = new Array(NC).fill(0), selTotal = 0;
  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined) e.textContent = txt; return e; }
  function hex2rgb(h) { return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; }
  function hex2gray(h) {
    var v = hex2rgb(h);
    var y = Math.max(0, Math.min(255, Math.round((v[0] * 299 + v[1] * 587 + v[2] * 114) / 1000)));
    var s = y.toString(16); if (s.length < 2) s = '0' + s;
    return '#' + s + s + s;
  }
  function dispColor(code) { return bw ? gmap[code] : cmap[code]; }
  function light(h) { var v = hex2rgb(h); return (v[0] * 299 + v[1] * 587 + v[2] * 114) / 1000 > 205; }
  function swatch(l, cls) {
    var hex = dispColor(l.code);
    var sw = el('span', cls || 'sw'); sw.style.background = hex;
    if (light(hex)) sw.style.borderColor = '#c9ced6';
    return sw;
  }
  function selList() { return legend.filter(function (l) { return !!selected[l.code]; }); }
  function colLabel(c) { return flipped ? NC - c : c + 1; }

  // ---- marks: only same-code groups with >= 3 beads get a number ----
  // h[r][c] = 横向数量（标在该段/该组最右一颗）
  // v[r][c] = 纵向数量（标在该段/该组最下一颗）
  // 只有当前显示在图上的豆子参与计算，所以数字会跟着所选色号走。
  function buildMarks(match) {
    var h = [], v = [], i;
    for (i = 0; i < NR; i++) { h.push(new Array(NC).fill(0)); v.push(new Array(NC).fill(0)); }
    var r, c, s, cur, code, hit, L, cnt, last, keys, k;

    if (countMode === 'run') {
      // 横向：连续相同色号的一段
      for (r = 0; r < NR; r++) {
        s = -1; cur = null;
        for (c = 0; c <= NC; c++) {
          code = c < NC ? grid[r][c] : null;
          hit = !!code && match(code);
          if (hit && s >= 0 && code === cur) continue;
          if (s >= 0) { L = c - s; if (L >= 3) h[r][c - 1] = L; }
          if (hit) { s = c; cur = code; } else { s = -1; cur = null; }
        }
      }
      // 纵向：连续相同色号的一段
      for (c = 0; c < NC; c++) {
        s = -1; cur = null;
        for (r = 0; r <= NR; r++) {
          code = r < NR ? grid[r][c] : null;
          hit = !!code && match(code);
          if (hit && s >= 0 && code === cur) continue;
          if (s >= 0) { L = r - s; if (L >= 3) v[r - 1][c] = L; }
          if (hit) { s = r; cur = code; } else { s = -1; cur = null; }
        }
      }
    } else {
      // 横向：某一色号在这一排的总颗数（不要求相邻）
      for (r = 0; r < NR; r++) {
        cnt = Object.create(null); last = Object.create(null);
        for (c = 0; c < NC; c++) {
          code = grid[r][c]; if (!code || !match(code)) continue;
          cnt[code] = (cnt[code] || 0) + 1; last[code] = c;
        }
        keys = Object.keys(cnt);
        for (k = 0; k < keys.length; k++) if (cnt[keys[k]] >= 3) h[r][last[keys[k]]] = cnt[keys[k]];
      }
      // 纵向：某一色号在这一列的总颗数
      for (c = 0; c < NC; c++) {
        cnt = Object.create(null); last = Object.create(null);
        for (r = 0; r < NR; r++) {
          code = grid[r][c]; if (!code || !match(code)) continue;
          cnt[code] = (cnt[code] || 0) + 1; last[code] = r;
        }
        keys = Object.keys(cnt);
        for (k = 0; k < keys.length; k++) if (cnt[keys[k]] >= 3) v[last[keys[k]]][c] = cnt[keys[k]];
      }
    }
    return { h: h, v: v };
  }

  function modeText() {
    return countMode === 'run'
      ? '连续段长（默认）：一排或一列里连在一起、色号相同的豆子算一段，段长 ≥3 时把段长标在这一段最右（横向）／最下（纵向）那颗豆子上；被别的色号或空格打断就重新数。'
      : '整排／整列合计：同一色号在某一排（或某一列）里出现 ≥3 颗就标合计，不要求相邻；数字标在这一排最右（或这一列最下）那颗同色豆子上。';
  }

  // ---- multi-select colour picker ----
  var picker = document.getElementById('picker');
  legend.forEach(function (l) {
    var b = el('button', 'chip');
    b.dataset.code = l.code;
    b.title = l.code + ' · ' + l.qty + ' 颗（点击加选／取消，双击只看这一色，Shift 连选一段）';
    var tx = el('span', 'chip-tx'); tx.appendChild(el('b', '', l.code)); tx.appendChild(el('i', '', l.qty));
    b.appendChild(swatch(l)); b.appendChild(tx);
    b.onclick = function (ev) { toggleCode(l.code, !!(ev && ev.shiftKey)); };
    b.ondblclick = function () { selected = {}; selected[l.code] = true; anchor = l.code; update(); };
    picker.appendChild(b);
  });
  function refreshChips() {
    Array.prototype.forEach.call(picker.children, function (b) {
      b.classList.toggle('on', !!selected[b.dataset.code]);
    });
  }
  function refreshPickerSwatches() {
    Array.prototype.forEach.call(picker.children, function (b) {
      var sw = b.children[0]; if (!sw) return;
      var hex = dispColor(b.dataset.code);
      sw.style.background = hex;
      sw.style.borderColor = light(hex) ? '#c9ced6' : 'transparent';
    });
  }
  function toggleCode(code, shift) {
    if (shift && anchor !== null && anchor !== code) {
      var a = indexOf[anchor], b = indexOf[code];
      for (var i = Math.min(a, b); i <= Math.max(a, b); i++) selected[legend[i].code] = true;
    } else {
      if (selected[code]) delete selected[code]; else selected[code] = true;
    }
    anchor = code;
    update();
  }
  function computeSel() {
    selRows.fill(0); selCols.fill(0); selTotal = 0;
    for (var r = 0; r < NR; r++) for (var c = 0; c < NC; c++) {
      var v = grid[r][c]; if (!v || !selected[v]) continue;
      selRows[r]++; selCols[c]++; selTotal++;
    }
  }
  function update() {
    refreshChips(); computeSel();
    renderCur(); renderMain(); renderRuns();
    var n = selList().length;
    document.getElementById('selCount').textContent = '已选 ' + n + ' 个色号 · 共 ' + selTotal + ' 颗';
    if (cardsMode === 'selected' && cardsReady) { cardsReady = false; refreshCards(); }
  }
  function redrawAll() {
    renderMain();
    if (document.getElementById('showAll').checked || cardsMode === 'selected') { cardsReady = false; refreshCards(); }
  }

  // ---- per row / per column totals shown on the right and bottom ----
  function edgeStats(match) {
    var rowCnt = new Array(NR).fill(0), colCnt = new Array(NC).fill(0);
    for (var r = 0; r < NR; r++) for (var c = 0; c < NC; c++) {
      if (!match(grid[r][c])) continue;
      rowCnt[r]++; colCnt[c]++;
    }
    return { rowCnt: rowCnt, colCnt: colCnt };
  }

  // ---- main matrix: 4-side numbers + 5x5 bold grid + >=3 quantity marks ----
  function matrix(container, cellSize) {
    var W = NC * cellSize, H = NR * cellSize;
    var match = function (v) { return !!v && !!selected[v]; };
    var es = edgeStats(match);
    var marks = edgeOn ? buildMarks(match) : null;
    container.innerHTML = '';
    container.style.gridTemplateColumns = '34px ' + W + 'px 42px 34px';
    container.style.gridTemplateRows = '22px ' + H + 'px 22px 22px';

    function corner(col, row, txt) {
      var d = el('div', 'corner', txt); d.style.gridColumn = col; d.style.gridRow = row; container.appendChild(d);
    }
    function ticks(cls, col, row, axis, n, labelFn, size, mark) {
      var box = el('div', 'ticks ' + cls); box.dataset.mark = mark;
      box.style.gridColumn = col; box.style.gridRow = row;
      for (var i = 0; i < n; i++) {
        var bold = (i + 1) % 5 === 0;
        var d = el('div', 'tick' + (bold ? ' b5' : ''), String(labelFn(i)));
        if (axis === 'x') d.style.width = size + 'px'; else d.style.height = size + 'px';
        box.appendChild(d);
      }
      container.appendChild(box); return box;
    }
    ticks('col-ticks', '2', '1', 'x', NC, colLabel, cellSize, 'topCols');
    ticks('row-ticks', '1', '2', 'y', NR, function (i) { return i + 1; }, cellSize, 'leftRows');
    corner('3', '1', '颗数'); corner('4', '1', '排号');
    corner('1', '3', '颗数'); corner('1', '4', '列号');

    var board = el('div', 'board'); board.style.gridColumn = '2'; board.style.gridRow = '2';
    board.dataset.mark = 'board';
    board.style.width = W + 'px'; board.style.height = H + 'px';
    board.style.backgroundSize = cellSize + 'px ' + cellSize + 'px';
    container.appendChild(board);

    for (var r3 = 0; r3 < NR; r3++) for (var c3 = 0; c3 < NC; c3++) {
      var v = grid[r3][c3]; if (!match(v)) continue;
      var hex = dispColor(v);
      var bead = el('div', 'bead'); bead.style.background = hex;
      bead.style.left = ((flipped ? NC - 1 - c3 : c3) * cellSize) + 'px';
      bead.style.top = (r3 * cellSize) + 'px';
      bead.style.width = cellSize + 'px'; bead.style.height = cellSize + 'px';
      var nh = marks ? marks.h[r3][c3] : 0, nv = marks ? marks.v[r3][c3] : 0;
      var showH = nh >= 3, showV = nv >= 3;
      bead.title = '第 ' + (r3 + 1) + ' 排 · 第 ' + (c3 + 1) + ' 列 · ' + v
        + (showH ? ' · 横向 ' + nh + ' 颗' : '') + (showV ? ' · 纵向 ' + nv + ' 颗' : '');
      if (showH || showV) {
        bead.classList.add('mk');
        bead.classList.add(light(hex) ? 'onlight' : 'ondark');
        if (showH) bead.appendChild(el('span', 'en en-h', String(nh)));
        if (showV) bead.appendChild(el('span', 'en en-v', String(nv)));
      }
      board.appendChild(bead);
    }
    // 5x5 heavy grid lines, drawn over the beads
    for (var k = 5; k < NC; k += 5) {
      var lv = el('div', 'grid5 v'); lv.style.left = (k * cellSize - 1) + 'px'; lv.style.top = '0px';
      lv.style.width = '2px'; lv.style.height = H + 'px'; board.appendChild(lv);
    }
    for (var k2 = 5; k2 < NR; k2 += 5) {
      var lh = el('div', 'grid5 h'); lh.style.top = (k2 * cellSize - 1) + 'px'; lh.style.left = '0px';
      lh.style.height = '2px'; lh.style.width = W + 'px'; board.appendChild(lh);
    }

    var rc = el('div', 'ticks row-count'); rc.style.gridColumn = '3'; rc.style.gridRow = '2'; rc.dataset.mark = 'rowCount';
    for (var r4 = 0; r4 < NR; r4++) {
      var n = selRows[r4];
      var d3 = el('div', 'num' + (n ? '' : ' zero'), n ? String(n) : '·');
      d3.style.height = cellSize + 'px'; rc.appendChild(d3);
    }
    container.appendChild(rc);
    var rn = el('div', 'ticks row-ticks alt'); rn.dataset.mark = 'rightRows';
    rn.style.gridColumn = '4'; rn.style.gridRow = '2';
    for (var r5 = 0; r5 < NR; r5++) {
      var d5 = el('div', 'tick' + ((r5 + 1) % 5 === 0 ? ' b5' : ''), String(r5 + 1));
      d5.style.height = cellSize + 'px'; d5.style.width = '34px'; rn.appendChild(d5);
    }
    container.appendChild(rn);
    var cc = el('div', 'ticks col-count'); cc.style.gridColumn = '2'; cc.style.gridRow = '3'; cc.dataset.mark = 'colCount';
    for (var c4 = 0; c4 < NC; c4++) {
      var idx = flipped ? NC - 1 - c4 : c4;
      var n2 = selCols[idx];
      var d4 = el('div', 'num' + (n2 ? '' : ' zero'), n2 ? String(n2) : '·');
      d4.style.width = cellSize + 'px'; cc.appendChild(d4);
    }
    container.appendChild(cc);
    var cn = el('div', 'ticks col-ticks'); cn.dataset.mark = 'bottomCols';
    cn.style.gridColumn = '2'; cn.style.gridRow = '4';
    for (var c5 = 0; c5 < NC; c5++) {
      var d6 = el('div', 'tick' + ((c5 + 1) % 5 === 0 ? ' b5' : ''), String(colLabel(c5)));
      d6.style.width = cellSize + 'px'; d6.style.height = '22px'; cn.appendChild(d6);
    }
    container.appendChild(cn);
  }

  // ---- selected colours: header ----
  function renderCur() {
    var box = document.getElementById('curBox'); box.innerHTML = '';
    var list = selList();
    if (!list.length) box.appendChild(el('span', 'empty', '还没有选色号，点上面的色卡开始（可一次选多个）。'));
    list.forEach(function (l) {
      var ch = el('span', 'curchip'); ch.title = '点一下取消 ' + l.code;
      ch.appendChild(swatch(l));
      ch.appendChild(el('b', '', l.code));
      ch.appendChild(el('i', '', byCode[l.code].total + ' 颗'));
      ch.onclick = function () { delete selected[l.code]; anchor = null; update(); };
      box.appendChild(ch);
    });
    box.appendChild(el('span', 'qty', selTotal + ' 颗 · ' + list.length + ' 色'));
  }
  function renderMain() { matrix(document.getElementById('mainMatrix'), CELL); }

  // ---- per-row run list ----
  function renderRuns() {
    var box = document.getElementById('runs'); box.innerHTML = '';
    var list = selList(), any = false, lines = 0, capped = false;
    for (var r = 0; r < NR; r++) {
      if (!selRows[r]) continue;
      var line = el('div', 'runline');
      line.appendChild(el('span', 'runrow', '第 ' + (r + 1) + ' 排'));
      var det = el('span', 'rundet');
      list.forEach(function (l) {
        var segs = [], s = -1;
        for (var c = 0; c <= NC; c++) {
          var hit = c < NC && grid[r][c] === l.code;
          if (hit && s < 0) s = c;
          if (!hit && s >= 0) { segs.push(s + 1 === c ? (s + 1) + ' 列 ×' + (c - s) : (s + 1) + '–' + c + ' 列 ×' + (c - s)); s = -1; }
        }
        if (!segs.length) return;
        var seg = el('span', 'runseg');
        seg.appendChild(swatch(l)); seg.appendChild(el('em', '', l.code));
        seg.appendChild(el('span', '', segs.join('、')));
        det.appendChild(seg);
      });
      line.appendChild(det);
      line.appendChild(el('span', 'runtot', selRows[r] + ' 颗'));
      box.appendChild(line);
      any = true; lines++;
      if (lines >= 600) { capped = true; break; }
    }
    if (capped) box.appendChild(el('div', 'empty', '这里只列前 600 排；完整清单请用「下载逐排施工清单」。'));
    if (!any && !capped) box.appendChild(el('div', 'empty', '所选颜色没有出现在任何一排。'));
  }

  // ---- one card per colour: same marking rules ----
  function drawCard(cv, code, cell) {
    var padL = 30, padT = 24, padR = 56, padB = 38, W = NC * cell, H = NR * cell, dpr = 2;
    var w = padL + W + padR, h = padT + H + padB;
    cv.width = w * dpr; cv.height = h * dpr; cv.style.width = w + 'px'; cv.style.height = h + 'px';
    var g = cv.getContext('2d'); g.scale(dpr, dpr);
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#eceef1'; g.lineWidth = 0.5;
    for (var i = 0; i <= NC; i++) { g.beginPath(); g.moveTo(padL + i * cell, padT); g.lineTo(padL + i * cell, padT + H); g.stroke(); }
    for (var k = 0; k <= NR; k++) { g.beginPath(); g.moveTo(padL, padT + k * cell); g.lineTo(padL + W, padT + k * cell); g.stroke(); }

    var match = function (v) { return v === code; };
    var es = edgeStats(match);
    var marks = edgeOn ? buildMarks(match) : null;
    var fillHex = dispColor(code);
    var dark = !light(fillHex);
    var labels = [];
    for (var r = 0; r < NR; r++) for (var c = 0; c < NC; c++) {
      if (grid[r][c] !== code) continue;
      var x = padL + (flipped ? NC - 1 - c : c) * cell, y = padT + r * cell;
      g.fillStyle = fillHex; g.fillRect(x, y, cell, cell);
      g.strokeStyle = bw ? 'rgba(0,0,0,.28)' : 'rgba(0,0,0,.10)'; g.lineWidth = bw ? 0.7 : 0.5; g.strokeRect(x + .25, y + .25, cell - .5, cell - .5);
      if (marks) {
        var nh = marks.h[r][c], nv = marks.v[r][c];
        if (nh >= 3) labels.push({ x: x + cell / 2, y: y + 3.6, t: String(nh), v: false });
        if (nv >= 3) labels.push({ x: x + cell / 2, y: y + cell - 3.4, t: String(nv), v: true });
      }
    }
    // 5x5 heavy lines
    g.strokeStyle = 'rgba(51,65,85,.42)'; g.lineWidth = 1.2;
    for (var kk = 5; kk < NC; kk += 5) { g.beginPath(); g.moveTo(padL + kk * cell, padT); g.lineTo(padL + kk * cell, padT + H); g.stroke(); }
    for (var kk2 = 5; kk2 < NR; kk2 += 5) { g.beginPath(); g.moveTo(padL, padT + kk2 * cell); g.lineTo(padL + W, padT + kk2 * cell); g.stroke(); }

    g.textBaseline = 'middle';
    g.textAlign = 'center'; g.fillStyle = '#8b93a1';
    for (var c1 = 0; c1 < NC; c1++) {
      g.font = ((c1 + 1) % 5 === 0 ? 'bold 7px ' : '7px ') + 'system-ui, sans-serif';
      var lb = String(flipped ? NC - c1 : c1 + 1);
      g.fillText(lb, padL + c1 * cell + cell / 2, padT / 2 + 1);
      g.fillText(lb, padL + c1 * cell + cell / 2, padT + H + 28);
    }
    g.textAlign = 'right';
    for (var r1 = 0; r1 < NR; r1++) {
      g.font = ((r1 + 1) % 5 === 0 ? 'bold 7px ' : '7px ') + 'system-ui, sans-serif';
      var rb = String(r1 + 1), yy = padT + r1 * cell + cell / 2;
      g.fillText(rb, padL - 5, yy);
      g.fillText(rb, padL + W + padR - 5, yy);
    }
    g.fillStyle = '#374151'; g.textAlign = 'left'; g.font = '7px system-ui, sans-serif';
    for (var r2 = 0; r2 < NR; r2++) if (es.rowCnt[r2]) g.fillText(String(es.rowCnt[r2]), padL + W + 5, padT + r2 * cell + cell / 2);
    g.textAlign = 'center';
    for (var c2 = 0; c2 < NC; c2++) {
      var idx = flipped ? NC - 1 - c2 : c2;
      if (es.colCnt[idx]) g.fillText(String(es.colCnt[idx]), padL + c2 * cell + cell / 2, padT + H + 10);
    }
    // quantity marks drawn last so heavy lines do not cover them
    g.textAlign = 'center'; g.font = '600 6.5px system-ui, sans-serif';
    g.lineWidth = 1.6; g.lineJoin = 'round';
    g.strokeStyle = dark ? 'rgba(0,0,0,.75)' : 'rgba(255,255,255,.95)';
    g.fillStyle = dark ? '#ffffff' : '#111827';
    labels.forEach(function (o) {
      g.strokeText(o.t, o.x, o.y); g.fillText(o.t, o.x, o.y);
      if (o.v) {
        g.save(); g.strokeStyle = g.fillStyle; g.lineWidth = 0.6;
        g.beginPath(); g.moveTo(o.x - 3, o.y + 2.6); g.lineTo(o.x + 3, o.y + 2.6); g.stroke(); g.restore();
      }
    });
  }
  function renderCards() {
    var box = document.getElementById('cards'); box.innerHTML = '';
    var list = cardsMode === 'selected' ? selList() : legend;
    document.getElementById('cardTitle').textContent = cardsMode === 'selected'
      ? '已选 ' + list.length + ' 种颜色 · 分别出图' : '全部 ' + legend.length + ' 种颜色';
    document.getElementById('cardHint').textContent =
      '四边都有格子编号、每 5×5 格加粗；只有同色号在行/列上达到 3 颗才标数量，横向标在段尾那颗（豆子上半），纵向也标（下半，带下划线）。当前口径：' + modeText()
      + (cardsMode === 'selected' ? ' 打印时每色一页。' : ' 点某张图可只选这一个色号；打印时每种颜色单独一页。');
    if (!list.length) { box.appendChild(el('div', 'empty', '请先在上面的色卡里选择色号。')); return; }
    list.forEach(function (l) {
      var card = el('div', 'card');
      var hd = el('div', 'cardhd');
      hd.appendChild(swatch(l)); hd.appendChild(el('b', '', l.code)); hd.appendChild(el('span', 'cardqty', l.qty + ' 颗'));
      var cv = el('canvas'); drawCard(cv, l.code, 14);
      cv.onclick = function () {
        selected = {}; selected[l.code] = true; anchor = l.code;
        document.getElementById('showAll').checked = false;
        cardsMode = 'all'; cardsReady = false; refreshCards();
        update();
        document.getElementById('single').scrollIntoView({ behavior: 'smooth', block: 'start' });
      };
      card.appendChild(hd); card.appendChild(cv); box.appendChild(card);
    });
  }
  function refreshCards() {
    var show = document.getElementById('showAll').checked || cardsMode === 'selected';
    document.getElementById('cardWrap').style.display = show ? '' : 'none';
    if (show && !cardsReady) { renderCards(); cardsReady = true; }
  }
  function toggleCards() {
    if (document.getElementById('showAll').checked) cardsMode = 'all';
    cardsReady = false; refreshCards();
  }

  // ---- summary table ----
  function renderTable() {
    var tb = document.getElementById('sumBody'); tb.innerHTML = '';
    legend.forEach(function (l) {
      var tr = el('tr');
      var td1 = el('td'); td1.appendChild(swatch(l)); tr.appendChild(td1);
      tr.appendChild(el('td', 'mono', l.code));
      tr.appendChild(el('td', 'mono', String(byCode[l.code].total)));
      tr.appendChild(el('td', 'mono muted', String(l.qty)));
      tr.appendChild(el('td', 'ok', byCode[l.code].total === l.qty ? '一致' : '不一致'));
      tb.appendChild(tr);
    });
  }

  // ---- downloads ----
  function dl(name, lines) {
    var blob = new Blob(['\ufeff' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  }
  document.getElementById('dlRows').onclick = function () {
    var out = [['排', '色号', '颜色', '这一排该色颗数', '连续段（起列-止列×颗数）']];
    for (var r = 0; r < NR; r++) {
      var seen = {}, order = [];
      for (var c = 0; c < NC; c++) { var v = grid[r][c]; if (v && !seen[v]) { seen[v] = 1; order.push(v); } }
      order.forEach(function (code) {
        var segs = [], s = -1;
        for (var c2 = 0; c2 <= NC; c2++) { var hit = c2 < NC && grid[r][c2] === code; if (hit && s < 0) s = c2; if (!hit && s >= 0) { segs.push((s + 1) + '-' + c2 + '×' + (c2 - s)); s = -1; } }
        out.push([r + 1, code, cmap[code], byCode[code].rows[r], segs.join(' ')]);
      });
    }
    dl('__CSV_PREFIX__逐排施工清单.csv', out.map(function (x) { return x.join(','); }));
  };
  document.getElementById('dlCounts').onclick = function () {
    var out = [['色号', '方向', '序号', '颗数']];
    legend.forEach(function (l) {
      for (var i = 0; i < NR; i++) out.push([l.code, '排', i + 1, byCode[l.code].rows[i]]);
      for (var j = 0; j < NC; j++) out.push([l.code, '列', j + 1, byCode[l.code].cols[j]]);
    });
    dl('__CSV_PREFIX__每色行列数量统计.csv', out.map(function (x) { return x.join(','); }));
  };

  // ---- toolbar ----
  document.getElementById('selAll').onclick = function () {
    legend.forEach(function (l) { selected[l.code] = true; }); anchor = null; update();
  };
  document.getElementById('selNone').onclick = function () { selected = {}; anchor = null; update(); };
  document.getElementById('selInvert').onclick = function () {
    var s = {}; legend.forEach(function (l) { if (!selected[l.code]) s[l.code] = true; });
    selected = s; anchor = null; update();
  };
  document.getElementById('selCards').onclick = function () {
    document.getElementById('showAll').checked = false;
    cardsMode = 'selected'; cardsReady = false; refreshCards();
    document.getElementById('cardWrap').scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  document.getElementById('edgeToggle').onclick = function () {
    edgeOn = !edgeOn;
    this.textContent = '数量标注：' + (edgeOn ? '显示' : '隐藏');
    redrawAll();
  };
  document.getElementById('countMode').onchange = function () {
    countMode = this.value === 'line' ? 'line' : 'run';
    document.getElementById('modeHint').textContent = '当前数量口径 · ' + modeText()
      + ' 同一颗豆子上，上半数字＝横向（排方向）数量，下半带下划线＝纵向（列方向）数量；只有 ≥3 颗才标。';
    cardsReady = false;
    renderMain();
    if (document.getElementById('showAll').checked || cardsMode === 'selected') refreshCards();
  };
  document.getElementById('flip').onchange = function () {
    flipped = this.checked; cardsReady = false;
    renderMain(); renderRuns();
    if (document.getElementById('showAll').checked || cardsMode === 'selected') refreshCards();
  };
  document.getElementById('bwMode').onchange = function () {
    bw = !!this.checked;
    document.getElementById('single').classList.toggle('bw', bw);
    refreshPickerSwatches();
    renderCur();
    renderMain();
    renderRuns();
    renderTable();
    cardsReady = false;
    if (document.getElementById('showAll').checked || cardsMode === 'selected') refreshCards();
  };
  document.getElementById('showAll').onchange = toggleCards;
  document.getElementById('printBtn').onclick = function () {
    if (!document.getElementById('showAll').checked && cardsMode !== 'selected') {
      document.getElementById('showAll').checked = true; toggleCards();
    }
    if (!cardsReady) refreshCards();
    setTimeout(function () { window.print(); }, 120);
  };
  var origImg = document.getElementById('origImg');
  if (origImg) origImg.onclick = function () { this.classList.toggle('zoom'); };

  // ---- init ----
  selected[legend[0].code] = true;
  document.getElementById('modeHint').textContent = '当前数量口径 · ' + modeText()
    + ' 同一颗豆子上，上半数字＝横向（排方向）数量，下半带下划线＝纵向（列方向）数量；只有 ≥3 颗才标。';
  renderTable();
  update();
})();
