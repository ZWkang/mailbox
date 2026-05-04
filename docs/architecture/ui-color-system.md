# UI Color System

## Rule

项目 UI 颜色以 Radix UI Colors 为准。`@radix-ui/colors` 已经是项目依赖，生产代码从包内 CSS scale 导入，不使用 CDN，也不继续沿用模板里的散装 `oklch(...)` 颜色。

所有业务组件优先消费 Tailwind/shadcn 语义 token，例如 `bg-background`、`bg-card`、`text-muted-foreground`、`border-border`、`ring-ring`、`text-destructive`。不要在业务组件里直接写 `text-gray-*`、`bg-slate-*`、`bg-red-*`、`bg-emerald-*`、hex、`rgba()` 或新的手写色值。

使用 Radix scale 时先判断 UI 层级和状态，再选择颜色。不要把 `primary` 或 `accent` 理解成品牌色，也不要因为引入了某个彩色 scale 就把普通按钮、侧栏工具按钮、选中态或低层级操作做成彩色。

## Source Imports

Radix 文档推荐只导入需要的 scale，然后通过 CSS variables 使用。项目默认在 `src/styles/global.css` 导入这些 scale：

```css
@import "@radix-ui/colors/slate.css";
@import "@radix-ui/colors/slate-dark.css";
@import "@radix-ui/colors/slate-alpha.css";
@import "@radix-ui/colors/slate-dark-alpha.css";
@import "@radix-ui/colors/blue.css";
@import "@radix-ui/colors/blue-dark.css";
@import "@radix-ui/colors/green.css";
@import "@radix-ui/colors/green-dark.css";
@import "@radix-ui/colors/amber.css";
@import "@radix-ui/colors/amber-dark.css";
@import "@radix-ui/colors/red.css";
@import "@radix-ui/colors/red-dark.css";
@import "@radix-ui/colors/black-alpha.css";
@import "@radix-ui/colors/white-alpha.css";
```

Light scale 自动作用于 `:root`、`.light`、`.light-theme`；dark scale 自动作用于 `.dark`、`.dark-theme`。本项目通过 `document.documentElement.classList.add("dark")` 切换暗色模式，因此 Radix dark variables 会跟着生效。

## Project Palette

- Neutral: `slate`，用于 app background、panel、UI element background、hover、active/selected、border、focus ring、muted text、shadow 和大部分邮箱工作台结构。`accent`、`sidebar-accent` 这些低层级 UI token 默认走 neutral 3/4/5；`primary` 是高对比命令按钮 token，默认走 neutral 12/11，不代表品牌色。
- Info: `blue`，只用于明确的信息状态。不要把 blue 当作项目品牌色、默认 accent、默认选中态或默认 focus ring。
- Success: `green`，用于同步成功、已连接、有效状态。
- Warning: `amber`，用于待处理、需要注意但非错误的状态。
- Danger: `red`，用于删除、失败、错误、关闭风险和破坏性动作。
- Alpha: `slate-a*`、`black-a*`、`white-a*`，用于 hover veil、overlay、shadow 和半透明边界。

不要给邮箱业务再发明新的品牌色系。新增颜色前必须先证明现有 neutral / info / success / warning / danger 语义无法表达该状态。

## Visual Discipline

邮箱客户端是重复阅读、搜索、整理和撰写的工作台，不是营销页或展示页。视觉默认追求结构秩序，而不是装饰性创意。

- 信息密度保持中高：列表、工具栏、设置表单和邮件详情要便于扫描，避免大面积装饰留白、过高 hero 字号或卡片堆叠。
- 圆角使用小到中等半径。普通按钮、输入框、列表项、表格、弹窗和设置面板必须像同一个产品；不要默认把所有容器做成超大圆角。
- 层级优先靠 token 化的背景、边框、hover、selected、pressed、focus ring 和排版间距表达。不要用重阴影制造普通层级，关键弹层或强调容器才允许极轻阴影。
- 渐变只允许作为少量强调或品牌性点缀。普通 panel、card、sidebar、toolbar、mail row、settings section 不使用渐变铺底。
- badge/pill 只用于少量明确状态、账号/同步状态或重要元信息。不要把普通标签、按钮、工具项、提示文案都做成 pill。
- 列表、工具栏和侧栏里的普通操作默认低调，优先 ghost/outline/secondary 这类状态表达；只有当前视图唯一主 CTA 才使用高对比实体按钮。
- 视觉验收看整页结构和真实窗口 chrome，尤其是 macOS traffic lights、搜索框、工具栏按钮、分栏宽度、邮件列表行高和详情阅读区，不只看单个组件。

## 12-Step Usage

| Step | Project use |
| --- | --- |
| 1 | app background |
| 2 | subtle background |
| 3 | UI element background |
| 4 | hovered UI element background |
| 5 | active / selected UI element background |
| 6 | subtle borders and separators |
| 7 | UI element border and focus rings |
| 8 | hovered UI element border |
| 9 | solid backgrounds |
| 10 | hovered solid backgrounds |
| 11 | low-contrast text |
| 12 | high-contrast text |

邮箱界面默认克制使用 step 9/10。它们只适合明确的状态型 solid background 场景，例如信息、成功、警告、破坏性状态；不适合普通图标按钮、工具栏按钮、侧栏 chrome、普通选中态或为了“有颜色”而铺装饰背景。默认命令按钮是另一类高对比 primitive，走 `primary` 的 neutral step 12/11。

## Scale Interpretation

Radix 的 12-step scale 是状态模型，不是品牌色替换表。默认判断顺序：

1. 背景和低层级面板先看 step `1` / `2`。
2. 普通组件背景、hover、pressed/selected 使用 step `3` / `4` / `5`。
3. 非交互边框、交互边框、hover/focus 边框使用 step `6` / `7` / `8`。
4. 只有需要 solid emphasis 时才用 step `9` / `10`。
5. 文本使用 step `11` / `12`。

对邮箱客户端来说，大部分界面是阅读和管理信息，不是营销页。默认 UI 应该是 neutral-first：`slate` 承担结构、边框、hover、active/selected、focus ring 和普通操作；`blue` 只在明确的信息状态里出现。

`Button` 的 `default` variant 如果映射到 `bg-primary`，只表示“主操作按钮”的 primitive 形态。业务代码不能省略 `variant` 来得到一个随手可用的普通按钮；普通按钮应显式使用 `outline`、`ghost` 或 `secondary`。

默认按钮必须是高对比实体按钮，不使用 `bg-primary/80` 这类透明叠色模拟 hover。light 下 `primary` 使用 neutral step 12，hover 使用 step 11；dark 下同名 token 由 Radix dark scale 映射成反向高对比。

原生表单控件也必须进入 token 系统。`checkbox`、`radio` 和 `range` 的浏览器默认 `accent-color` 会在 macOS/Chromium 下显示系统蓝色，因此全局使用 `accent-color: var(--primary)`，不要让原生控件绕过项目色彩语义。

## Semantic Aliases

`src/styles/global.css` 是颜色别名的唯一入口。它保留 shadcn 需要的 token 名称，并把它们映射到 Radix scale：

```css
--background: var(--slate-1);
--foreground: var(--slate-12);
--card: white;
--primary: var(--slate-12);
--primary-hover: var(--slate-11);
--primary-foreground: var(--slate-1);
--muted: var(--slate-3);
--muted-foreground: var(--slate-11);
--accent: var(--slate-5);
--accent-foreground: var(--slate-12);
--border: var(--slate-6);
--input: var(--slate-7);
--ring: var(--slate-7);
--destructive: var(--red-9);
--success: var(--green-9);
--warning: var(--amber-9);
--info: var(--blue-9);
```

新增 token 按用途命名，不按组件命名。使用 `--panel`、`--overlay`、`--shadow` 这类可复用名字；不要新增 `--card-bg`、`--tooltip-bg`、`--mail-list-hover-bg` 这种过窄 token。

## Mutable Aliases

需要 light/dark 不同映射时，在 `.dark` 内重映射同一个语义 token。不要在组件里写 `dark:bg-*` 来绕过 token，除非它是一次性的布局修正且已有明确注释。

典型规则：

- `--card` light 可以是 `white`，dark 应映射到 `var(--slate-2)`。
- `--overlay` 使用 `black-alpha`，dark 下可加深到更高 step。
- `--shadow` light 使用 `slate-alpha`，dark 使用纯黑或更高透明度 alpha。
- focus ring 使用当前 UI scale 的 step 7；hover border 使用 step 8。不要把 focus ring 默认染成彩色。

## Component Rules

- Business components 使用 semantic Tailwind class，不直接使用 Radix scale class 或原始色值。
- `components/ui` 和 `src/styles/global.css` 可以接触 Radix scale，因为它们是 primitive/token 层。
- 状态色统一走 token：成功用 `success`，警告用 `warning`，错误/破坏性用 `destructive`，信息状态用 `info`，主操作用 `primary`。
- hover/pressed/selected 不靠随手加深颜色，先按 3/4/5 或 6/7/8 的 Radix step 关系选择；状态型 solid background 才使用 9/10，默认命令按钮使用 `primary` / `primary-hover` 的高对比 neutral token。
- 邮箱侧栏、标题栏、工具栏里的普通图标按钮默认不是 `primary`。除非该按钮是当前视图的唯一主 CTA，否则显式使用 `outline`、`ghost` 或 `secondary`。
- 原生 `input[type="checkbox"]`、`input[type="radio"]`、`input[type="range"]` 必须继承全局 `accent-color`，不能使用浏览器默认蓝色。
- 半透明效果优先用 Radix alpha scale，避免新写 `rgba()`、hex alpha 或不透明度叠加出脏色。
- 全页审美以邮箱客户端为基准：高信息密度、低装饰、强可读性、明确状态层级。
