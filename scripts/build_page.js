#!/usr/bin/env node
/**
 * 把「色号矩阵 DATA + 原图照片」组装成最终的单文件 HTML 施工图。
 *
 * 用法：
 *   node build_page.js path/to/config.json
 *
 * config.json 字段（路径支持绝对/相对，所有相对路径均以运行命令时的工作目录为基准）：
 * {
 *   "data":       "result.json",              // DATA，或直接内联 {grid, legend}
 *   "image":      "original.jpg",            // 用户原图照片（内嵌为 data URI）
 *   "out":        "output/图纸.html",        // 输出路径
 *   "title":      "Sample(1234)",             // 标题里的图纸名
 *   "n":          2,                        // 第几张（原图面板标题用）
 *   "csvPrefix":  "Sample1234-",              // 两个 CSV 下载文件的文件名前缀
 *   "rowRange":   "第 1–40 排",             // 顶部统计卡：图案所在范围
 *   "figRange":   "第 1–40 排、第 1–38 列",  // 页脚：图案范围描述
 *   "mirrorNote": "原图右上角标了「镜像」…"   // 可选，默认给通用说明
 * }
 *
 * DATA 结构：
 *   { "grid": [[色号字符串 | null, ...], ...],        // NR 排 × NC 列，null=空白
 *     "legend": [{"code":"B3","hex":"#5d712d","qty":12}, ...] }  // qty=原图图例标的数量
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const cfgFile = process.argv[2];
if (!cfgFile) {
  console.error('用法: node build_page.js <config.json>');
  process.exit(2);
}
const cfgPath = path.resolve(cfgFile);
const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
const abs = p => path.resolve(p); // 相对路径以 cwd 为基准

function fail(msg) { console.error('BUILD FAILED: ' + msg); process.exit(1); }
for (const k of ['data', 'image', 'out', 'title', 'csvPrefix']) {
  if (cfg[k] === undefined || cfg[k] === '') fail('config 缺少字段 ' + k);
}

// ---- 1. 读取并严格校验 DATA ----
let DATA;
try {
  DATA = typeof cfg.data === 'string'
    ? JSON.parse(fs.readFileSync(abs(cfg.data), 'utf8'))
    : cfg.data;
} catch (e) {
  fail('读不到或解析不了 DATA（' + cfg.data + '）：' + e.message);
}
if (!DATA || !Array.isArray(DATA.grid) || !Array.isArray(DATA.legend)) fail('DATA 需要 grid 与 legend 两个数组');
const grid = DATA.grid, legend = DATA.legend;
const NR = grid.length, NC = grid[0] ? grid[0].length : 0;
if (!NR || !NC) fail('grid 为空');
if (!grid.every(row => Array.isArray(row) && row.length === NC)) fail('grid 必须是矩形（每排列数一致）');
if (!legend.length) fail('legend 为空：至少要有 1 个色号（页面脚本按第一个色号初始化，空图例会开出白页）');

const codes = new Set();
for (const l of legend) {
  if (!/^[A-Za-z0-9]+$/.test(l.code || '')) fail('非法色号: ' + JSON.stringify(l));
  if (codes.has(l.code)) fail('色号重复: ' + l.code);
  codes.add(l.code);
  if (!/^#[0-9a-fA-F]{6}$/.test(l.hex || '')) fail('非法 hex: ' + l.code + ' ' + l.hex);
  if (!Number.isInteger(l.qty) || l.qty < 1) fail('非法 qty: ' + l.code);
}
const counted = {};
let filled = 0;
for (const row of grid) for (const v of row) {
  if (v === null || v === undefined || v === '') continue;
  if (!codes.has(v)) fail('grid 中出现图例里没有的色号: ' + v);
  counted[v] = (counted[v] || 0) + 1;
  filled++;
}
const total = legend.reduce((s, l) => s + l.qty, 0);
if (filled !== total) fail('总豆数不符：grid=' + filled + '，图例合计=' + total);
for (const l of legend) {
  if ((counted[l.code] || 0) !== l.qty) {
    fail('色号 ' + l.code + ' 数量不符：grid=' + (counted[l.code] || 0) + '，图例=' + l.qty);
  }
}

// ---- 2. 原图内嵌 ----
const imgPath = abs(cfg.image);
const ext = path.extname(imgPath).toLowerCase();
const MIME = {
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png',
  '.webp': 'image/webp', '.gif': 'image/gif', '.bmp': 'image/bmp', '.avif': 'image/avif'
};
const mime = MIME[ext];
if (!mime) fail('不支持的原图格式「' + ext + '」：请先转成 JPG / PNG / WebP 再组装');
let imgBuf;
try { imgBuf = fs.readFileSync(imgPath); } catch (e) { fail('读不到原图：' + cfg.image); }
const imgSrc = 'data:' + mime + ';base64,' + imgBuf.toString('base64');

// ---- 3. 模板替换 ----
const shell = fs.readFileSync(path.join(ROOT, 'assets/shell.html'), 'utf8');
const pageJs = fs.readFileSync(path.join(ROOT, 'assets/page.js'), 'utf8');

const firstRow = grid.findIndex(row => row.some(Boolean)) + 1;
const lastRow = grid.reduce((m, row, i) => row.some(Boolean) ? i + 1 : m, 0);
const colOf = c => grid.some(row => !!row[c]);
let firstCol = 0, lastCol = NC - 1;
for (let c = 0; c < NC; c++) if (colOf(c)) { firstCol = c; break; }
for (let c = NC - 1; c >= 0; c--) if (colOf(c)) { lastCol = c; break; }

const defaults = {
  rowRange: '第 ' + firstRow + '–' + lastRow + ' 排',
  figRange: '第 ' + firstRow + '–' + lastRow + ' 排、第 ' + (firstCol + 1) + '–' + (lastCol + 1) + ' 列',
  mirrorNote: '原图右上角标了「镜像」：下方拆解图默认按图片原方向排，可用「左右翻转」看翻面后的方向；原图照片本身不翻转。',
  n: 1
};
const vals = Object.assign({
  __TITLE__: String(cfg.title),
  __NR__: String(NR),
  __NC__: String(NC),
  __NCOLOR__: String(legend.length),
  __NTOTAL__: String(total),
  __ROW_RANGE__: String(cfg.rowRange || defaults.rowRange),
  __FIG_RANGE__: String(cfg.figRange || defaults.figRange),
  __ORIG_N__: String(cfg.n === undefined ? defaults.n : cfg.n),
  __ORIG_IMG_SRC__: imgSrc,
  __MIRROR_NOTE__: String(cfg.mirrorNote || defaults.mirrorNote),
  __DATA_JSON__: JSON.stringify(DATA),
  __PAGE_JS__: pageJs.replace(/__CSV_PREFIX__/g, String(cfg.csvPrefix))
}, cfg.extra || {});

let html = shell;
for (const k of Object.keys(vals)) {
  if (!html.includes(k)) fail('模板缺少占位符 ' + k);
  html = html.split(k).join(vals[k]); // split/join 不解释 $& 等特殊串，比 String.replace 安全
}
const leftover = html.match(/__[A-Z_]+__/g);
if (leftover) fail('仍有未替换占位符: ' + [...new Set(leftover)].join(', '));

// ---- 4. 写盘前的结构自检 ----
// 只认「没有 src 的内联脚本」：模板里若残留 <script src=…> 也不会被算进来。
const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)]
  .filter(m => !/\bsrc\s*=/.test(m[1]))
  .map(m => m[2]);
if (scripts.length !== 2) fail('成品应恰好有 2 段内联脚本，实际 ' + scripts.length);
JSON.parse(scripts[0].replace(/^const DATA = /, '').replace(/;$/, ''));
const page = scripts[1];
for (const kw of ['buildMarks', 'hex2gray', "getElementById('countMode')", "getElementById('bwMode')", "getElementById('origImg')", "getElementById('modeHint')"])
  if (!page.includes(kw)) fail('页面脚本缺少 ' + kw);
if (page.includes('renderOverview') || html.includes('id="overMatrix"') || html.includes('整张图对照'))
  fail('残留重绘整图对照逻辑');
if (html.indexOf('id="origWrap"') > html.indexOf('id="single"')) fail('原图面板不在最上端');
for (const id of ['origImg', 'modeHint', 'edgeToggle', 'flip', 'bwMode', 'showAll', 'dlRows', 'dlCounts', 'printBtn',
  'selAll', 'selNone', 'selInvert', 'selCards', 'selCount', 'curBox', 'picker', 'mainMatrix',
  'runs', 'cardTitle', 'cardHint', 'cards', 'sumBody', 'single', 'countMode'])
  if (!html.includes('id="' + id + '"')) fail('HTML 缺少 #' + id);

const out = abs(cfg.out);
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, html, 'utf8');
console.log('OK ' + out);
console.log('   ' + NR + '×' + NC + ' · ' + legend.length + ' 色 · ' + total + ' 颗 · 原图 ' +
  (Buffer.byteLength(imgSrc, 'utf8') >> 10) + 'KB(base64) · 文件 ' + (Buffer.byteLength(html, 'utf8') >> 10) + 'KB');
