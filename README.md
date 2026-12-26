# 拼豆图纸分色拆解 · perler-bead-chart

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![WorkBuddy Skill](https://img.shields.io/badge/WorkBuddy-Skill-blueviolet)](https://www.workbuddy.cn/)
[![Node](https://img.shields.io/badge/Node.js-18%2B-43853d?logo=node.js&logoColor=white)](https://nodejs.org/)
[![Free](https://img.shields.io/badge/price-free-brightgreen)](#免费与许可)
[![Offline](https://img.shields.io/badge/runs-100%25%20local-informational)](#隐私)

把一张 MARD／拼豆色号图纸**照片**，还原成逐格色号矩阵，再生成一份**单文件、可离线打开**的交互式 HTML 施工图。

> Turn a photo of a MARD / perler bead color chart into a single self-contained offline HTML working chart, with multi-select color layers and row/column run-length counts.

**免费 · 开源（MIT）· 全程本地运行，不上传任何图片。**

---

## 它解决什么问题

图纸照片上色号密密麻麻，真要动手拼的时候，麻烦的不是看图，是**数豆子**：

- 这一排第 17 颗到第 24 颗是什么色？数到一半就乱了。
- 手头只有 12 颗 `B3`，图上到底要多少颗？
- 拼到第 30 排，想先挑出这一排所有同色豆，得拿手指一行行划。

这个技能把照片变成一张**可以点、可以筛、可以打印**的施工图：选一个色号，只剩这个颜色，每排每列有多少颗直接标在图上；切回全选，又能对着原图逐排核对。**照着拼，不用再一格格数。**

---

## 功能

### 分色与叠加

- **色号多选**：点选加／减、双击只看一色、`Shift` 连选、全选／清空／反选。
- 选中色号**叠加在同一张网格图上**，不切页、不打乱布局，方便对照相邻色块。
- 右侧「每排颗数」与下方「每列颗数」随所选色号**实时更新**。
- 「把所选颜色分别出图」可一次生成单色打印卡片。

### 数量标注（两套口径，可切换）

- **连续段长**（默认）：只数相邻同色段，被打断就重新计数——这是照图拼时的真实手感。
- **整排／整列合计**：不要求相邻，标在该排最右／该列最下同色豆上，适合盘点用量。
- 同一色号在行或列**连续 ≥3 颗才标**，少于 3 颗不标，避免数字糊满图面。
- **横纵双向都标**：横向标组尾最右一颗，纵向标组尾最下一颗；同一颗上**上半＝横向、下半带下划线＝纵向**。字色随底色自适应并加描边。
- 标注可一键显示／隐藏。

### 施工辅助

- **四边格子编号**，每第 5 个编号加粗，**每 5×5 格加粗分隔线**——数格子不用来回找基准。
- **逐排施工清单**：逐排列出所选颜色的连续段（第几排、第几颗到第几颗、共几颗），从上往下照单拼。
- **色号用量核对表**：「拆出数量」（逐格识别后数出来的）与「图上数量」（抄自原图底部统计表）逐项并列，带核对标记，两边必须一致。
- **两个 CSV 导出**：`逐排施工清单.csv` 与 `每色行列数量统计.csv`（带 BOM，Excel 直接打开不乱码）。
- **A4 横向单色打印卡片**：一种颜色单独一页，也可「打印 / 存为 PDF」整本带走。
- **左右翻转**：只作用于拆解图和卡片，原图照片永远保持原方向。
- **黑白转换**：开启「黑白转换（拆解图）」后，主拆解图、色块预览与 A4 单色打印卡片按原色明度实时转为灰度（同步用于打印 / 存为 PDF），豆上数字深浅自适应，顶部原图与 CSV 原始色值保持不变。

### 原图对照

- **以原图照片为模板逐格还原**，不重排、不改数据。
- 页面**最上端显示用户原图照片**，base64 内嵌、可点击放大。
- 不会塞一张自编的「重绘整张图」冒充原图。

### 成品形态

- 输出是**一个 HTML 文件**：无服务器、无联网、无构建、无依赖。
- 双击就能打开，扔进微信发给别人也能打开。

---

## 快速开始

工作流：**照片 → `result.json`（色号矩阵）→ `config.json` → 成品 HTML → 验证**。

> 仓库根就是技能目录：`SKILL.md` 在最外层，`assets/`、`references/`、`scripts/` 是它的同级子目录。

```bash
git clone https://github.com/forbloodzero/perler-bead-chart.git
cd perler-bead-chart
cp assets/config.example.json config.json
```

### 1. 准备 `result.json`

`grid` 必须是矩形，空白用 `null`，`legend.qty` 抄自原图统计表；**每色计数必须等于 `qty`，总和必须等于标题括号里的数字**（脚本会强制校验）。

```json
{
  "grid": [["A1", null, "B2"], ["B2", "B2", null]],
  "legend": [
    { "code": "A1", "hex": "#e8d9a0", "qty": 1 },
    { "code": "B2", "hex": "#5d712d", "qty": 3 }
  ]
}
```

从照片还原矩阵的完整 SOP（网格拟合、图例取色、判空白、配额约束分配、极近浅色对互换）见 [`references/extraction.md`](references/extraction.md)；定稿口径与验收清单见 [`references/requirements.md`](references/requirements.md)。

### 2. 编辑 `config.json`

```json
{
  "data": "result.json",
  "image": "path/to/original.jpg",
  "out": "output/图纸.html",
  "title": "Sample(1234)",
  "n": 2,
  "csvPrefix": "Sample1234-",
  "rowRange": "第 1–40 排",
  "figRange": "第 1–40 排、第 1–38 列"
}
```

`rowRange`／`figRange` 可省略，脚本会按 grid 自动推算。**所有相对路径以运行命令时的工作目录为基准**，不是 config 文件所在目录。

### 3. 组装并验证

```bash
node scripts/build_page.js config.json
node scripts/verify_page.js --image path/to/original.jpg output/*.html
```

| 脚本 | 它做什么 |
|---|---|
| `build_page.js` | 严格校验数据自洽 → 替换模板占位符 → 结构自检 → 写盘 |
| `verify_page.js` | `vm` + DOM mock 真实执行页面脚本，用**独立实现的标注算法**逐格对照两种口径的位置与数值，同时检查 ≥3 阈值、横纵双向、多选交互、CSV、四边编号、5×5 粗线、原图内嵌与数据配额 |

**退出码 0 才算通过。** 逻辑 PASS 之后建议再做一次目视复核：用 `node-canvas` 或 Python `Pillow` 按页面脚本真实产出渲染主图（两种口径各一张）和一张稠密色号的打印卡片 PNG，放大检查数字是否清晰、有无被粗线遮挡或裁切。

---

## 目录结构

**仓库根就是技能目录**：`SKILL.md` 在最外层，clone 下来直接可以当技能用，不需要再往里找一层。

```
perler-bead-chart/                # ← 仓库根 = 技能目录
├── SKILL.md                      # 技能定义：触发条件、工作流、验收口径
├── assets/
│   ├── config.example.json       # 配置样例，复制即用
│   ├── shell.html                # HTML + CSS 骨架（含占位符）
│   └── page.js                   # 页面脚本：多选、双口径计数、卡片、CSV
├── references/
│   ├── requirements.md           # 定稿需求规格、术语、口径示例、验收清单
│   └── extraction.md             # 图像识别 SOP、版式参数、12 条踩坑速查
├── scripts/
│   ├── build_page.js             # 数据校验 + 模板替换 + 写盘自检
│   └── verify_page.js            # vm DOM mock + 独立算法对照验证
├── README.md                     # 本文件
├── LICENSE                       # MIT
├── .gitignore                    # 排除个人图纸、result.json、config.json、output/
└── .gitattributes                # 统一换行符为 LF，标记二进制资源
```

脚本用 `path.resolve(__dirname, '..')` 定位 `assets/`，只要求 `scripts/` 与 `assets/` 同级，**整个文件夹搬到哪都能跑**。

改版时**优先改模板再重建**，不要在成品 HTML 上叠加补丁；重建前先备份成品目录，保证可重复产出。

---

## 作为 WorkBuddy 技能安装

**方式一 · 客户端上传（推荐）**

左侧「专家 · 技能 · 连接器」→「技能」→「添加技能」→「上传技能」，选择本仓库的根目录（或按[下面的打包步骤](#发布到技能市场)做好的 zip），系统会自动完成配置。

**方式二 · 手动放到技能目录**

```bash
git clone https://github.com/forbloodzero/perler-bead-chart.git

# 用户级：所有项目可用
cp -r perler-bead-chart ~/.workbuddy/skills/

# 项目级：仅当前项目可用，随仓库共享给协作者
cp -r perler-bead-chart .workbuddy/skills/
```

clone 下来的文件夹名正好就是 `perler-bead-chart`，可以直接当技能目录用，不用改名。

放好之后直接说「把这张拼豆图纸按颜色拆解，每排每列标出数量」并附上照片即可。

---

## 前置依赖

| 用途 | 需要 |
|---|---|
| 组装与验证脚本 `scripts/*.js` | **Node.js 18+**（只用内置模块 `fs`／`path`／`vm`，**无需 `npm install`**） |
| 从照片取色、放大裁剪、目视复核 | `node-canvas` **或** Python `Pillow`，任选其一 |
| 打开成品 HTML | 任意现代浏览器，零依赖 |

在 WorkBuddy 对话里使用时，Agent 会自行选择当前机器可用的图像处理方式；两者都装不上时可退化为图片查看 + 人工判读，但色号还原精度会下降。

---

## 常见问题

**Q：色号会不会识别错？**
会。色号由图像取色加图例配额约束还原，**不保证 100% 准确**。尤其相近的浅色对（如 `C18` 与 `C10`）极易误读，务必对不放大的色号做 8–14 倍放大裁剪再核一遍。开工前请对照页面顶部的原图核对关键色号。

**Q：为什么「整排合计」口径下数字那么密？**
这是该口径的固有特点，不是 bug。整排合计不要求相邻，长图会有大量数字落在同一列上。日常拼图建议用默认的「连续段长」。

**Q：右上角的「镜像」两个字也被当成色号了？**
已知问题。判空白前必须先排除右上角「镜像」文字区，[`extraction.md`](references/extraction.md) 里专门写了这一条。

**Q：行列颗数和豆上标的数字对不上？**
它们是**两套独立信息**：右侧／下方是该排／该列的合计颗数，豆上的数字是 ≥3 的连续段长。不要混用。

**Q：能一次处理多张图纸吗？**
可以，但**逐张独立产出**，每张一份 `result.json` + 一份 `config.json` + 一个输出目录，不要互相覆盖。

**Q：手机上能打开吗？**
能，成品是纯静态 HTML。但 A4 打印卡片建议在电脑上打印。

---

## 隐私

- **所有处理都在本地完成**：读图、取色、矩阵还原、页面生成均由本机的 Node.js／Python 与浏览器执行，不连接任何服务器，不上传图片、色号数据或成品。
- 本仓库与技能包内**不含任何示例图纸或成品页**，只有代码与文档。
- `.gitignore` 默认排除 `output/`、`result.json`、`config.json`、`verify.png`、`overlay*.png`，避免误把个人图纸与中间数据提交到公开仓库。
- ⚠️ 成品 HTML 会把原图以 base64 **内嵌**在文件里，**转发这个文件等同于转发原图**，分享时请留意范围。

---

## 发布到技能市场

技能市场要求 zip 的根目录下是**一层以技能名命名的文件夹**，`SKILL.md` 在第二层：

```
perler-bead-chart.zip
└── perler-bead-chart/
    ├── SKILL.md
    ├── assets/
    ├── references/
    └── scripts/
```

本仓库的根目录**就是**技能目录，所以不能直接压仓库根（那样 `SKILL.md` 会跑到 zip 第一层，解析会失败）。多绕一步，套个同名外壳：

**macOS / Linux / 装了 `zip` 的 Git Bash**

```bash
git clone https://github.com/forbloodzero/perler-bead-chart.git
cd perler-bead-chart

mkdir -p /tmp/pkg/perler-bead-chart
cp -r SKILL.md assets references scripts /tmp/pkg/perler-bead-chart/
cd /tmp/pkg && zip -r perler-bead-chart.zip perler-bead-chart
```

**Windows PowerShell（没装 `zip` 时用这个）**

```powershell
git clone https://github.com/forbloodzero/perler-bead-chart.git
Set-Location perler-bead-chart

New-Item -ItemType Directory -Force "$env:TEMP\pkg\perler-bead-chart" | Out-Null
Copy-Item SKILL.md, assets, references, scripts "$env:TEMP\pkg\perler-bead-chart" -Recurse -Force
Set-Location "$env:TEMP\pkg"
tar.exe -a -c -f perler-bead-chart.zip perler-bead-chart
```

> ⚠️ **不要用 PowerShell 5.1 的 `Compress-Archive`。** 它写进 zip 的路径分隔符是反斜杠（`perler-bead-chart\SKILL.md`），不符合 zip 规范，市场解析器会把它当成一个名字带反斜杠的根级文件，直接解析失败。`tar.exe` 是 Win10 1803+ 自带的 bsdtar，产出的是标准正斜杠路径。若 `tar` 被 Git 自带的 GNU tar 抢先（报 `-a` 不支持），改用完整路径 `C:\Windows\System32\tar.exe`。

上传前可以自查一下路径分隔符：

```bash
unzip -l perler-bead-chart.zip    # 应该看到 perler-bead-chart/SKILL.md（正斜杠）
```

这样打出来的包不含 `README.md`、`LICENSE`、`.git`，只有技能本体。

到 [WorkBuddy 开放平台](https://open.workbuddy.cn/)「发布管理 → 技能 → 创建」上传，补齐分类、服务类目与 512×512 头像后提交审核；**审核通过后还需要再点一次「发布」并选择「公开发布」**，用户才能在客户端搜到。字段规范见[官方技能文档](https://open.workbuddy.cn/docs/skill)。

> 提醒：官方结构示例里的可选子目录只有 `references/`、`scripts/`、`templates/`，本技能的 `assets/` 不在名单内。若上传时报「解析失败」且定位不到其他原因，可以先把 `assets/` 改名为 `templates/` 并同步改 `SKILL.md`、`scripts/build_page.js` 里的路径再试。

---

## 免费与许可

本技能**完全免费**，技能市场上架版本与本仓库代码一致，没有付费版、也不做功能阉割。可直接使用、修改、二次分发，**商用同样允许**。

[MIT](LICENSE) © 2026 forbloodzero —— 唯一要求是保留版权与许可声明。

图纸版权归原作者所有，本技能只提供拆解与排版工具，不对图纸内容主张任何权利。

---

## English

**perler-bead-chart** is a [WorkBuddy](https://www.workbuddy.cn/) skill (also usable as a plain Node.js toolset) that turns a photo of a MARD / perler bead color chart into a **single self-contained offline HTML working chart**.

- **Multi-select color layers** — click to add/remove, double-click to isolate one color, `Shift`-click for ranges, select-all / clear / invert. Selected colors stack on the same grid so adjacent patches stay comparable.
- **Live row & column counts** — the per-row tally on the right and per-column tally at the bottom update with your selection.
- **Dual counting modes** — default *run-length* (consecutive same-color beads only, restarts when interrupted) or *row/column total*.
- **Bidirectional annotations** — a count is drawn only for runs of **≥3** beads, in both axes: horizontal on the top half of the last bead, vertical (underlined) on the bottom half. Text color adapts to the bead color and gets a stroke.
- **Build aids** — edge numbering bold every 5th index, 5×5 grid separators, per-row checklist, color usage table, two CSV exports, A4 landscape single-color print cards, a grayscale (B&W) toggle for charts and print cards, and a left/right flip that never touches the original photo.
- **Fully local** — no server, no network, no build step. The output is one `.html` file you can double-click or send to a friend.

```bash
git clone https://github.com/forbloodzero/perler-bead-chart.git
cd perler-bead-chart                    # repo root IS the skill directory
cp assets/config.example.json config.json   # then edit paths
node scripts/build_page.js config.json
node scripts/verify_page.js --image path/to/original.jpg output/*.html
```

Requires **Node.js 18+** (built-in modules only, no `npm install`) and optionally `node-canvas` or Python `Pillow` for color extraction. Licensed under [MIT](LICENSE).

---

## 反馈

问题、建议或识别失败的图纸，欢迎开 [Issue](https://github.com/forbloodzero/perler-bead-chart/issues)。
