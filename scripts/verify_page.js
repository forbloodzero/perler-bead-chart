#!/usr/bin/env node
/**
 * 验证生成的施工图。用 vm + DOM mock 真实执行页面内联脚本，
 * 并用一份「独立实现」逐格对照数量标注的位置和数值（不复用页面脚本的算法）。
 *
 * 用法：
 *   node verify_page.js output/*.html
 *   node verify_page.js --image original.jpg output/图纸.html   # 额外校验内嵌原图确为这张
 *
 * 退出码 0 = 全部通过；1 = 有 FAIL。
 */
const fs = require('fs');
const vm = require('vm');
const path = require('path');

let imagePath = null;
const args = process.argv.slice(2);
if (args[0] === '--image') { args.shift(); imagePath = args.shift(); }
const files = args.filter(f => f.endsWith('.html'));
if (!files.length) { console.error('用法: node verify_page.js [--image <原图>] <html...>'); process.exit(2); }

let failures = 0;
function ok(cond, msg, file) { if (!cond) { failures++; console.log('  FAIL [' + file + '] ' + msg); } }

function expectedGray(hex) {
  const r = parseInt(hex.slice(1, 3), 16), g = parseInt(hex.slice(3, 5), 16), b = parseInt(hex.slice(5, 7), 16);
  const y = Math.max(0, Math.min(255, Math.round((r * 299 + g * 587 + b * 114) / 1000)));
  const s = y.toString(16).padStart(2, '0');
  return '#' + s + s + s;
}

// 独立实现，用来对照页面脚本算出来的标注
function expectedMarks(grid, NR, NC, pred, mode) {
  const h = Array.from({ length: NR }, () => new Array(NC).fill(0));
  const v = Array.from({ length: NR }, () => new Array(NC).fill(0));
  const vis = grid.map(row => row.map(code => !!code && pred(code)));
  if (mode === 'run') {
    for (let r = 0; r < NR; r++) {
      let c = 0;
      while (c < NC) {
        if (!vis[r][c]) { c++; continue; }
        const code = grid[r][c]; let e = c;
        while (e + 1 < NC && vis[r][e + 1] && grid[r][e + 1] === code) e++;
        const L = e - c + 1; if (L >= 3) h[r][e] = L;
        c = e + 1;
      }
    }
    for (let c = 0; c < NC; c++) {
      let r = 0;
      while (r < NR) {
        if (!vis[r][c]) { r++; continue; }
        const code = grid[r][c]; let e = r;
        while (e + 1 < NR && vis[e + 1][c] && grid[e + 1][c] === code) e++;
        const L = e - r + 1; if (L >= 3) v[e][c] = L;
        r = e + 1;
      }
    }
  } else {
    for (let r = 0; r < NR; r++) {
      const cnt = {}, last = {};
      for (let c = 0; c < NC; c++) if (vis[r][c]) { const k = grid[r][c]; cnt[k] = (cnt[k] || 0) + 1; last[k] = c; }
      for (const k in cnt) if (cnt[k] >= 3) h[r][last[k]] = cnt[k];
    }
    for (let c = 0; c < NC; c++) {
      const cnt = {}, last = {};
      for (let r = 0; r < NR; r++) if (vis[r][c]) { const k = grid[r][c]; cnt[k] = (cnt[k] || 0) + 1; last[k] = r; }
      for (const k in cnt) if (cnt[k] >= 3) v[last[k]][c] = cnt[k];
    }
  }
  return { h, v };
}

for (const file of files) {
  const html = fs.readFileSync(file, 'utf8');
  const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)]
    .filter(m => !/\bsrc\s*=/.test(m[1]))
    .map(m => m[2]);
  if (scripts.length !== 2) { ok(false, '脚本数量应为 2，实际 ' + scripts.length, file); continue; }
  let DATA;
  try { DATA = JSON.parse(scripts[0].replace(/^const DATA = /, '').replace(/;$/, '')); }
  catch (e) { ok(false, 'DATA 无法解析: ' + e.message, file); continue; }
  const page = scripts[1];
  const NR = DATA.grid.length, NC = DATA.grid[0].length;
  const total = DATA.legend.reduce((s, l) => s + l.qty, 0);

  // --- 静态结构 ---
  // 交互用例（Shift 连选、9 号色号、四边编号取第 5 个…）需要一定规模才有意义；
  // 小图只做静态检查，否则会误报 FAIL 甚至崩在 t.children[4] 上。
  const fit = NC >= 5 && NR >= 5 && DATA.legend.length >= 10;
  ok(/src="data:image\/(jpeg|png|webp|gif|bmp|avif);base64,/.test(html), '顶部没有内嵌原图照片', file);
  if (imagePath) {
    const ext = path.extname(imagePath).toLowerCase();
    const MIME = {
      '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png',
      '.webp': 'image/webp', '.gif': 'image/gif', '.bmp': 'image/bmp', '.avif': 'image/avif'
    };
    const mime = MIME[ext] || 'image/jpeg';
    const head = 'src="data:' + mime + ';base64,' + fs.readFileSync(imagePath).toString('base64').slice(0, 120);
    ok(html.includes(head), '顶部内嵌的不是指定的原图', file);
  }
  ok(html.indexOf('id="origWrap"') < html.indexOf('id="single"'), '原图面板不在最上端', file);
  ok(!html.includes('id="overMatrix"') && !html.includes('整张图对照') && !page.includes('renderOverview'), '仍残留重绘整图对照', file);
  ok(!html.includes('__CSV_PREFIX__') && !/__[A-Z_]+__/.test(html), '仍有未替换占位符', file);
  ok(html.includes('id="countMode"') && html.includes('value="line"') && html.includes('value="run"'), '缺少双口径切换控件', file);
  ok(html.includes('.grid5{') && html.includes('.en-h{') && html.includes('.en-v{') && html.includes('.tick.b5{'), '缺少网格/数字 CSS', file);
  ok(html.includes('@page{size:A4 landscape'), '缺少 A4 横向打印版式', file);
  for (const id of ['origImg', 'modeHint', 'edgeToggle', 'flip', 'bwMode', 'showAll', 'dlRows', 'dlCounts', 'printBtn',
    'selAll', 'selNone', 'selInvert', 'selCards', 'selCount', 'curBox', 'picker', 'mainMatrix',
    'runs', 'cardTitle', 'cardHint', 'cards', 'sumBody', 'single'])
    ok(html.includes('id="' + id + '"'), 'HTML 缺少 #' + id, file);

  if (!fit) {
    console.log('PASS ' + path.basename(file) + ' | ' + NR + '×' + NC + ' ' + DATA.legend.length + '色 ' + total +
      '颗 | 静态检查通过；规模太小（需 ≥5×5 且 ≥10 色），跳过交互用例，请人工目视复核');
    continue;
  }

  // --- DOM mock ---
  let canvasFills = [];
  const ctx2dTarget = { fillRect() { canvasFills.push(String(ctx2dTarget.fillStyle || '')); } };
  const ctx2d = new Proxy(ctx2dTarget, { get: (t, k) => (k in t ? t[k] : () => {}), set: (t, k, v) => { t[k] = v; return true; } });
  const style = () => new Proxy({ setProperty() {}, removeProperty() {} }, { get: (t, k) => (k in t ? t[k] : ''), set: (t, k, v) => { t[k] = v; return true; } });
  function makeEl(tag) {
    const e = {
      tagName: tag || 'div', style: style(), dataset: {}, children: [], checked: false, className: '', value: 'run',
      appendChild(c) { this.children.push(c); return c; }, removeChild() {}, scrollIntoView() {}, click() {}, focus() {},
      getContext() { return ctx2d; },
      set innerHTML(v) { if (v === '') this.children = []; }, get innerHTML() { return ''; },
      set textContent(v) { this._t = String(v); }, get textContent() { return this._t || ''; },
      set onclick(f) { this._click = f; }, get onclick() { return this._click; },
      set onchange(f) { this._change = f; }, get onchange() { return this._change; }
    };
    e.classList = { toggle(c, on) { e._on = on === undefined ? !e._on : !!on; }, add() {}, remove() {} };
    return e;
  }
  let lastBlob = null; const ids = {};
  const document = { getElementById(id) { return ids[id] || (ids[id] = makeEl()); }, createElement(t) { return makeEl(t); }, body: makeEl('body') };
  function Blob(p) { lastBlob = String(p[0]); }
  const sandbox = { DATA, document, console, Blob, URL: { createObjectURL() { return 'blob:x'; }, revokeObjectURL() {} }, window: { print() {} }, setTimeout: f => f(), Array, Math, JSON, String, Number, parseInt, parseFloat, Object };

  const part = (host, mark) => ids[host].children.find(x => x.dataset && x.dataset.mark === mark);
  const beadsOf = host => part(host, 'board').children.filter(x => typeof x.className === 'string' && x.className.indexOf('bead') === 0);
  const linesOf = host => part(host, 'board').children.filter(x => typeof x.className === 'string' && x.className.indexOf('grid5') === 0);
  const sumMark = (host, mark) => part(host, mark).children.reduce((s, d) => s + (Number(d._t) || 0), 0);
  const onCount = () => ids.picker.children.filter(b => b._on).length;
  const setMode = m => { ids.countMode.value = m; ids.countMode.onchange.call(ids.countMode); };

  function checkMarks(pred, mode, label, strict) {
    const exp = expectedMarks(DATA.grid, NR, NC, pred, mode);
    const bs = beadsOf('mainMatrix');
    let hN = 0, vN = 0, wrong = 0, minVal = 999; const seen = new Set();
    bs.forEach(b => {
      const m = /第 (\d+) 排 · 第 (\d+) 列/.exec(b.title || '');
      if (!m) { wrong++; return; }
      const r = Number(m[1]) - 1, c = Number(m[2]) - 1, key = r + ',' + c;
      if (seen.has(key)) wrong++;
      seen.add(key);
      const eh = b.children.find(x => x.className === 'en en-h');
      const ev = b.children.find(x => x.className === 'en en-v');
      const wantH = exp.h[r][c] >= 3, wantV = exp.v[r][c] >= 3;
      if (wantH) hN++; if (wantV) vN++;
      if (wantH ? (!eh || eh._t !== String(exp.h[r][c])) : !!eh) wrong++;
      if (wantV ? (!ev || ev._t !== String(exp.v[r][c])) : !!ev) wrong++;
      [eh, ev].forEach(x => { if (x) minVal = Math.min(minVal, Number(x._t)); });
    });
    let eh = 0, ev = 0;
    exp.h.forEach(row => row.forEach(x => { if (x >= 3) eh++; }));
    exp.v.forEach(row => row.forEach(x => { if (x >= 3) ev++; }));
    ok(hN === eh, label + ' 横向标注数量不符 ' + hN + '/' + eh, file);
    ok(vN === ev, label + ' 纵向标注数量不符 ' + vN + '/' + ev, file);
    ok(wrong === 0, label + ' 标注位置/内容有 ' + wrong + ' 处错误', file);
    if (strict) ok(eh > 0 && ev > 0, label + ' 行与列都应出现标注', file);
    ok(minVal >= 3, label + ' 出现小于 3 的标注（≥3 阈值失效）', file);
    return { eh, ev };
  }
  function checkFrame(label, checkNums) {
    if (checkNums === undefined) checkNums = true;
    const t = part('mainMatrix', 'topCols'), l = part('mainMatrix', 'leftRows'),
      rr = part('mainMatrix', 'rightRows'), b = part('mainMatrix', 'bottomCols');
    ok(t && t.children.length === NC, label + ' 上方列编号数量不符', file);
    ok(l && l.children.length === NR, label + ' 左侧排编号数量不符', file);
    ok(rr && rr.children.length === NR, label + ' 右侧排编号数量不符', file);
    ok(b && b.children.length === NC, label + ' 下方列编号数量不符', file);
    if (t && l && checkNums) {
      ok(t.children[4].className.indexOf('b5') >= 0 && t.children[3].className.indexOf('b5') < 0, label + ' 每 5 格编号未加粗', file);
      ok(t.children[0]._t === '1' && t.children[NC - 1]._t === String(NC), label + ' 上方列编号内容异常', file);
      ok(b.children[0]._t === '1' && l.children[NR - 1]._t === String(NR), label + ' 四边编号内容异常', file);
    }
    const q = part('mainMatrix', 'rowCount'), cq = part('mainMatrix', 'colCount');
    ok(q && q.children.length === NR && cq && cq.children.length === NC, label + ' 行列颗数容器异常', file);
    const expLines = Math.floor((NC - 1) / 5) + Math.floor((NR - 1) / 5);
    ok(linesOf('mainMatrix').length === expLines, label + ' 5×5 粗线数量不符', file);
  }

  try {
    vm.runInNewContext(page, sandbox, { filename: path.basename(file) + ':inline.js' });
    ok(ids.picker.children.length === DATA.legend.length, '色卡数量不符', file);
    ok(onCount() === 1, '初始应选中 1 个色号', file);
    ok(beadsOf('mainMatrix').length === DATA.legend[0].qty, '初始单色豆数不符', file);
    ok(/连续段长/.test(ids.modeHint._t || ''), '默认口径应为连续段长', file);
    ok(typeof ids.origImg.onclick === 'function', '原图点击放大未绑定', file);
    checkFrame('初始');
    checkMarks(v => v === DATA.legend[0].code, 'run', '初始单色/连续段长');
    ok(sumMark('mainMatrix', 'rowCount') === DATA.legend[0].qty, '单色行列合计不符', file);

    // 用用量最大的色号做「横纵都要有标注」的强断言。
    // 坑：用 legend[0]（常常只有 1–2 颗）会误报 FAIL。
    const dense = DATA.legend.reduce((o, l, i) => l.qty > DATA.legend[o].qty ? i : o, 0);
    const denseCode = DATA.legend[dense].code;
    const onlyDense = () => ids.picker.children[dense].ondblclick();
    onlyDense();
    ok(onCount() === 1 && beadsOf('mainMatrix').length === DATA.legend[dense].qty, '双击稠密色号失效', file);
    const r1 = checkMarks(v => v === denseCode, 'run', '稠密色/连续段长', true);

    setMode('line');
    ok(/整排/.test(ids.modeHint._t || ''), '切换后口径说明未更新', file);
    const r2 = checkMarks(v => v === denseCode, 'line', '稠密色/整排合计', true);
    ok(r2.eh !== r1.eh || r2.ev !== r1.ev, '两种口径的标注结果应不同', file);
    setMode('run');

    ids.selNone.onclick();
    ids.picker.children[0].onclick();
    const picks = [1, 5, 9];
    picks.forEach(i => ids.picker.children[i].onclick());
    const sel = new Set([0, ...picks].map(i => DATA.legend[i].code));
    const expect = [...sel].reduce((s, c) => s + DATA.legend.find(l => l.code === c).qty, 0);
    ok(onCount() === sel.size, '多选后选中数不符', file);
    ok(beadsOf('mainMatrix').length === expect, '多选叠加豆数不符', file);
    checkMarks(v => sel.has(v), 'run', '多选/连续段长');
    setMode('line');
    checkMarks(v => sel.has(v), 'line', '多选/整排合计');
    setMode('run');
    ok(sumMark('mainMatrix', 'rowCount') === expect && sumMark('mainMatrix', 'colCount') === expect, '多选行列合计不符', file);

    const before = onCount();
    ids.picker.children[2].onclick({ shiftKey: true });
    ok(onCount() > before, 'Shift 连选未生效', file);
    ids.picker.children[6].ondblclick();
    ok(onCount() === 1 && beadsOf('mainMatrix').length === DATA.legend[6].qty, '双击只看一色失效', file);
    ids.selAll.onclick();
    ok(beadsOf('mainMatrix').length === total, '全选后应等于整张图', file);
    checkMarks(v => !!v, 'run', '全选/连续段长', true);
    setMode('line');
    checkMarks(v => !!v, 'line', '全选/整排合计', true);
    setMode('run');
    ids.selInvert.onclick();
    ok(onCount() === 0 && beadsOf('mainMatrix').length === 0, '反选清空失效', file);
    ids.selNone.onclick();
    ok(beadsOf('mainMatrix').length === 0 && linesOf('mainMatrix').length > 0, '清空后网格仍在', file);

    ids.selNone.onclick(); onlyDense();
    ok(beadsOf('mainMatrix').some(b => b.children.some(x => x.className === 'en en-h')), '数量标注默认应显示', file);
    ids.edgeToggle.onclick();
    ok(beadsOf('mainMatrix').every(b => !b.children.some(x => x.className === 'en en-h' || x.className === 'en en-v')), '隐藏后仍有数量标注', file);
    ids.edgeToggle.onclick();
    checkMarks(v => v === denseCode, 'run', '重新显示', true);

    ids.selNone.onclick();
    ids.picker.children[7].onclick();
    ids.picker.children[3].onclick();
    ids.selCards.onclick();
    ok(ids.cards.children.length === 2, '所选颜色分别出图数量不符', file);
    ok(/连续段长/.test(ids.cardHint._t || ''), '卡片说明未跟随口径', file);
    setMode('line');
    ok(/整排/.test(ids.cardHint._t || ''), '切换口径后卡片说明未更新', file);
    setMode('run');
    ids.showAll.checked = true; ids.showAll.onchange.call(ids.showAll);
    ok(ids.cards.children.length === DATA.legend.length, '展开全部颜色数量不符', file);
    ids.cards.children[4].children[1].onclick();
    ok(onCount() === 1 && beadsOf('mainMatrix').length === DATA.legend[4].qty, '点卡片回到单选失效', file);

    ids.flip.checked = true; ids.flip.onchange.call(ids.flip);
    checkFrame('翻转后', false);
    ok(part('mainMatrix', 'topCols').children.every((x, i) => x._t === part('mainMatrix', 'bottomCols').children[i]._t), '翻转后上下列编号不一致', file);
    checkMarks(v => v === DATA.legend[4].code, 'run', '翻转后单选');
    onlyDense();
    checkMarks(v => v === denseCode, 'run', '翻转后稠密色', true);
    ids.printBtn.onclick();
    ids.dlRows.onclick();
    ok(lastBlob.split('\r\n').length > 1, '逐排 CSV 为空', file);
    ids.dlCounts.onclick();
    ok(lastBlob.split('\r\n').length === 1 + DATA.legend.length * (NR + NC), '行列统计 CSV 行数不符', file);

    const st = {}; let filled = 0;
    DATA.grid.forEach(row => row.forEach(v => { if (v) { st[v] = (st[v] || 0) + 1; filled++; } }));
    ok(filled === total && DATA.legend.every(l => st[l.code] === l.qty), '色号用量不符', file);
    ok(DATA.legend.every(l => /^#[0-9a-f]{6}$/i.test(l.hex)), '颜色值异常', file);

    // --- 黑白转换（灰度）交互测试 ---
    ok(ids.bwMode.checked === false, '初始应为彩色模式', file);
    ids.selAll.onclick();
    ids.showAll.checked = true; ids.showAll.onchange.call(ids.showAll);
    canvasFills = [];
    ids.bwMode.checked = true; ids.bwMode.onchange.call(ids.bwMode);
    const cmapVerify = {};
    DATA.legend.forEach(l => { cmapVerify[l.code] = l.hex; });
    beadsOf('mainMatrix').forEach(b => {
      const m = /第 (\d+) 排 · 第 (\d+) 列/.exec(b.title || '');
      const code = m ? DATA.grid[Number(m[1]) - 1][Number(m[2]) - 1] : null;
      const gHex = code ? expectedGray(cmapVerify[code]) : '';
      ok(code && b.style.background.toLowerCase() === gHex, '黑白模式下主图豆色未转为灰度 ' + b.style.background, file);
      ok(/^#([0-9a-f]{2})\1\1$/i.test(b.style.background || ''), '黑白模式下主图豆色格式非灰度 ' + b.style.background, file);
    });
    ok(ids.picker.children.every((b, i) => (b.children[0].style.background || '').toLowerCase() === expectedGray(DATA.legend[i].hex)), '黑白模式下色卡色块未转为灰度', file);
    ok(ids.sumBody.children.length === DATA.legend.length, '切换黑白模式后用量核对表行数重复', file);
    ok(ids.sumBody.children.every((tr, i) => (tr.children[0].children[0].style.background || '').toLowerCase() === expectedGray(DATA.legend[i].hex)), '黑白模式下核对表色块未转为灰度', file);
    ok(DATA.legend.every(l => canvasFills.some(c => c.toLowerCase() === expectedGray(l.hex))), '黑白模式下卡片画布缺少灰度填充', file);
    ok(canvasFills.every(c => /^#([0-9a-f]{2})\1\1$/i.test(c)), '黑白模式下卡片画布残留彩色填充', file);
    ok(!ids.origImg.style.filter, '原图照片不应受黑白转换影响', file);
    checkMarks(v => !!v, 'run', '黑白模式/全选', true);

    ids.bwMode.checked = false; ids.bwMode.onchange.call(ids.bwMode);
    ok(beadsOf('mainMatrix').every(b => {
      const m = /第 (\d+) 排 · 第 (\d+) 列/.exec(b.title || '');
      const code = m ? DATA.grid[Number(m[1]) - 1][Number(m[2]) - 1] : null;
      return code && b.style.background.toLowerCase() === cmapVerify[code].toLowerCase();
    }), '关闭黑白模式后主图未恢复原色', file);
    ok(ids.picker.children.every((b, i) => (b.children[0].style.background || '').toLowerCase() === DATA.legend[i].hex.toLowerCase()), '关闭黑白模式后色卡未恢复原色', file);
    ok(ids.sumBody.children.every((tr, i) => (tr.children[0].children[0].style.background || '').toLowerCase() === DATA.legend[i].hex.toLowerCase()), '关闭黑白模式后核对表未恢复原色', file);

    console.log('PASS ' + path.basename(file) + ' | ' + NR + '×' + NC + ' ' + DATA.legend.length + '色 ' + total + '颗' +
      ' | 连续段长 横' + r1.eh + '/纵' + r1.ev + '，整排合计 横' + r2.eh + '/纵' + r2.ev);
  } catch (e) {
    failures++;
    console.log('  RUNTIME ERROR [' + file + ']', e.stack);
  }
}
console.log('\n==== ' + (failures === 0 ? 'ALL ' + files.length + ' PAGE(S) PASS' : failures + ' FAILURES') + ' ====');
process.exit(failures ? 1 : 0);
