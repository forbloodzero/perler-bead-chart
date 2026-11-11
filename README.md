# perler-bead-chart

把一张 MARD／拼豆色号图纸照片，还原成逐格色号矩阵，再生成一份**单文件、可离线打开**的交互式 HTML 施工图。

> Turn a photo of a MARD/perler bead color chart into a single self-contained HTML working chart with multi-select color layers and row/column run-length counts.

这是一个 [WorkBuddy](https://www.workbuddy.cn/) Skill（技能），也可以当作一套独立的 Node.js 脚本使用。

**免费 · 开源（MIT）· 全程本地运行，不上传任何图片。**

## 它能做什么

- **以原图照片为模板**逐格还原色号，原图置顶内嵌、可点击放大，不重排、不改数据。
- **色号可多选**：点选加/减、双击只看一色、Shift 连选、全选/清空/反选；选中颜色叠加在同一张图上，右侧每排颗数与下方每列颗数实时更新。
- **数量双向标注**：同一色号在行或列连续 ≥3 颗才标数字，横纵两个方向都标；上半为横向、下半带下划线为纵向，字色随底色自适应并加描边。
- **两种计数口径可切换**：默认「连续段长」（相邻同色段，被打断重新数），可切「整排／整列合计」；主图、多选叠加、打印卡片共用同一规则。
- 四边格子编号、每第 5 个编号加粗、5×5 粗线分隔、逐排施工清单、色号用量核对表、两个 CSV 下载、A4 横向单色打印卡片、数量标注显隐开关。
- 成品是**一个 HTML 文件**，不需要服务器、不需要联网，直接双击打开或发给别人即可。

详细口径与验收清单见 [`perler-bead-chart/references/requirements.md`](perler-bead-chart/references/requirements.md)，图像识别 SOP 与踩坑记录见 [`perler-bead-chart/references/extraction.md`](perler-bead-chart/references/extraction.md)。

## 免费使用

本技能**完全免费**，技能市场上架版本与本仓库代码一致，没有付费版、也不做功能阉割。可直接使用、修改、二次分发，商用同样允许（MIT 许可，保留版权与许可声明即可）。

## 隐私

- **所有处理都在本地完成**：读图、取色、矩阵还原、页面生成均由本机的 Node.js／Python 与浏览器执行，不连接任何服务器，不上传图片、色号数据或成品。
- 本仓库与技能包内**不含任何示例图纸或成品页**，只有代码与文档。
- `.gitignore` 默认排除 `output/`、`result.json`、`config.json`，避免误把个人图纸与中间数据提交到公开仓库。
- 成品 HTML 会把原图以 base64 **内嵌**在文件里，转发这个文件等同于转发原图，分享时请留意范围。

## 安装

**方式一 · WorkBuddy 客户端（推荐）**

左侧「专家·技能·连接器」→「技能」→「添加技能」→「上传技能」，选择本仓库的 `perler-bead-chart/` 文件夹（或它的 zip 包）即可，系统会自动完成配置。

**方式二 · 手动放到技能目录**

```bash
# 用户级（所有项目可用）
git clone https://github.com/forbloodzero/perler-bead-chart.git
cp -r perler-bead-chart/perler-bead-chart ~/.workbuddy/skills/

# 或项目级（仅当前项目可用，随仓库共享给协作者）
cp -r perler-bead-chart/perler-bead-chart .workbuddy/skills/
```

**方式三 · 技能市场**

本仓库是源码；同一份代码也会以**免费**形式上架 WorkBuddy 技能市场，上架后可直接搜索安装，无需手动配置。`SKILL.md` 里的 `display_name`、`version` 等字段是市场展示用的，本地使用不受影响。

## 前置依赖

| 用途 | 需要 |
|---|---|
| 组装与验证脚本 `scripts/*.js` | Node.js 18+（仅用内置模块 `fs`/`path`/`vm`，无需 `npm install`） |
| 从照片取色、放大裁剪、目视复核 | `node-canvas` **或** Python `Pillow`，任选其一 |
| 打开成品 HTML | 任意现代浏览器，无依赖 |

如果是在 WorkBuddy 对话里使用，Agent 会自行选择当前机器可用的图像处理方式；两者都不可用时可退化为图片查看 + 人工判读，但精度会下降。

## 快速开始

工作流：照片 → `result.json`（色号矩阵）→ `config.json` → 成品 HTML → 验证。

注意仓库是「外层仓库 + 内层技能目录」两层同名结构，进技能目录要 `cd` 两次：

```bash
git clone https://github.com/forbloodzero/perler-bead-chart.git
cd perler-bead-chart/perler-bead-chart   # 外层是仓库，内层才是技能本体
cp assets/config.example.json config.json
```

编辑 `config.json`（所有相对路径以**运行命令时的工作目录**为基准）：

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

`rowRange`／`figRange` 可省略，脚本会按 grid 自动推算。

`result.json` 的格式（`grid` 必须是矩形，空白用 `null`，`qty` 抄自原图统计表，每色计数必须等于 `qty`）：

```json
{
  "grid": [["A1", null, "B2"], ["B2", "B2", null]],
  "legend": [
    {"code": "A1",  "hex": "#e8d9a0", "qty": 1},
    {"code": "B2", "hex": "#5d712d", "qty": 3}
  ]
}
```

组装并验证：

```bash
node scripts/build_page.js config.json
node scripts/verify_page.js --image path/to/original.jpg output/*.html
```

`build_page.js` 会先严格校验数据自洽、替换模板占位符、做结构自检再写盘；`verify_page.js` 用 `vm` + DOM mock 真实执行页面脚本，并以独立实现的标注算法逐格对照两种口径的位置与数值，退出码 0 才算通过。逻辑 PASS 之后建议再渲染一张主图 PNG 做目视复核，检查数字是否被粗线遮挡或裁切。

## 目录结构

仓库根放文档与许可，技能本体单独放在 `perler-bead-chart/` 子目录：这样该子目录可以原样打包上传技能市场，也不会把 README、LICENSE 混进技能包。

```
perler-bead-chart/
├── .gitignore                    # 排除个人图纸、result.json、config.json、output/
├── README.md                     # 本文件（不进技能包）
├── LICENSE                       # MIT
└── perler-bead-chart/            # 技能本体，可原样打包上传技能市场
    ├── SKILL.md                  # 技能定义：触发条件、工作流、验收口径
    ├── assets/
    │   ├── config.example.json   # 配置样例
    │   ├── shell.html            # HTML + CSS 骨架（含占位符）
    │   └── page.js               # 页面脚本（多选、双口径计数、卡片、CSV）
    ├── references/
    │   ├── requirements.md       # 定稿需求规格与验收清单
    │   └── extraction.md         # 图像识别 SOP、版式参数、踩坑速查
    └── scripts/
        ├── build_page.js         # 数据校验 + 模板替换 + 写盘自检
        └── verify_page.js        # vm DOM mock + 独立算法对照验证
```

改版时**优先改模板再重建**，不要在成品 HTML 上叠加补丁；重建前先备份成品目录，保证可重复产出。

## 注意事项

- 成品 HTML 会把用户原图以 base64 **内嵌**，请确认图纸照片可以对外分享；不要误把个人图纸、`result.json`、`config.json` 或 `output/` 提交到公开仓库（`.gitignore` 已默认排除）。
- 色号文字极易误读（如 `C18` 实际是 `C10`），对不放大的色号要生成 8–14 倍放大裁剪再核一遍。
- 右上角「镜像」文字区不是色号，取色判空白前要先排除。
- 行列颗数（右侧／下方）与豆上「≥3 连续」数字是两套独立信息，不要混用。
- 处理多张同系列图纸时逐张独立产出，不要互相覆盖。

## 从本仓库发布到技能市场

把 `perler-bead-chart/` 打成 zip（根目录一层 + 二级子目录，≤3MB），到 [WorkBuddy 开放平台](https://open.workbuddy.cn/)「发布管理 → 技能 → 创建」上传，补齐分类、服务类目与 512×512 头像后提交审核；**审核通过后还需要再点一次「发布」并选择「公开发布」**，用户才能在客户端搜到。字段规范见[官方技能文档](https://open.workbuddy.cn/docs/skill)。

## 反馈与免责

- 问题、建议或识别失败的图纸，欢迎开 [Issue](https://github.com/forbloodzero/perler-bead-chart/issues)。
- 色号由图像取色加图例配额约束还原，**不保证 100% 准确**；开工前请对照页面顶部的原图核对关键色号。
- 图纸版权归原作者所有，本技能只提供拆解与排版工具，不对图纸内容主张任何权利。

## 许可

[MIT](LICENSE) © 2026 forbloodzero — 允许免费使用、修改、再分发，**也允许商业使用与闭源再分发**，唯一要求是保留版权与许可声明。
