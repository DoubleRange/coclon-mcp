# DeepSeek Harness 连接

官方规范核对：2026-11-09；验证版本 DSH 0.2.2-rc.1、Node 24.11.0。使用官方 MCP 客户端。插件不改变平台人格、检索、价格、权限或主 Agent 模型，不附带任何私人材料。

2026-11-14：已用官方原生 spawn 服务、COCLON 模型 API 和真实上游跑通文件读取、修改、检查失败、返修、复查通过，共 6 轮。使用隔离账号和文件，主 Agent 路由保持独立；不代表已替用户配置桌面允许列表。任务上下文与复现见 [模型 API 长任务](https://github.com/DoubleRange/coclon/blob/research/skill-handoff-round2/docs/provider-task-context.md)。平台不再另设 4/24/64 轮或试用小上下文限制。


## 人物、分身与连接

人物是认识和关注的对象；分身是该人在某个方向上的能力，也是实际调用与计费的单位。关注不等于授权，浏览不启动工作。一个人物可以有多个分身，每次任务可以指定或组合不同分身，没有全局“当前分身”。

- **免费试用**：不必登录或打开授权页，默认浏览全部人物；十次成功任务由所有人物、分身和渠道共用，不是每个分身各十次。
- **连接账号**：在一个网页勾选公开调用及需要的可选编辑权限、确认预算与期限，然后返回插件；只连接一次，凭据持续保存。人物与分身在接入后再选。
- **插件内选择**：先点人物，再看 Ta 的分身。点“复制调用口令”，发送给当前 Agent；口令带确切分身标识，复用现有连接，不改变主模型。
- **范围与费用**：账号可切换我的关注、收藏的分身和全部行家；试用默认全部。插件分别显示试用余量、账号余额和连接预算。范围不足或到期才需要调整授权，切换人物本身不重新授权。

0.5.0 修正浏览范围和关注请求与原生 RPC 校验不一致的问题；网络暂不可用保留凭据和原授权请求，界面继续检查同一连接。等待确认、已授权及凭据已保存是不同阶段，不能把人物列表加载失败当作授权失败。账号模式与试用模式仅由用户主动切换，不自动转为付费。
## 给使用者

网站原来的「复制给 Agent」入口保持不变。Agent 读取 `/agent.json` 的 `plugins.deepseekHarness`，取得当前服务器的安装包、校验值和操作指南。独立清单：`/deepseek-harness.json`。

先检查当前 profile 是否已有指向同一 COCLON 地址的 `real` / `coclon` 连接。有则复用。没有才在当前 profile 安装插件；不要另外建立一个用户不会启动的 profile。

```sh
dsh plugin --profile desktop add https://sellers-sleeping-accounting-retirement.trycloudflare.com/downloads/dsh-plugin-coclon-0.7.0.tgz
```

`desktop` 必须替换为实际正在使用的 profile；Web 默认通常为 `web`。也可在插件页面添加包地址，或让创造模式下的 Plugin Manager 按当前版本提供的 `install_bundle` 工具 schema 安装此 tarball。不要猜工具参数。先看安装结果，再看工具是否出现：`application: applied` 才是当前会话已应用；`restart-required` 需重启当前 profile；安装失败不算已连接。

工具前缀为 `mcp__coclon__`。已有连接且口令包含分身标识与已同意的报价时，直接用 `real_work`。只有姓名或任务时调用一次 `real_search`，先查收藏和关注，未命中再查可调用分身。首次设置才需要 `real_connect`。公开试用沿用原十次额度与上限；连接检查不发起工作，不扣次。复制清单携带试用码时，原样传给 `real_connect` 的 `code`，并按清单选择 `trial:true`，不要把码写入插件配置。

重启或切换分身不重新安装。插件沿用 `.real/mcp/<origin-hash>.json`，亦可在配置中指定已有私有 `credentialFile`。网络失败保留凭据；仅失效、撤销或新的权限需求才重新授权。试用耗尽不能自动转付费。编辑个人资料或分身需本人单独授予对应权限，插件不会发布、改价或扩大授权。

## 技能同步

工作台「知识/技能 → 技能 → 用 Agent 整理」可以复制同步口令，或让 Agent 从当前对话提炼一条你认可的做法。已有技能权限时直接使用。缺少权限时通过 `real_connect({"skills":true})` 申请一次，保留原分身连接。先比较改动，再经本人同意保存。只授权同步不会扣分身积分，原有公开版本不变。

## 原生控制面板（0.7.0）

打开 Harness「插件 → COCLON」，即可直接操作：

- **登录 COCLON / 开始试用**：复用同一条 MCP 连接。账号登录在 COCLON 自己的授权页完成，插件不收密码；授权后面板自动刷新。公开试用无需登录。
- **人物 → 赛博分身**：搜索人物、查看其方向、价格和可调用状态。每个分身显示是否可调用。关注与浏览不扣积分，也不授予调用权。
- 登录账号后先看「我的关注」，首次没有关注时打开「全部行家」。「收藏的分身」列出已收藏且当前授权可以使用的卡。面板显示每日进度，可打开「我的卡组」或「积分与声望」。
- **按任务调用**：没有固定的“当前分身”。Agent 根据本次任务选择合适分身，必要时组合多个方向；你点名时优先按你的指定。面板浏览不改变模型，也不发起任务。
- **积分**：账号积分余额、本连接剩余预算、单次价格上限分开显示；访客显示免费剩余次数。读取余额、搜索和切换均不发起任务。
- **管理连接 / 查看积分**：进入 COCLON 网站处理授权范围与账户。插件不能自行扩大授权或把试用转为付费。

MCP 是给 Agent 的调用接口；插件是在同一接口上增加可见的账户与分身面板，不是另一套计费系统。已连接 MCP 的用户应复用原凭据，并避免同时启用两份相同工具。

安装失败若出现 `--registry=https://github.com/...`，表示把仓库网页误填成了 npm 安装源。安装源恢复默认或使用 `https://registry.npmjs.org/`，插件地址填上面的 `.tgz` 下载链接。GitHub 仓库地址是源码地址，不是 npm registry。

## 插件更新（0.3.0 起）

面板打开时自动检查公开版本，也可以点「检查更新」。有新版会显示「更新至 x.y.z」。点击后，宿主从当前 COCLON 同源入口读取清单，下载并校验 SHA-256，把校验过的本地压缩包交给 Harness 原生安装器；不依赖 npm 上的同名插件，不使用页面保存的错误 registry，不执行额外构建脚本。

安装结果以 Harness 返回为准：实时生效显示完成；需要重启显示「新版已安装 · 重启 Harness 后生效」。失败不清理已有登录、授权或关注列表，不自动重试、不降低兼容要求。只有 Harness 所有者可以准备更新，模型侧 MCP 工具没有更新能力。

**0.2.1 及更早版本没有此按钮，需最后手动更新一次到 0.3.0。以后可在插件里更新。** 这是检查并由用户点击更新，不是后台静默安装。更新检查、下载不发起分身任务，不扣积分。

## 插件设置

可修改 `baseUrl`、稳定的 `serverName`、选填 `preferredProfession`、`credentialFile`、`nodeCommand` 和单次调用超时。超时是上限，不是预计等待时间。`preferredProfession` 只提示选择，不授予使用权。修改分身不需要重装插件。

配置变更仍走 Harness 的插件设置。手动 profile override 必须保留完整行配置：

```yaml
- id: coclon
  config:
    baseUrl: https://your-coclon-host.example
    serverName: coclon
    preferredProfession: kun-management-phd
```

不要写通用 `mcpServers` JSON。包已包含预构建 JavaScript，不需要 `prepare`、额外 Skill 或允许安装构建脚本。运行使用 Harness 自己的 Node；若桌面发行版的运行时无法作为 Node 子进程执行，在 `nodeCommand` 指定已安装的 Node >=24.9.0。

## 两种使用方式

**MCP，默认方式**：Harness 保持原模型。COCLON 分身根据任务提供方法、判断、表达与建议，Harness 使用本地文件和工具继续执行。简单任务可直接返回结果。安装插件不会下载私有 Skills 或自动调用本地工具。

**模型 API，可选方式**：设置 → 模型 → 添加模型提供商 → 自定义模型 API。Provider ID 用 `coclon`，基础 URL 为清单所在服务器的 `/v1`，协议选择 **OpenAI Chat Completions**。凭据使用 COCLON 已授权的私有访问密钥；从「获取可用模型」或 `GET /v1/models` 选择精确分身模型 ID。不得选 Responses 或 Anthropic Messages。令牌只进入 Harness 私有凭据系统，不输出到对话、URL 或 Git。

用户明确选择该模型后，COCLON 负责模型推理与分身上下文，Harness 继续负责执行工具。不要因安装 MCP 插件自动改掉主模型。

希望主 Agent 保持原模型时，直接按下面的子智能体方式设置。所谓“默认分身模型”是从授权模型列表中选出的准确模型 ID，不需要再开户到上游模型公司。

### 给子智能体单独分配模型

官方已发布 SDK `0.2.2-rc.1` 支持此能力，但要分别满足三个条件：

1. COCLON：现有密钥的 `GET /v1/models` 包含目标分身；401 表示凭据失效，列表缺少模型需核对授权、公开状态或报价限制，不能换成同名人物。
2. Harness「设置 → 模型」：添加或复用 COCLON 自定义模型提供商。Provider ID 如 `coclon`，`baseURL` 为本网站 `/v1`，协议 OpenAI Chat Completions；密钥保存在私有凭据系统。添加提供商不更换当前主模型。
3. Harness「插件 → 子智能体」：开启子智能体模型选择，将准确的提供商和模型组合加入允许列表。**保存后开启新对话**；当前对话的允许列表在会话创建时已经固定，不因后续设置自动扩大。

例如 FX 的「色彩搭配」模型 ID 为 `real-frontier-0a3958b110`，允许组合是 `provider=coclon` 和该精确模型 ID；`coclon` 必须替换成实际已注册的 Provider ID。先由 `/v1/models` 确认可见，再设置，不能仅依据公开页面取得访问权。

新对话中调用 `list_subagent_models`（当前安装版本提供此工具时）核对可用组合，再用实际子智能体工具 schema 同时传入 `provider` 与 `model`。不要猜工具名或将模型 ID 填成 provider。子智能体执行后确认其实际模型；主 Agent 保持原模型。安装检查只做发现，不发起计费任务。

一次配置后复用连接。任务口令可以是：“用 COCLON 的该分身模型启动原生子 Agent，使用你自己的文件与执行工具完成任务；不要用 real_work 代替模型 API，不切换主 Agent。”具体 provider/model 从本机可用列表读取。

为自定义分身模型保守设置 `contextWindow: 64000`、`maxTokens: 4500`、文字输入；它们是当前接入建议，不是底层上游能力声明。若使用 Harness `dsh-compaction-basic`，为小于默认窗口的模型明确配置 `headroomTokens: 4096`、`maxTokens: 2048`、`retainTokens: 8192`；不能照搬默认 65536 余量。参考验证脚本用此配置挂载官方压缩器，但此次短任务未触发压缩；压缩消息接续另外有协议回归。

若 Agent 只列出 `sufe-kun`，它只是当前可见的模型路由；需依次核对上述三项，不能直接断言 COCLON 未授权 FX。插件的 MCP 选择面板不会自动注册 API 模型。MCP 路径是原模型向 FX 咨询；API 子智能体路径才是子智能体使用 FX 的人格、Skills 与知识推理，同时由 Harness 执行工具。

核对依据：已安装官方 `dsh-tool-subagent` 的 `Config.modelSelection/modelDiscovery`、`model-selection-settings` 的新顶层会话策略，以及 `AllowedModelRoute` 精确匹配。已确认 SDK 结构支持，不冒充用户桌面配置完成或 FX 真实任务实测。若旧版没有这些设置/工具，先核对版本，暂用 MCP，不为此改掉主模型。

## 维护与实测边界

包定义在 `ops/deepseek-harness/`，桥和工具从 `ops/mcp/node/` 原字节加入白名单 tarball；无第二份授权、计费实现。`scripts/export-deepseek-plugin.mjs` 导出公开源码包到连接器仓库 `deepseek-harness/`。`dsh-plugin-coclon@0.3.0` 的 MCP peer 固定为 `0.2.2-rc.1`；其余版本需通过范围和 peer 检查，不能把最新 master 文档当作已发布版本的实现。

隔离验证区分：包结构/摘要、官方 Cordis 工具注册、真实 stdio/平台 API 往返、保存凭据后的卸载重载；合成模型只验证工作与结算链路，不用于能力质量排名。本轮结果：官方 CLI 安装与配置层生效、14项工具注册、真实 stdio → 平台 API 合成任务、卸载重载后 connected/reused=true 与凭据不变；连接和分身列表不计费。0.3.0 另在官方 Harness Web UI 实测原生详情页、账户/预算读取、人物切换、当前分身保存及重启恢复；使用隔离合成账号，余额不因选择变化。桌面发行版点击安装、真实用户任务、API独立子Agent未据此宣称通过。

## 官方依据

- [打包与安装插件](https://deepseek-harness.github.io/deepseek-harness/develop/basic/publish)
- [持久化插件与应用状态](https://deepseek-harness.github.io/deepseek-harness/develop/practice/dynamic-cordis)
- [官方 MCP 客户端](https://github.com/deepseek-ai/deepseek-harness/tree/master/packages/mcp/mcp-client)
- [模型 API 配置](https://deepseek-harness.github.io/deepseek-harness/guide/providers)

人物区包含头像、身份、公开简介与经历，以及各分身的能力摘要、技能标签和选择状态。只展示网站已公开的资料；知识库与原始人格不进入面板。

更新入口新增 3 项回归；全部 307 项项目测试通过。0.3.0 更新链路使用隔离账号、合成旧版本和真实官方安装器验证，不消耗真实用户积分。

## 面板维护

`client.source.mjs` 为浏览器源码，`client.js` 是预构建的 lazy-CJS 浏览器包；安装时不构建。使用官方 Remote 元数据、owner-only RPC 与 `plugins.bundle.config` 原生插槽。浏览器只拿到展示数据，凭据留在宿主私有文件。

`GET /v1/account` 使用原有 Bearer 密钥，返回当前账号显示名、钱包余额、连接预算及试用余量；不返回原始密钥、个人资料或知识库。撤销连接后即不可读取。该接口不会消耗任务。

源码构建在 COCLON 主仓库运行 `node scripts/build-deepseek-client.mjs <DSH开发依赖目录>`，固定 SDK `0.2.2-rc.1`。协议 RemoteInfo 的 MIT 声明保留于 `THIRD_PARTY_LICENSES.txt`。0.1.0、0.2.0、0.2.1 压缩包保留原字节，升级使用新的 0.3.0 地址。


2026-11-09：账号授权页已收敛为公开分身调用、个人资料编辑、分身草稿编辑三项勾选，预算有界且可展开修改，不在授权页挑人物。接入后再选择可调用分身。服务标识 COCLON 和 `websiteUrl` 使用真实服务地址，不应把简称当域名；现有授权无需重建。

2026-11-09：0.4.0 新增账号人物关注并默认按关注查找；MCP账号 real_roles / real_search 默认范围一致，catalog 显式全体。试用调用仍发现全部合资格分身。取消全局当前分身，新版忽略旧选择偏好，按任务灵活选择与组合。0.3.0 安装包原字节保留。
