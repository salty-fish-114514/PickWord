# PickWord 项目结构与维护指南

## ⚠ 提示词与约束解码：修改前必读

### 典型故障：纠错把明显病句判成「无」

纠错首版在 Qwen3.5-9B Q4 上对明显问题只输出「无」。日志显示 `predicted_n=2`、`stop=eos`：模型在开始读正文前就结束了。这不是单纯的模型能力或 GBNF 语法问题，而是 assistant 回合前缀与约束解码不匹配：底模在 `enable_thinking=false` 时会先输出空思考块 `<think>\n\n</think>\n\n`；若提示词停在 `assistantOpen`，而文法只允许「无」或问题行，模型自然想输出的 `<think>` 就被禁止。「无」成为少数可以立即结束的短输出之一。

### 当前不变量

- `shared/modelProfile.ts` 的 `detectNoThinkPrefix()` 为相应模板/模型提供 `NO_THINK_PREFIX`。
- 候选续写、纠错、短句展开三条链路必须保持 assistant 回合前缀一致；短句展开复用续写提示词。
- 训练样本的回合格式需与运行时逐字节一致，包括 `assistantOpen` 后的空思考块、前导文本及换行。约束解码只会重新分配合法 token 的概率，不能弥补训练与推理格式错位。
- 纠错提示词协议版本为 `proofread-paragraph-v3`，完整拼接在 `renderer/src/lib/proofread.ts`；每次请求的非空段落从 `[0]` 编号。B 类使用三个原文锚点。每次最多报告数在纠错面板调节（8–40，默认 20），请求日志版本串包含所选上限。SFT 必须复用完整运行 prompt 和协议版本；`npm run probe` 会生成 `proofread-prompt-structures.md`，列出完整样例。
- 纠错仍用 `noThinkPrefix`，A/B/无 GBNF 输出；A 改法必须是和引用同范围的最小替换，保证编辑器接受建议不会把整句覆盖到片段范围。
- 遇到模型反复输出同一个短答案，先核对 `prompt_version`、`predicted_n`、模型原话和实际 prompt 的回合结构，再判断模型能力。
- 纠错 completion 经 SSE 流式接收；重复输出保护触发或到达 `n_predict` 时只保留完整闭合行，并在 UI 标记为部分结果。

改动提示词/窗口/素材处理后运行 `npm run probe`，人工检查探针打印出的实际字符串；不要只凭 UI 或提示词模板猜测最终发给模型的内容。

---

## 项目概览

PickWord 是 Windows x64 本地写作助手。Electron 主进程启动本机 `llama-server`；React 编辑器把光标前的正文与可选上下文拼成 prompt，显示多个下一个 token 候选供作者选择。另有文库、章节、大纲、角色/设定卡、纠错与短句展开。

- **技术栈：** Electron 39、electron-vite 5、TypeScript 5.9、React 19、Vite 7、原生 CSS。
- **推理后端：** 独立的 llama.cpp `llama-server` 子进程；模型和引擎不随安装包分发。
- **平台：** Windows 10/11 x64。硬件检测、设备枚举和解压依赖 PowerShell/WMI 等 Windows 能力。
- **依赖边界：** Electron Toolkit 是 npm 运行依赖；React/Vite 等参与 renderer 构建；llama-server 与模型是外部本地资源。

## 目录结构

```text
PickWord/
├── package.json                 # 版本、脚本及依赖；npm run probe 为提示词探针入口
├── package-lock.json
├── electron.vite.config.ts      # main / preload / renderer 构建配置
├── electron-builder.yml         # Windows x64 NSIS 打包，排除 resources/backend.json
├── tsconfig*.json               # main/node 与 renderer/web 两套 TypeScript 检查
├── .gitignore
├── README.md                    # 用户安装与功能说明
├── structure.md                 # 本文：架构、数据流、文件导航
├── report.md                    # 静态审计发现与后续验证记录
├── resources/
│   ├── backend.json             # 开发用后端配置；不要在共享版本中保存个人机器路径
│   ├── sponsor-payment-placeholder.svg # 订阅展示页的通用占位图
│   └── sponsor-payment-code.png # 可选本地付款码；由 SubscriptionModule 以 glob 加载
├── build/                       # electron-builder.yml 配置的打包图标目录；当前工作区缺失，打包前需补齐
├── scripts/
│   ├── prompt-probe/            # 只读提示词/窗口/本地规则探针，不进入安装包
│   └── vite.preview.config.mjs  # 浏览器演示预览，无 Electron
└── src/
    ├── shared/                  # 跨进程类型与纯函数
    │   ├── ipc.ts               # IPC 入参、返回值、推送载荷的通道类型表
    │   ├── modelProfile.ts      # PromptTemplate、模型画像、EOS/隐藏标记、空思考前缀
    │   ├── backendArgs.ts       # llama-server 参数解析、校验、组合与默认值
    │   ├── materials.ts         # 角色/设定及大纲旧格式的宽松解析
    │   ├── text.ts              # 字数、摘要、安全文件名等文本工具
    │   └── types.ts
    ├── main/                    # Electron 主进程：系统 I/O、后端及 IPC 实现
    │   ├── index.ts             # 窗口、安全设置、类型化 IPC 注册、关窗 flush
    │   ├── backendConfig.ts     # backend.json 唯一读写者；解析、校验、原子写
    │   ├── setup.ts             # 首次设置状态与配置有效性
    │   ├── catalog.ts           # llama.cpp 资产、模型预设、镜像、默认目录
    │   ├── hardware.ts          # CPU/GPU/内存检测与运行后端推荐
    │   ├── devices.ts           # llama-server --list-devices 输出解析
    │   ├── deploy.ts            # 部署编排：引擎/模型下载、解压、配置写入
    │   ├── downloader.ts        # 断点续传、重试、进度广播、PowerShell 解压
    │   ├── backend.ts           # llama-server 生命周期、健康检查、日志与状态
    │   ├── loadProgress.ts      # 加载阶段、历史耗时平滑与 ETA
    │   ├── candidates.ts        # 槽 0 候选生成、模型画像与候选过滤
    │   ├── llm.ts               # SSE completion（纠错等槽 1 后台任务）
    │   ├── proofreadGuard.ts    # 纠错流式重复输出保护
    │   ├── expand.ts            # 槽 0 流式短句展开
    │   ├── sse.ts               # SSE 流解析
    │   ├── library.ts           # 文库/书卷文件读写、迁移与索引
    │   ├── documents.ts         # TXT 副本导出
    │   ├── fonts.ts             # Windows 字体枚举
    │   ├── updater.ts           # Release 检查、受限下载与已验证安装包启动
    │   └── ioUtils.ts           # 原子写、串行队列、输入校验与文件名工具
    ├── preload/
    │   ├── index.ts             # 显式 API；封装 invoke/send/on 后经 contextBridge 暴露
    │   └── index.d.ts           # Window.api 类型声明
    └── renderer/
        ├── index.html
        ├── public/brand/
        └── src/
            ├── main.tsx         # React 入口
            ├── Bootstrap.tsx    # 启动门控、设置向导及关窗保存桥接
            ├── App.tsx          # 文库首页、设置、活动文稿与面板编排
            ├── WritingEditor.tsx # 单卷编辑器；单页/双页、IME、文本更新与交互编排
            ├── workers/
            │   ├── search.worker.ts         # Web Worker：分块扫描全文查找
            │   ├── localHints.worker.ts    # Web Worker：本地重复提示
            │   └── highFrequency.worker.ts # Web Worker：当前纠错上下文的滑窗高频词扫描
            ├── components/
            │   ├── setup/        # 设置向导、设备选择与部署表单
            │   ├── workbench/    # 上下文/大纲/角色/设定/纠错面板
            │   ├── LibraryHome.tsx / OnboardingFlow.tsx / onboardingState.ts
            │   ├── BackendSettingsPanel.tsx / SettingsPanel.tsx
            │   ├── CandidatePopover.tsx / HighFrequencyPanel.tsx
            │   ├── SubscriptionModule.tsx # 本地套餐/付款展示 UI（不验证实际付款）
            │   ├── ChapterPanel.tsx / ChapterTitleField.tsx
            │   ├── SearchPanel.tsx / ContextMenu.tsx
            │   └── BackendStatusBar.tsx / UpdateDialog.tsx 及字体、图标等组件
            ├── lib/              # 纯逻辑、数据源与 React hooks
            │   ├── contentEditable.ts # 双页纯文本 DOM ↔ UTF-16 偏移、选区及视觉点定位
            │   ├── pagination.ts      # 页切片、双页分组与编辑后的脏页增量重排
            │   ├── useSearchWorker.ts # 查找 Worker 生命周期、防抖、请求过期与结果管理
            │   ├── candidate*.ts / expansion.ts # 候选调度、后处理、多样性与短句展开
            │   ├── proofread.ts / monotony.ts / useProofreader.ts # 模型纠错与本地规则
            │   ├── editorText.ts / chapters.ts / outline.ts # 编辑偏移、章节与大纲锚点
            │   └── useEditHistory.ts / useVersionedSave.ts # 差分撤销与版本化保存
            ├── styles/           # base/editor/library/settings/setup 五份 CSS
            └── utils/            # UI 小工具
```

当前只保留一个安装/部署向导实现：`components/setup/SetupWizard.tsx`。根目录旧版 `components/SetupWizard.tsx` 与旧侧栏 `ContextSidebar.tsx` 已移除；当前功能分别由 `components/setup/*`、`components/workbench/*` 和 `WritingEditor.tsx` 承担。首次使用引导 `components/OnboardingFlow.tsx` 是另一条独立流程，不是安装/模型部署向导（细节见下文）。

## 进程边界与数据流

### Main / preload / renderer

- **Main：** 操作文件系统、系统对话框、子进程、下载与 Windows 硬件接口；本地模型 HTTP 请求由主进程转发。
- **Preload：** 只暴露 `src/preload/index.ts` 中列出的窄接口；不暴露完整 `ipcRenderer`。`WriterApi` 从 preload API 对象推导。
- **Renderer：** 编辑器 UI、prompt 拼接、候选重排/显示、设置与文库界面。
- **Shared：** 两端共用的数据结构和纯函数；不依赖 Electron 或 DOM。
- `shared/ipc.ts` 是 IPC 类型的清单，但 TypeScript 类型不会验证运行时数据。主进程处理不可信载荷时仍需运行时校验。
- BrowserWindow 使用 `contextIsolation: true`、`nodeIntegration: false`；生产环境阻止页面导航；IPC handler 限定主窗口 webContents。

### 启动门控

`main.tsx → Bootstrap → getSetupState()`：

1. 浏览器演示环境无 preload，进入 `App` 的 mock/localStorage 数据源。
2. 未配置、配置损坏或模型/引擎丢失时，显示 `components/setup/SetupWizard.tsx`。
3. 配置有效但缺设备选择时，向导从设备步骤开始。
4. 配置可用时进入 `App`；主进程仅在 backend 配置有效时启动 llama-server。

`Bootstrap` 安装一次 `installFlushBridge()`。编辑器通过 `flushRegistry` 注册保存函数；关窗时主进程请求 flush，等待前端确认并等待 I/O 队列空闲后再关闭。

### 候选、纠错与展开

- **候选：** `WritingEditor → promptBuilder → candidateScheduler/provider → IPC candidates:get → main/candidates → 本机 /completion`。固定使用槽 0；renderer 做请求竞态检查、EOS 处理、概率软化和多样化，再交给 `CandidatePopover`。`main/candidates.ts` 兼容不同 llama-server 概率响应格式，检查概率记录与输出 token 对齐；遇到 UTF-8 多字节字符边界不完整时按 1→2→3 token 缓冲回退，复用 seed 延长同一条采样前缀，再只输出完整 UTF-8 候选。请求设置 `n_probs`，并显式关闭 `speculative.type`：当前相关 llama.cpp speculative 解码路径不会填充所需 token 概率。无输出/EOS 时保留有限重试；概率数据缺失等故障的诊断快照先留在主进程内存，用户主动点击“保存错误信息”才落盘，保存路径由主进程固定，不接受 renderer 路径。
- **纠错：** `useProofreader → proofread.ts` 选择窗口、按 0 起始编号段落并构造固定版本提示词/GBNF → `llm:complete → main/llm.ts`，使用槽 1 与 SSE 重复保护。A 类定位一个锚点，B 类定位三个锚点；展示前按位置/词面去重。跨窗口的新模型发现会合并进现有问题列表，不会只因下一次扫描窗口不同就清空；编辑命中句或显式忽略才移除/更新相应记录。默认先运行本地提示；本地短语重复、段落起手式和专名扫描不依赖模型，POS 高频扫描在本地 Worker 中运行。“运行纠错”按钮先运行本地层；单独的 `proofreadModelEnabled` 开关默认关闭，打开后按钮才会一并调用模型；自动模型纠错也默认关闭。
- **上下文词频：** 本地检查在正文/光标变化后自动构造“当前待检查窗口”，使用与手动模型检查相同的窗口解析策略，把等长屏蔽章节标记的文本交给 `workers/highFrequency.worker.ts` 扫描；不会因此调用或发送模型请求。用户随后运行模型检查时，模型使用同一窗口；自动模型检查开启后，本地扫描也沿用其自动窗口策略。Jieba `u* / y` 助词候选进入左下高频字小窗；其他 POS 按 `LOCAL_POS_THRESHOLDS` 生成词频 Issue，进入编辑器多色分组与右侧纠错面板的词性统计。两路只标触发窗口内的原文 token ranges；编辑正文后清掉旧范围并自动重扫。
- **短句展开：** `useExpander → expansion.ts → expand:start → main/expand.ts`，复用候选提示词并使用槽 0 流式逐条展开。
- 人物与设定卡仅用于本地窗口命中、提及计数及面板展示；不注入模型提示词。
- **候选浮窗：** `CandidatePopover` 由编辑器选区锚定；双页光标所在纸页不在可视区域、无法测得有效锚点时清除旧坐标并隐藏浮窗，不能把旧位置夹到视口边缘或继续显示在错误页。按住隐藏键时浮窗淡化并让出鼠标；键盘跨页导航仍由编辑器处理。
- **候选诊断：** 失败快照暂存于 `main/candidates.ts` 内存中；只有用户在浮窗点“保存错误信息”才保存到主进程固定位置。诊断文本可能包含 prompt/正文及模型响应，UI 会提示其内容；renderer 不决定保存路径。
- `ModelProfile` 从 llama-server `/props` 获取模板、上下文长度、槽位和 EOS 信息；模板/模型家族识别是启发式，增加家族时改 `shared/modelProfile.ts` 与 `main/candidates.ts`。

## 首次使用引导与订阅展示

- `App.tsx` 用 `onboardingState.ts` 记录是否已完成首次引导，并提供从设置页重看的入口。`OnboardingFlow.tsx` 复用正式编辑器做短流程练习，追踪候选选择、按住隐藏键淡化浮窗、展开候选、创建大纲段等任务；练习文稿不保存到文库。
- `SubscriptionModule.tsx` 是前端套餐/付款展示 UI。套餐 ID 只存于 localStorage，付款确认仅本地更新显示状态；当前没有支付 API、收款校验、远程会员状态或按套餐执行的功能权限控制。缺少可选 `resources/sponsor-payment-code.png` 时使用 SVG 占位图。

## 文稿与文库

主进程 `main/library.ts` 是 Electron 文库的文件 I/O 唯一归属；renderer `lib/library.ts` 提供 provider 接口和浏览器演示存储。

```text
<文库>/
├── <短篇标题>.txt
├── <短篇标题>.writer.json
└── <书名>/
    ├── book.json
    ├── <书名>_0卷.txt
    └── <书名>_0卷.writer.json
```

- 短篇正文与 `.writer.json` 旁车配对；旁车保存 UUID、标题、风格、大纲段、素材及列表摘要缓存。
- 长篇以子目录为单位；`book.json` 保存全书共用风格与角色/设定，卷旁车保存卷级内容。卷文件编号从 0 开始。
- 物理文件名可以随标题重命名，文稿 ID 保持不变；文库写入走串行队列与原子写，删除走系统回收站。
- 章节标记为正文中的 `--标题--` 行；提示词构建阶段会剔除，纠错阶段会屏蔽。
- 打包后文库默认在“文档/PickWord/manuscripts”；配置在 `userData/library-config.json`。backend 配置和日志位于 `userData/backend/`。

## 提示词构建与模型画像

`lib/promptBuilder.ts` 是纯函数模块，按 `plain / outline / style / full` 模式组合模板和正文：

- assistant 回合由 `PromptTemplate.assistantOpen + noThinkPrefix + …` 开始；三条模型链路必须遵守文首的不变量。
- 大纲只注入光标所在、启用的 `OutlineSegment`；总纲是作者备忘，不注入。
- 正文按大纲段锚点或滑动窗口截取；上下文长度以模型实际每槽 `n_ctx` 为准，扣除模板及指令开销。
- 章节标记行不发送给模型；`BuiltPrompt.bodyChars` 是剔除标记行后的实际正文长度。
- 人物/设定素材不属于 prompt 参数。
- `outline.ts` 维护段布局、锚点映射、编辑后的段起点迁移及旧旁车格式迁移；章节索引/重编号在 `chapters.ts`。

## 下载、配置与更新

- `catalog.ts` 集中维护 llama.cpp tag、预设资产、镜像和默认目录。
- `deploy.ts` 校验部署参数，协调引擎/模型下载、解压和 `backend.json` 写入；`downloader.ts` 提供取消、续传、重试和进度。
- `backendArgs.ts` 是参数表结构化读写的共用逻辑；`backendConfig.ts` 是配置文件唯一读写者。配置变更后由调用入口显式重启后端。
- `updater.ts` 从固定 GitHub 仓库读取 release，使用原镜像优先顺序下载。renderer 不提供下载 URL、版本号或可执行文件路径；主进程只安装其检查并下载的更新包，限制更新目录，并检查资产大小及 API 提供时的 SHA-256。NSIS 静默安装与应用内进度/提示流程由此模块和 `UpdateDialog`/`useUpdater` 配合。
- 当 Release API 不提供 digest 时，没有独立代码签名校验；正式发布应考虑签名/强制 checksum。
- **部署输入仍需安全校验：** 模型 URL 的文件名必须经安全化并验证目标目录边界；不要将 URL 解码后的名称直接用于路径拼接。

## 工作台与编辑器模块

- `WritingEditor.tsx` 仍是较大的单体组件（当前约 **4.1k 行**）：负责编辑器组装、IME/键盘、文本变更、双页 DOM 协调、纠错与多项面板交互；不要把它描述成已完成拆分。具体行数会随代码继续变化。
- **正文与保存的唯一事实来源是纯文本**：单页使用 `textarea`，双页使用 `contentEditable="plaintext-only"`；页切片 / spread 仅是呈现层，分页边界不会写入文稿。`contentEditable.ts` 负责正文 DOM 提取、全局 UTF-16 选区偏移映射和指定页内的视觉点→正文偏移映射，保存仍从完整正文 state/ref 读入。
- **双页排版路径：** `pagination.ts` 按页面指标分页；每个 spread 含两张左右并排纸页，spread 组按纵向顺序排列。正文编辑时从脏页所在段落开始增量重排，前方未变页切片复用；`WritingEditor` 在 `useLayoutEffect` 中直接逐页协调编辑 DOM（不要同时给 `pagedEditorRef` 容器添加 React 子节点），并按页缓存装饰分段。超长单段落采用小块测量与码点遍历，但重分页仍在 renderer 主线程同步执行。
- **双页方向键跨页：** `WritingEditor.moveAcrossPageBoundary()` 只接管未带修饰键、折叠光标位于当前页首行的 `ArrowUp` 和末行的 `ArrowDown`；分别按当前纸页内的相对横坐标，在相邻页的末/首视觉行定位。页内其它方向键移动仍交给浏览器。该处理必须位于长按隐藏键的 `hideActiveRef` 短路之前，否则用户按住空格淡化候选浮窗时自定义跨页逻辑不会运行。`setEditableSelection(..., pageAffinityIndex)` 明确保留边界光标所属纸页；浮窗锚点来自不可见页面时清除旧位置而不是沿用过期坐标。
- 当前双页使用 CSS `content-visibility: auto`，**尚未做视口 DOM 虚拟化**：所有正文页仍挂载，不能把屏外绘制优化等同于减少 DOM 节点。窗口尺寸变化采用 120 ms trailing debounce；字体/版式指标变化仍会触发重分页。
- **查找路径：** `useSearchWorker.ts` 在查找面板开启时通过 Vite 打包的 `workers/search.worker.ts` 扫描全文；查询防抖、分块让出并取消过期请求，偏移用 `Uint32Array` 传回。正文仅在变化时发送；结果无上限，`SearchPanel.tsx` 每次只渲染 75 条。
- 普通文本编辑会增量更新字数与章节索引（`shared/text.ts`、`chapters.ts`）；撤销/重做由 `useEditHistory.ts` 保存差分帧，`useVersionedSave.ts` 用版本号协调自动 / 手动保存，`flushRegistry.ts` 管理关窗落盘。
- `editorText.ts` 提供编辑差分、光标 / 查找偏移与锚点映射；`decorations.ts` 把大纲锚点、纠错和本地提示转换为文本装饰。纠错/重复区间用 CSS Custom Highlight 绘制在纯文本镜像上，不把 issue 文本拆成 span。零宽大纲锚点只在镜像中绘制；`splitByDecorations` 必须在每个零宽锚点后推进文本游标，否则每个锚点都会重复前缀文本并破坏所有后续 offset。
- 单页正文自动扩展到全文高度，滚动统一交给外层 `.editor-stage`；不要恢复 textarea 内层滚动或截断高亮镜像。镜像全文 UTF-16 长度必须与 source text 相同。章节批量改名/重编号需把精确 offset map 传给纠错区间迁移，不要只用一个粗略的 common-prefix/suffix diff。双页 Range 仍只落在纯文本镜像上，避免直接遍历 `contenteditable` 包装节点。
- `components/workbench/Workbench.tsx` 分发右侧工作台 tab：`ContextTab`、`OutlineTab`、`CharactersTab`、`LoreTab`、`ProofreadTab`。
- CSS 入口 `src/renderer/src/index.css` 只按 `base → editor → library → settings → setup` 顺序导入五份样式。

#### 本地重复与高频词阈值怎么调

- **配置文件：** `src/renderer/src/lib/monotony.ts`。现有普通 POS 重复提示的窗口/步长是 `LOCAL_FREQUENCY_WINDOW`、`LOCAL_FREQUENCY_STRIDE`，各 POS 门槛是 `LOCAL_POS_THRESHOLDS`。
- **高频字小窗当前参数：** `monotony.ts` 中的 `LOCAL_HIGH_FREQUENCY_WINDOW = 1000`、`LOCAL_HIGH_FREQUENCY_STRIDE = 250`、`LOCAL_HIGH_FREQUENCY_THRESHOLD_PER_1000 = 12` 已由 `findHighFrequencyTokens()` 使用。按全部 POS 的字面词项发现重复，再用 Jieba 原始 `u* / y` 标签把胶水词候选路由到左下小窗；单字 Jieba token 纳入。点击列表项只切换对应原文 token ranges 的高亮，不修改或选中正文。初值参考《无限恐怖》开头 10,000 码点的粗测。
- **调整方法：** 想更敏感/少报，直接调低/调高 `LOCAL_HIGH_FREQUENCY_THRESHOLD_PER_1000`；想改变局部范围或重叠程度，分别调 `LOCAL_HIGH_FREQUENCY_WINDOW`、`LOCAL_HIGH_FREQUENCY_STRIDE`。不要改 `LOCAL_POS_THRESHOLDS` 来调这个小窗，那是原有普通 POS 重复提示的独立阈值。改完运行 `npm run typecheck` 与 `npm run probe`。
- 候选扫描发生在 `useProofreader.run()` 确定 LLM 正文窗口时，通过 `workers/highFrequency.worker.ts` 本地执行；码点窗口内的 token ranges 转成 UTF-16 文档偏移。扫描函数和边界/重叠去重探针位于 `scripts/prompt-probe/probe-local.ts`。

### 当前架构审计与维护约束

1. **边界较清晰：** Electron I/O 仍位于 main，preload 暴露窄 API；分页、编辑偏移及搜索逻辑各有独立模块，renderer 没有因此直接接触 Node 文件系统。
2. **正文一致性约束：** 双页编辑偏移和分页区间使用 UTF-16；DOM 提取必须忽略 spread/page 包装节点和空白页。改动 `contentEditable.ts`、页同步逻辑或搜索偏移时，应验证 emoji/代理对、跨页选择、撤销和保存纯文本一致。
3. **主线程剩余热点：** 长文双页每次输入仍需同步更新 React 状态及脏页之后的分页 / 页高亮；超长单段落可能重排很大范围。搜索已转 Worker，但全量结果数组和渲染器接收 / 展示仍占内存与主线程时间。
4. **明确的未实现项：** 页面虚拟化尚未实现；没有自动化 DOM/Electron 回归测试或真实输入延迟 / 帧率数据。纯函数基准只能用于对比算法，不作 UI 流畅度保证。
5. **可维护性：** `WritingEditor.tsx` 仍承载较多编排责任；后续若拆分，先抽取状态转换 / hooks 与页同步控制器，保持 `content` 为唯一保存文本，避免把分页 DOM 当作持久化格式。

## 提示词探针

`npm run probe` 打包并执行 `scripts/prompt-probe/index.ts`。六组探针覆盖：

| 文件                           | 检查内容                                                                             |
| ------------------------------ | ------------------------------------------------------------------------------------ |
| `probe-prompt.ts`              | 四类续写与校对的当前 Qwen ChatML prompt、统一空思考块、章节标记与素材边界、bodyChars |
| `probe-window.ts`              | 纠错窗口、面板命中范围和章节标记掩码                                                 |
| `probe-materials.ts`           | 角色/设定候选提取、别名、提及计数和卡片结构                                          |
| `probe-local.ts`               | 本地重复、段落开头单调和专名变体规则                                                 |
| `probe-proofread.ts`           | 校对段号重置、A/B 解析、精确段内定位和循环保护                                       |
| `probe-proofread-reference.ts` | 当前 Qwen ChatML 校对完整提示词与 GBNF 参考文件生成                                  |

探针是**供人工审阅提示词和纯逻辑的只读开发工具**，不是应用运行测试，也不进入安装包。它们不属于 `tsconfig` 的 `src/**` 检查范围；改完提示词相关代码后应运行 `npm run probe` 并逐项核对。

## 构建、开发与预览

```bash
npm ci
npm run dev                # Electron 桌面开发模式
npm run probe              # 提示词/纯逻辑探针
npm run typecheck          # main/preload/shared + renderer/shared
npm run lint               # ESLint；探针脚本也在 lint 范围内
npm run build              # typecheck + electron-vite build
npm run build:win          # Windows x64 NSIS 安装包
npm run build:unpack       # 解包目录，不创建安装器
npm run start              # electron-vite 预览构建结果
```

沙盒浏览器演示可单独运行 `npx vite --config scripts/vite.preview.config.mjs`；它不等同于 Electron 桌面运行。安装包不含 llama-server、模型权重和开发机 `resources/backend.json`。

## 文件导航

| 工作                    | 主要文件                                                                                                                                  |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| 启动门控/设置向导       | `Bootstrap.tsx`、`main/setup.ts`、`components/setup/SetupWizard.tsx`、`shared/ipc.ts`                                                     |
| 模型与推理设置          | `BackendSettingsPanel.tsx`、`shared/backendArgs.ts`、`main/backendConfig.ts`                                                              |
| 硬件推荐/部署/下载      | `main/hardware.ts`、`main/catalog.ts`、`main/deploy.ts`、`main/downloader.ts`                                                             |
| 后端启动/进度/设备      | `main/backend.ts`、`main/loadProgress.ts`、`main/devices.ts`                                                                              |
| 更新                    | `main/updater.ts`、`lib/useUpdater.ts`、`components/UpdateDialog.tsx`、IPC 表与 preload                                                   |
| 提示词/模型模板         | `lib/promptBuilder.ts`、`shared/modelProfile.ts`、`scripts/prompt-probe/`                                                                 |
| 候选生成与重排          | `main/candidates.ts`、`lib/candidateProvider.ts`、`lib/candidateScheduler.ts`、`lib/candidatePostprocess.ts`、`lib/candidateDiversity.ts` |
| 候选浮窗/请求诊断       | `components/CandidatePopover.tsx`、`main/candidates.ts`、`shared/ipc.ts`、`preload/index.ts`                                               |
| 纠错/本地提示           | `lib/proofread.ts`、`lib/monotony.ts`、`lib/useProofreader.ts`、`main/llm.ts`、`main/proofreadGuard.ts`、`ProofreadTab.tsx`              |
| 高频词小窗              | `lib/monotony.ts`、`lib/useProofreader.ts`、`workers/highFrequency.worker.ts`、`components/HighFrequencyPanel.tsx`                       |
| 短句展开                | `lib/expansion.ts`、`lib/useExpander.ts`、`main/expand.ts`、候选浮层                                                                      |
| 大纲/章节/锚点          | `lib/outline.ts`、`lib/chapters.ts`、`lib/editorText.ts`、`OutlineTab.tsx`、`ChapterPanel.tsx`                                            |
| 单页/双页正文映射与分页 | `WritingEditor.tsx`、`lib/contentEditable.ts`、`lib/pagination.ts`、`lib/decorations.ts`、`styles/editor.css`                             |
| 全文查找与结果分页      | `lib/useSearchWorker.ts`、`workers/search.worker.ts`、`components/SearchPanel.tsx`                                                        |
| 文库/文件导入/导出      | `main/library.ts`、`lib/library.ts`、`lib/openFile.ts`、`main/documents.ts`                                                               |
| 保存/撤销/关窗          | `lib/useVersionedSave.ts`、`lib/useEditHistory.ts`、`lib/flushRegistry.ts`、`Bootstrap.tsx`                                               |
| 设置/字体/样式          | `lib/settings.ts`、`components/SettingsPanel.tsx`、`lib/fonts.ts`、`components/FontPicker.tsx`、`styles/*.css`                            |
| 首次使用引导            | `App.tsx`、`components/OnboardingFlow.tsx`、`components/onboardingState.ts`、`WritingEditor.tsx`                                          |
| 套餐/付款展示 UI        | `components/SubscriptionModule.tsx`、`resources/sponsor-payment-placeholder.svg`（当前无支付后端）                                         |
| 双页跨页方向键          | `WritingEditor.tsx`、`lib/contentEditable.ts`、`styles/editor.css`                                                                        |
| 新增 IPC                | `shared/ipc.ts` → `main/index.ts` handler → `preload/index.ts` API → renderer 调用处                                                      |

## 已知边界

- 仅支持 Windows；硬件推荐是启发式，不是 GPU/模型兼容保证。
- `ModelProfile` 模板家族识别基于 `/props` 字段和模型名关键词；新家族需用探针和实机模型验证。
- 没有自动化单元测试套件。探针用于审阅纯函数输出，不覆盖 IPC、文件系统、安装器或 Windows 设备集成。
- 当前工作区没有 `build/icon.ico`、`build/icon.icns`、`build/icon.png` 等资源，但 `electron-builder.yml` 仍引用 `build/icon.ico` 且设置 `build` 为 buildResources；执行桌面打包前需恢复/提供这些资源。常规 `npm run build` 不经过 electron-builder，因此不能据此判断安装包图标资源完整。
- `WritingEditor.tsx` 仍集中较多 IME、键盘和文本写入逻辑，后续可继续拆分，但需维持编辑偏移、大纲锚点、撤销栈和保存状态的一致性。
- 更新包如果没有可用的 GitHub SHA-256 digest，仍缺独立签名验证。

---

_本文只描述当前目录、职责和稳定的维护约束；功能变更历史请看 README/release notes，审计问题与处理情况请看 `report.md`。_
