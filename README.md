# Search Nova 1.5.0

根据朋友提供的 Search Material 3 Expressive 9.2 改编的独立用户脚本。成品是本目录的 `Search-Nova.user.js`；原文件没有覆盖或修改。

- **远程安装 / 自动更新**：直接在 Violentmonkey / Tampermonkey 所在的浏览器打开 [Search-Nova.user.js（Raw）](https://raw.githubusercontent.com/ZHT0711/Search-Nova/main/Search-Nova.user.js) 即可安装或覆盖本地版，后续支持自动检查更新。

## 1.5.0 全量视觉与组件打磨（18 项改进 + 实页修复）

- **双列短列优先瀑布流与三行摘要折叠**：桌面双列改为基于 `1px` 细粒度 CSS Grid 与 `ResizeObserver` 的短列优先排布（不再按行底硬对齐留出大块空白，同时保留 `1 / -1` 跨栏卡片阅读顺序；窄屏与手机自动还原单列）；普通结果摘要默认最多显示 3 行，超长摘要提供“展开 / 收起”按钮及桌面悬停延迟展开。
- **三引擎统一胶囊底部分页**：将 Bing（`li.b_pag`）、百度桌面（`#page`）与 Google（`#botstuff [role="navigation"]`，含无 `table` 极简结构）统一为居中胶囊分段按钮组，选中页采用柔和强调底色；开启连续加载时，页间分隔条同步升级为同风格居中胶囊（“第 N 页 · 回到顶部 ↑”）。
- **来源行/AI 概览配色统一与实页修复**：
  - 三引擎来源行、面包屑网址及卡片内次要链接统一使用次要文字色（`--nova-muted`），仅标题使用主标题色/强调色，彻底消除 Google + AC-baidu 下的青绿/深蓝漏色及 Google 冷启动深色模式下的黑字隐身。
  - 修复 Google 深色实页 AI 概览内层 `div`/`span`（如 `.Y3BBE`）漏出深黑字的问题；将 Bing AI 概览（`li.b_ans`）正文回归主文字色，仅加粗关键词与“阅读更多”链接使用强调色。
- **单行快筛栏、更多引擎二级菜单与横向渐隐遮罩**：引擎切换与时间筛选合并为紧凑单行（手机端仅占一行约 38px），去掉浅淡文字标签改用图标；主栏保留 `Google · Bing · 百度 | GitHub · 知乎 · B站` 直达，并在胶囊尾端提供 **`更多 ▾` 分组二级菜单**（收纳通用与 AI `DuckDuckGo / Perplexity / 秘塔 AI / Yandex`、开发与文档 `Stack Overflow / MDN / Crates.io / PyPI / npm`、学术与文献 `Google 学术 / arXiv / Semantic Scholar / OpenAlex`、社区与百科 `Reddit / 维基百科 / V2EX / Linux.do / 小红书 / 豆瓣` 共 19 个扩展搜索源，支持 `Ctrl/Shift+点击` 新标签打开）；右侧时间筛选收为下拉小胶囊并附带快捷设置按钮；所有横向滚动条按滚动位置动态显示左右渐隐遮罩。
- **百度顶栏与三引擎搜索框统一**：三引擎桌面搜索框统一最大宽度 `720px`；修复百度实页 `#wrapper` 负边距导致的 Logo 与快筛栏左侧裁切；“百度一下”按钮收为搜索胶囊内右侧柔和强调胶囊并保证最小宽度不裁字；纯文字回退态自动渲染单色矢量搜索标并去重双图 Logo。
- **卡片右上角 `⋯` 菜单与缩略图规范**：隐藏挤占网址行的内联“翻译此页”胶囊，与域名屏蔽整合为卡片右上角悬停/`j/k` 聚焦显现的 `⋯` 菜单（含“翻译此页 / 复制链接 / 屏蔽域名”）；Bing 结果缩略图固定为 `88×88`、`12px` 圆角并右侧垂直居中，保留卡片内边距间隙不再贴边裁切。
- **吸顶毛玻璃顶栏与悬浮按钮自动避让**：向下滚动后三引擎顶栏平滑切换为单行毛玻璃吸顶（底部 1px 细线）；右下角悬浮设置按钮静息态改为无外圈半透明，真实向下滚动时自动隐藏且不挡点击，向上滚动恢复。
- **状态区分、排版、骨架占位与深浅层次**：
  - 明确区分三种状态：鼠标悬停为紫红暖渐变光晕；`j/k` 键盘选中为 `4px` 实色强调左边条加清晰外框；已访问链接在变淡基础上附带隐私安全的小圆点 `•` 标记。
  - 标题字重统一降至 `600`、正文行高 `1.65`；日期与结果计数启用 `tabular-nums` 等宽数字，并将结果计数行左边距与结果卡片左沿对齐；全局启用主题色细滚动条、浅强调色文字选中背景与统一 `2px` 键盘 `:focus-visible` 外圈。
  - 浅色模式画布底色压暗至 `#f1eff6` 并柔化卡片描边，Bing 浅色“搜索”按钮与“国内版/国际版”选中态全部统一为“浅紫底 + 深紫字”。
  - 连续加载请求期间展示双列骨架卡闪烁占位；触发 `/sorry/` 或安全验证熔断、以及无结果/全屏蔽时展示居中提示卡片。

## 1.4.0 搜索增强整合与首屏免刷新修复

- **首屏冷启动免刷新修复**：
  - **Google / Bing 浅色首包兜底**：首次从地址栏搜索、浏览器尚未缓存 `Accept-CH: Sec-CH-Prefers-Color-Scheme` 时，服务端会先下发浅色 HTML/CSS 变量。现将 `googleTokenCSS` 与 `bingTokenCSS` 全部追加 `!important` 并同时绑定至 `html` 与 `body`/核心容器，且将 Google AI 概览 `--m3c1..--m3c23`、正文段落、代码胶囊、引用来源角标（如“博客园 +2”）及右侧来源卡文字规则扩展至 `#eKIzJc` / `.LT6XE` / `.WaaZC` 等全部 AI 容器，首屏无需按 F5 刷新即可直接呈现清晰的深色卡片白字。
  - **Google 异步流式 AI 概览监听**：`pageObserver` 扩展监听 `#eKIzJc`、`.YzCcne`、`.CuvrIe`、`.M8OgIe`，未命中服务端缓存的新查询在异步流式插入 AI 概览后自动触发分类与遮罩清洗，无需手动刷新。
  - **Dark Reader `<head>` 锁与样式顺序**：`document-start` 阶段 `<head>` 尚未生成时注册一次性子节点监听，在 `<head>` 创建瞬间将 `<meta name="darkreader-lock">` 移入 `document.head` 顶部并将 `#search-nova-styles` 置于原生样式之后，确保 Dark Reader 的 `document.head` 观察器立即退出动态反色。
- **Bing 顶栏白条修复（`.b_vtl_deeplinks`）**：修复带双列子链接的官方头牌结果卡（如 Steam 官网 `.b_vtl_deeplinks .b_tpcn .tptt`）因原生 `var(--rwk)` 默认 `#ffffff` 导致的站点名横向白条，并一并清理 `#b_tween` 结果计数底框。
- **跨引擎快捷切换与统一时间筛选栏（`#nova-quickbar`，可开关）**：在结果区顶部提供保留实时搜索框关键词的一键切换（`Google · Bing · 百度` + `GitHub · 知乎 · B站 · Reddit`，支持 `Alt+1/2/3` 快捷键与 `Ctrl/Shift+点击` 新标签打开）及三引擎统一时间快筛（`不限 · 24小时 · 一周 · 一月 · 一年`）。
- **直连去重定向（可开关）**：自动解码 Bing `/ck/a` 的 `u=a1...` Base64URL 跳转链接、剥离 Google `/url?q=` 跳转与 `ping`/`onmousedown` 劫持、提取百度 `.c-container[mu]` 真实外链替换 `baidu.com/link?url=`。
- **键盘快捷键导航（可开关）**：非输入态支持 `j` / `k` 上下切换结果卡片（激活同款紫红暖渐变光晕边框）、`Enter` / `o` 打开（`Shift+Enter` / `O` 新标签打开）、`/` 聚焦搜索框、`n` 加载下一页。
- **赞助广告净化与自定义域名屏蔽（可开关）**：自动隐藏三引擎常见赞助广告卡；悬停普通结果卡右上角显示轻量 `×` 按钮一键屏蔽内容农场域名，支持在设置面板文本框按行编辑并通过 `GM_setValue` 跨域名同步。
- **Google 连续加载下一页**：补齐 Google 滚动意图触发的 `#pnnext` 连续翻页、页码分隔条（含回到顶部）与 `/sorry/` 验证页熔断，与 Bing / 百度体验对齐。

## 1.3.4 远程更新元数据

- 新增 `@homepageURL`、`@downloadURL`、`@updateURL` 指向 `ZHT0711/Search-Nova` 的 `main` 分支 Raw 地址，版本号升至 `1.3.4` 以便暴力猴平滑覆盖本地 `1.3.3`；脚本运行时逻辑与 `1.3.3` 完全一致。

## 1.3.3 细节收口

- **Bing 视频/图片横向胶囊与箭头**：暗色化 `.b_vidAns`/`.b_imgans` 内的推荐过滤胶囊及右滑按钮，消除暗色背景上的白底黑字胶囊。
- **Bing 相关搜索胶囊文字对比度**：显式覆写「People also search for」内层 `span`/`div` 文字颜色为 `--nova-text`，关键词保持强调色，消除黑底黑字。

## 1.3.2 紫红暖光晕与实页修复

- **紫红暖渐变光晕**：静息态维持克制纯净的原生 Nova 中性底色；悬停结果卡片（及搜索框聚焦、悬浮按钮悬停）时呈现 115° 紫→紫红→暖橙 1px 渐变描边与三方向多层紫红暖光晕，告别单一紫色阴影。
- **Bing 翻页与分页白条修复**：为 `#b_results > li.nova-page-divider`、`#nova-pager-bar` 及原生 `li.b_pag` 清除 AC-baidu 注入的白底卡片背景，并将原生页码按钮统一为 Nova 胶囊样式；为 `#b_tween` 增加顶部留白并暗色化堆叠站点图标底圈，消除切边与刺眼白圈。
- **百度桌面顶栏确定三列网格**：`>= 701px` 下 `#head` 改为三列 Grid（左 `#result_logo/.result_logo`、中搜索栏、右不折行 `#u`），避免 `#u` 折行压住搜索框与 `#s_tab`，同时兼容 `.result_logo` 类选择器防止 Logo 跑到右侧。

## 1.3.1 视觉重构与实页修复

- **克制纯净 Nova 配色**：取消顶栏紫红暖渐变横带与常驻彩色细边，顶栏、分类栏与画布统一为同一套中性底色（深色 `#171519` / 浅色 `#f7f6fb`），消除三层横带割裂；搜索框聚焦与选中分类使用克制的强调色焦点反馈。
- **卡片悬停 Nova 边框光晕**：默认态保持轻量中性描边；鼠标悬停在任意结果卡片或悬浮设置按钮上时，呈现 1px Nova 紫蓝渐变描边与柔和外发光晕（自动适配紫/蓝强调色、减少动画与强制颜色模式）。
- **百度实页深色与顶栏修复**：在 `#content_left` 及 `.c-container` / `.result-op` / `[class*="cos-"]` 层级覆写百度 COS 变量并清除内层白底容器，同时补齐嵌套结果卡分类与清洗；清空搜索框内部多层白底包装修复白底白字，锁定 `#result_logo` / 搜索框 / `#u` 的 `order !important` 顺序并美化登录按钮与右下悬浮条。
- **Bing 实页修复**：补齐 `button.search_arrow_icon` / `#sb_search` 放大镜图标暗色滤镜；百科头版卡子容器扩展支持 2–4 子卡自适应满宽网格（`.nova-baike-grid`），消除右半边空白。

## 1.3.0 体验与性能改进

- **精准频道边界**：Google 扩展排除 `udm=2/7/18/28/36/39/50`（图片/视频/论坛/购物/图书/短视频/AI Mode），Bing 排除 `showconv=1` / `b_sydConvMode` 对话态，不再误套双列网页网格；补充常见 Google 区域域名与首页 `/` SPA 匹配。
- **知识图谱保留**：检测 Google `#rhs .kp-wholepage` 与 Bing `#b_context .b_entityTP`。在 `>= 1520px` 超宽屏双列下以侧栏并排展示；在常规桌面与手机端通过顶部“展开知识卡片”按钮按需展开，不再默认永久隐藏。
- **性能优化与可逆清洗**：`polishGoogleAiOverview` 与 `polishBaiduCard` 改为 `WeakMap` 增量缓存 + 读写分离批处理，兼容原生浅色与深灰遮罩并以可逆语义 CSS 类替代硬编码像素 `max-width` 内联锁；`acObserver` 收敛为浅层容器观察 + 局部 AC `<style>` 节点观察，消除打字与 AI 流式输出期的全局 `characterData` 监听开销。
- **连续翻页防风控与导航**：百度改为滚动意图触发预取（首屏不盲目预取第 2 页）；遇到 `wappass` / `/sorry/` / `#vcode` 验证页立即熔断自动重试并支持点击新标签打开；Bing `/ck/a` 与百度 `/link?url=` 链接归一化去重；翻页插入“第 N 页 · 回到顶部”轻量分隔条，百度新卡同步清洗。
- **跨域名偏好同步与细节**：使用 `GM_getValue` / `GM_setValue` / `GM_addValueChangeListener`（无脚本管理器环境自动回退 `localStorage`）同步全局深浅色/强调色/紧凑模式并保留分站布局；`m.baidu.com/s` 增加 `document-start` 预绘底色防闪白，Bing 触屏加载判断限制在 `<= 820px` 防触屏笔记本跳变；SERP 期间自动注入 `darkreader-lock` 防二次反色；优化中文连续 `<em>`/`<strong>` 合并高亮、暗色卡片描边可见度、原生菜单深色表面及设置面板 Tab 焦点循环（`aria-modal="true"`）。
- **按站裁剪 CSS**：仅注入当前引擎对应的 Token 与修复样式，清理 `googleCSS` 重复顶栏规则。

## 使用

1. 在使用的脚本管理器中导入 `Search-Nova.user.js`，或将文件全文粘贴到新脚本并保存。
2. 停用旧 Search Material 3 Expressive 或旧 Search Nova，避免两套外观同时运行；同一脚本只在一个管理器中启用。AC-baidu 可保留。
3. 刷新 Bing、百度或 Google 的普通网页搜索结果页。
4. 点右下角设置，或在非输入框内按 `Alt+Shift+N`。`Esc` 关闭并恢复焦点。
5. 在“结果布局”选择“跟随 AC／默认双列”“单列”或“双列”。各站独立保存。小于 900px 内视口自动单列；常见手机触控横屏（宽不超过 1100px、高不超过 600px）也保持单列；桌面偏好保留。跟随 AC 的三、四列在小于 1320px 时收为双列。

“跟随 AC／默认双列”读取 AC 当前已加载的布局；没有可识别的 AC 列数时使用双列。明确选择单双列时由 Nova 控制有效列数。AC 的设置更新可能先异步加载样式，Nova 在对应样式到达后同步。

没有代为安装、切换日用脚本、修改 Firefox 配置或重启日用浏览器。

## 手机端（1.2.1）

本轮复现发现：桌面 `#b_header` 网格和表单 flex 规则被应用到原生手机的 `#tallhead`／`#mob_phead` 包装。390px 视口中表单曾达约575px，`#tallhead` 宽度为0、菜单横坐标为−42；页面横溢仍可为0，之前的通过判定不足。截图本身不能确定手机上安装的具体版本。

- 原生手机 Bing 使用独立结构标记和配色，不再进入桌面顶栏、表单、输入框、分类或联想框的结构规则；保留原生节点、尺寸、定位、输入状态和滚动逻辑。解析初期对触控页面先隔离桌面结构，避免原生初始化测到错误宽度；支持顶栏动态插入／替换。
- 修复深色原生图标、来源文字和子链接的可读性，以及分类栏右侧白色渐隐边；原生结果保持单列卡片。保留搜索提交控件的语义与事件。
- 新增真实匿名 Bing 手机结构／CSS 的18组 WebKit与Chromium检查（含320／390／430、844×390、深浅色、聚焦、document-start与顶栏替换），逐项检查控件边界、中心命中和文字对比度，而非只看页面横溢。另有两个引擎的匿名真实Bing、原生JS运行、document-start注入，检查展开→滚动→返回和输入框。
- 这些仍是桌面自动化引擎的iPhone模拟，不是iPhone真机或脚本管理器验收。Bing会按环境省略语音等控件；固定结构覆盖语音和图片按钮，真实页只验证实际提供的控件。最终两次真实页均未显示联想列表，不把联想选择流程称为通过。

以下为沿用的1.2手机能力：

- 320／390／430px 窄屏和 932×430 触控横屏覆盖；单列自然高度、较大的标题和搜索输入文字。没有修改原生 viewport 缩放许可，也不伪装用户浏览器的 UA。
- 设置按钮 48px；主要设置控件、关闭按钮和完整开关标签至少 44px。设置面板适配可见视口高度、安全区和短横屏，标题栏保持可关闭，内容可在面板内滚动。通过 `visualViewport` 的事件更新位置，没有增加永久轮询；不是实机软键盘或刘海安全区验收。
- 百度顶栏的实际尺寸由局部 `ResizeObserver` 跟踪，输入框增高／缩小和顶栏替换后重算占位。短视口／顶栏占比过大时改用普通流布局，让搜索栏能随页面滚走，避免遮住结果。
- 分类标签采用起始对齐的局部横向滚动；修复 Bing 320px 登录链接被版本切换链接盖住、标签列表默认间距过大，以及 Google 分类点击区域实际过矮的问题。
- 新增严格的 `m.baidu.com/s*` 入口，只在识别出 `#page #page-bd #results` 后启用。手机版 `#page` 被当作整个页面，绝不套用桌面分页样式；保留网站原生动态加载，禁用 Nova 的额外预取。
- Google 在缺少 `#center_col`、但具有 `#main #rso` 或 `#search #rso` 时补充结果根识别；不会把整个 `#main` 随意拆成卡片。百度移动根参考 AC 历史选择器，Google 分支用明确结构夹具验证，**均未确认当前线上全部手机结构**。
- Bing 手机页面保留原生分类栏几何，补充深色内容底色和底部操作栏留位。匿名 Firefox 手机 UA 的540px实页已在1.2.1重测；这仍是桌面Firefox的手机响应测试。

手机需要浏览器／脚本管理器支持用户脚本；本次没有实测具体手机的安装注入链路。手机版百度和电脑版按各自站点保存设置。

## 已保留的桌面与兼容修订

- 按参考截图加入紫红暖调顶栏、紫→粉→暖橙的一像素渐变描边、胶囊搜索框与选中分类，减轻结果卡边线。基础颜色和圆角参考本机 Firefox 161.0.1 的 Nova tokens；截图渐变是视觉演绎，不宣称是通用官方 tokens，也不读取私有浏览器主题。
- Bing、百度、Google 均支持独立单双列。网格按原 DOM 顺序排列；宽答案卡和已识别的 Google AI 概览跨整行。短卡自然高度，不为配齐长卡而拉伸。
- 百度修复标题及子元素浅底条、网址浅底条、深色摘要、分类栏纵排、固定搜索栏定位，以及传统输入框和现代 textarea 搜索栏。兼容 `#content_left > #double` 结果包装。
- AC 检测覆盖先后加载、直接挂到 `<html>` 的样式、样式内容变化和列数切换。当前 CSS 分段优先于可能过期的 `data-name`、`ac-style-mode`；能识别 `expandPageStyle`、单双列和三／四列样式。
- Google 针对 AC 周期性写入内联 `!important` 列数的行为，使用局部样式观察器维持有效布局；只在值不同时写入，没有新增永久轮询。退出网页搜索时恢复所接管属性，避免空闲刷新循环。
- 支持嵌套 Google `two-father` 包装；Bing 跨栏卡的覆盖强度能压过 AC 的结果重置规则。

另外定位并复现了 AC 27.28 自身的 Google 结构依赖：候选结果限定为 `.g`／`.cUnQKe`／`.Ww4FFb`，后续必须找到 `.A6K0A` 才添加 `two-father`／`two-child`。缺少这些结构时，即使写入两列属性，容器仍可能是 `display:block`，不会形成双列。`work/ac-google-diagnose.cjs` 使用原始识别函数和下载的 CSS，三组对照记录在 `work/ac-google-diagnosis.json`。这是可复现的上游失效路径，**尚未证明就是用户实际 Google 页面的唯一原因**；未修改 AC 源文件。

上述 AC 结论以下载的 **AC-baidu 27.28 源码、实际 Less 编译样式及针对性运行时复现**为依据，没有读取日用浏览器中安装的 AC 版本或设置，也不是所有 AC 功能组合的验收。AC 设置主动隐藏的 AI 模块不会被 Nova 重新显示。

## 保留的功能

- 默认跟随系统深浅色，可手动切换浅／深色、紫／蓝色和紧凑间距。系统字体、16px 卡片圆角、24px 设置面板和轻反馈。
- 无远程运行脚本、字体或 Material 动态配色依赖；移除图片取色、撞色、水波纹、磁吸和弹簧。
- Bing／百度可选连续加载，保留原生分页；关闭后停止额外请求。若 AC 也负责自动翻页，可关闭 Nova 连续加载，由一个脚本负责翻页。
- Google 保留原生分页，连续加载开关禁用。保留原有 AI 兼容代码；不声称覆盖线上全部 AI 结构。
- 设置使用各站 `localStorage`；存储被拒仍可启动，但不能持久保存。处理减少动画、强制颜色和键盘焦点，未完成全面无障碍审计。

## 验证范围（2026-12-06）

以下固定测试和行为报告均绑定最终成品 SHA256，精确清单在 `work/release-verification.json`。

- `node --check` 通过。
- Chromium：三引擎 × 1440／900／390px × 深浅色，18 组；断言实际网格、列数、卡片位置、包含关系、圆角与横溢。另有系统切换、手动覆盖、持久化、减少动画、强制颜色及禁用存储检查。
- 本机 Firefox 161：18 组同类固定页面检查；另有三引擎 AC 后加载、单双列切换及窄屏回退。隔离临时 profile、本地 HTML、模拟站点 location，不转发真实搜索请求。无头 Firefox 将 390px 外窗请求限制到约 500px 内视口；真正 390px 内视口由 Chromium 覆盖。
- AC 样式兼容：三引擎 × 两种加载顺序，共六个组合；覆盖属性回退、旧属性与新 CSS 不一致、三／四列、显式单列和窄屏。百度另外断言标题子元素／网址背景及短卡高度。
- 四组专项回归：Bing 答案跨栏；Google AI 跨栏；Google 嵌套包装、周期内联覆盖、明确单双列、窄屏与排除页面空闲；百度现代 textarea、`#double`、控件几何和文字对比度。
- 四组原有行为检查：Bing／百度预取追加、导入节点清理、关闭连续加载、SPA 结果根替换、HTTP 失败保留分页、Google AI 固定结构和图片搜索排除。不是完整远程 HTML 安全审计。
- 手机专项：18 组三引擎×320／390／430px×深浅色，另 3 组横屏／可见视口缩小，9 组 Bing 近似样式结构、百度手机根及 Google 备用根结构，共 30 条记录；额外 5 组覆盖 Bing 固定头部命中测试、百度输入框增缩／头部替换／200px 短视口、百度／Google 长标签可达性。断言真实矩形、命中元素和滚动结果；不是仅判断 CSS 字符串。
- 当前成品的真实 Bing：在匿名隔离 Firefox 直接注入，桌面双列、手机 UA 的 540px 内视口单列均检查结果数量、横溢和深浅截图。记录为 `work/firefox-live-bing-final-results.json`、`firefox-mobile-live-results.json`；后者仍是桌面 Firefox，非真机。
- 真实百度／Google：匿名移动访问遇到安全验证，未绕过，未获得可验收的手机结果 DOM。`work/firefox-live-results.json` 保留上次 1.1.0 的访问记录，不冒充本版已通过。**固定页面通过不等于这两个站点线上全面视觉验收。**
- 本轮新增的18组原生Bing结构及2组真实页报告为 `work/iphone-bing-results.json`、`work/iphone-live-results.json`，均绑定最终1.2.1 SHA；原30手机记录与5边界组也已重跑。`iphone-probe*.json`仅为过程诊断，不能代替最终门禁。
- 没有实测脚本管理器安装／注入链路。本轮主动检查五个维护脚本，LSP均为inconclusive（0个确认clean）；以语法门禁和实际浏览器回归为已完成证据。

本次没有读取日用 Cookie、历史、登录信息或剪贴板，也没有上传或公开发布。

## 文件

- `Search-Nova.user.js`：唯一需要导入的成品，不需要 Python、Node 或测试依赖。
- `preview-*.png`：基本固定页面预览。
- `compat-*.png`、`firefox-compat-*.png`：AC 样式／专项固定页面预览，非实际搜索结果。
- `firefox-live-*.png`：真实站点访问截图；百度／Google 可能为验证页，不能作通过证据。
- `work/fixture-results.json`、`firefox-fixture-results.json`、`behavior-results.json`、`compat-results.json`、`regression-results.json`：固定检查和针对性回归。
- `mobile-*.png`：手机固定结构、短视口与模拟键盘面板预览；`firefox-mobile-live-bing-*.png`：手机 UA 的真实 Bing 页面，非手机硬件截图。
- `work/mobile-results.json`、`mobile-edge-results.json`：手机／触控结构和边界行为检查。
- `work/firefox-live-bing-final-results.json`、`firefox-mobile-live-results.json`、`release-verification.json`：当前真实 Bing 访问记录和散列清单。
- `iphone-*-live-expanded.png`、`iphone-*-live-scrolled.png`：匿名真实Bing的iPhone模拟截图，非手机硬件截图。
- `work/iphone-bing.cjs`、`iphone-live.cjs`：原生Bing控件几何／对比度与真实页状态回归。
- `work/build-nova.py`、`foundation.js`、`theme.js`、`chrome.js`、`layout.js`、`baidu-fixes.js`、`google-results.js`、`mobile.js`、`bing-mobile.js`、`runtime.js`：维护与构建源码。构建仍以原始朋友脚本为站点适配来源。
- `work/ac-*.less`、`ac-compiled-*.css`、`ac-baidu-upstream.user.js`、`test-only-less.min.js`：本地测试参考，不会被成品加载。
- `work/previous-1.0.0.user.js`：上次交付版本留存。

原脚本未提供明确再分发许可证，保留来源归属；没有公开再分发。
