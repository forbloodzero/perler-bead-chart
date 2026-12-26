---
name: perler-bead-chart
display_name: 拼豆图纸分色拆解与行列计数
display_name_en: Perler Bead Chart Builder
description: "把拼豆／MARD 色号图纸照片还原成逐格色号矩阵，生成单文件离线 HTML 施工图：色号多选叠加、行列双向数量标注（同色连续 ≥3 颗才标）、黑白转换（灰度视图与打印）、四边格子编号、逐排施工清单、用量核对表、CSV 与 A4 打印卡片。触发词：拼豆图纸、豆豆图、MARD 色号表、perler bead pattern、分色拆解、按颜色拆开、还原色号、统计每色颗数、每排每列标数量、施工清单、图纸改版、A4 打印图纸、黑白图纸。"
description_zh: "上传一张拼豆图纸照片，还原每格色号，生成可离线打开的单文件 HTML 施工图：色号多选叠加、行列双向数量标注、黑白转换（灰度打印）、逐排施工清单、用量核对表、CSV 下载与 A4 打印卡片。照着拼，不用再一格格数。"
description_en: "A perler bead / MARD color chart photo in, a self-contained offline HTML working chart out: multi-select color layers, row and column run-length counts, grayscale B&W mode, edge numbering, per-row checklist, usage table, CSV export and A4 print cards."
version: 1.1.0
author: "forbloodzero"
examples_zh:
  - "把这张拼豆图纸按颜色拆解，每排每列标出数量"
  - "色号要能多选，同色连续 3 颗以上才标数字，再生成施工清单"
  - "在已生成的图纸页面上加一版 A4 单色打印卡片"
examples_en:
  - "Split this perler bead chart by color and mark counts per row and column"
  - "Make color codes multi-select, only mark runs of 3 or more, and add a per-row checklist"
  - "Add A4 single-color print cards to the generated chart page"
---

# 拼豆图纸分色拆解与行列标注

## 用途

把一张 MARD／拼豆色号图纸照片，还原成逐格色号矩阵，再生成一份**单文件、可离线打开**的交互式 HTML 施工图：顶部是用户原图照片，下方可多选色号的分色拆解图，豆子上按规则标数量，配套逐排施工清单、用量核对表、CSV 下载与 A4 横向打印卡片。

## 何时使用

- 用户发来拼豆图纸照片，要求「按颜色拆开 / 分色拆解 / 标出每排每列数量 / 做施工清单」。
- 用户对已有页面提出改版：色号多选、数量标注规则、原图置顶、四边编号、5×5 加粗、打印卡片等。
- 一次处理多张同系列图纸时，逐张独立产出，不要互相覆盖。

## 运行环境与路径约定

- 组装与验证脚本需要 **Node.js**（`scripts/build_page.js`、`scripts/verify_page.js`）。
- 从照片取色、导出放大裁剪图、目视复核渲染需要图像处理能力：**node-canvas 或 Python Pillow 任选其一**，按当前机器能装上的方式来，详见 @references/extraction.md。
- 产出的 HTML 是**单文件、纯浏览器打开**，不依赖任何运行时，可直接发给别人。
- 下文命令里的 `scripts/`、`assets/` 等相对路径均以**本技能目录**为基准：执行前先切换到技能目录，或把路径补全为技能目录的绝对路径（技能加载时会给出 Base directory）。`config.json` 里的相对路径则以运行命令时的工作目录为基准。

**定稿需求、术语定义、口径示例与完整验收清单在 @references/requirements.md，动手前必读。** 该文件是经过用户多轮反馈确认的最终口径；与任何早期描述冲突时以它为准。

## 定稿要求（摘要）

1. **以原图照片为模板**逐格还原，不重排、不改数据；页面**最上端显示用户原图照片**（base64 内嵌、可点击放大），**绝不放自编的重绘「整张图对照」**。
2. **色号可多选**：点选加/减、双击只看一色、Shift 连选、全选/清空/反选；选中色号叠加在同一张图上，右侧每排颗数、下方每列颗数随之更新；「把所选颜色分别出图」生成单色打印卡片。
3. **同一色号在行/列 ≥3 颗才标数量，横纵两个方向都标**：横向标组尾最右一颗、纵向标组尾最下一颗；同一颗上**上半＝横向、下半带下划线＝纵向**；字色随底色自适应并加描边。
4. **数量口径两种都要、可切换、默认「连续段长」**：连续段长只数相邻同色段（被打断重新数）；「整排／整列合计」不要求相邻，标在该排最右／该列最下同色豆上。主图、多选叠加、打印卡片共用同一规则。
5. 沿用：四边格子编号、每第 5 个编号加粗、每 5×5 格加粗分隔线、逐排施工清单、色号用量核对表、两个 CSV、A4 横向打印。数量标注另设「显示／隐藏」开关，拆解图与打印卡片另设「黑白转换（拆解图）」灰度开关（原图照片与 CSV 原始色值不变）。

## 工作流

### Step 1 · 确认口径
需求含糊时（尤其「≥3 颗怎么数」「原图对照图要不要留」）用提问工具一次问清，不要猜。已明确的按定稿执行。

### Step 2 · 从照片还原色号矩阵
按 @references/extraction.md 执行：读标题与图例 → 网格拟合（画 overlay 目视核对）→ 图例色块取色 → 逐格取色 → `ink` 判空白（**先排除右上角「镜像」文字区**）→ 按图例 `qty` 做配额约束分配 → 极近浅色对放大读字后成对互换 → 输出并自检 `DATA`。

产出 `result.json`：

```json
{ "grid": [["A1", null, "B2"]], "legend": [{"code":"B3","hex":"#5d712d","qty":12}] }
```

其中 `grid` 为 NR×NC 矩形、空白 `null`，`legend.qty` 抄自原图统计表；每色计数必须等于 `qty`，总和必须等于标题括号里的数字。

### Step 3 · 组装页面
复制 `assets/config.example.json` 改为每图一份 `config.json`，然后运行：

```bash
node scripts/build_page.js path/to/config.json
```

config 字段：`data`（result.json 路径）、`image`（原图 JPG 路径）、`out`（输出 HTML）、`title`（如 `Sample(1234)`）、`n`（第几张）、`csvPrefix`、`rowRange`、`figRange`，可选 `mirrorNote`、`extra`（追加自定义占位符，需先在 `shell.html` 里加好对应占位）。`rowRange`／`figRange` 省略时按 grid 自动推算。**所有相对路径以运行命令时的工作目录为基准**（不是 config 文件所在目录）。脚本会校验数据自洽、替换全部占位符、做结构自检后写盘。

模板在 `assets/`：`shell.html` 是 HTML+CSS 骨架，`page.js` 是最终版内联脚本（含 `__CSV_PREFIX__` 占位）。**优先改模板再重建，不要在成品 HTML 上叠加补丁**；改版前先备份成品目录，保证可重复重建。

### Step 4 · 验证
```bash
node scripts/verify_page.js --image path/to/original.jpg output/*.html
```
脚本用 vm + DOM mock 真实执行页面脚本，并用**独立实现的标注算法**逐格对照两种口径的位置与数值，同时检查 ≥3 阈值、横纵双向、多选/Shift/双击/全选/反选/清空、分别出图、翻转、黑白转换、显隐、CSV、四边编号、每 5 加粗、5×5 粗线、原图内嵌与数据配额。退出码 0 才算通过。

**逻辑 PASS 之后还要做一次目视复核**：用可用的图像库（node-canvas 或 Python Pillow）按页面脚本真实产出渲染主图（两种口径各一张）和一张稠密色号的打印卡片 PNG，放大检查数字是否清晰、有无被粗线遮挡或裁切。整排合计口径下右侧/底部数字偏密是固有特点，不是 bug。

### Step 5 · 交付
用文件呈现工具打开所有成品 HTML。用户明说不需要的某张，移出交付目录但保留备份，不要直接删除。

## 资源

| 路径 | 内容 |
|---|---|
| `references/requirements.md` | **定稿需求规格**、术语、口径示例、验收清单、明确不要做的事 |
| `references/extraction.md` | 图像识别 SOP、系列版式参数、图像处理环境、12 条踩坑速查 |
| `assets/config.example.json` | 可直接复制修改的配置样例 |
| `assets/shell.html` | HTML+CSS 骨架，含 `__TITLE__ / __NR__ / __NC__ / __NCOLOR__ / __NTOTAL__ / __ROW_RANGE__ / __FIG_RANGE__ / __ORIG_N__ / __ORIG_IMG_SRC__ / __MIRROR_NOTE__ / __DATA_JSON__ / __PAGE_JS__` |
| `assets/page.js` | 最终版页面脚本：色卡多选、`buildMarks(match)` 双口径、黑白转换、四边编号、5×5 粗线、`drawCard` 打印卡片、CSV |
| `scripts/build_page.js` | 数据校验 + 模板替换 + 写盘自检 |
| `scripts/verify_page.js` | vm DOM mock + 独立标注算法对照验证 |

## 关键实现约定

- `buildMarks(match)` 接收「当前是否显示该色号」的谓词，返回 `h[r][c]`（横向数量）与 `v[r][c]`（纵向数量）；只在 `>=3` 时填值。`match` 随多选变化，所以数字天然跟着所选色号走。主图、卡片共用它。
- 上半数字用 `.en.en-h`，下半带下划线用 `.en.en-v`；`.bead.mk` 加内描边，按 `light(hex)` 选 `ondark/onlight`。
- 5×5 粗线用绝对定位 `.grid5` 覆盖层（z-index 高于豆、低于数字）；canvas 卡片里**先画粗线、最后画数字**，数字用 `strokeText` 描边。
- 行列颗数（右侧/下方）与豆上 ≥3 数字是**两套独立信息**，不要混用。
- 原图照片不参与翻转与黑白转换；翻转和「黑白转换（拆解图）」只作用于拆解图、色卡/清单/核对表预览与打印卡片，且「黑白转换」按原色明度转灰度并自适应调整豆上数字深浅与描边，不改动 `DATA.legend` 或 CSV 里的原始色值。
