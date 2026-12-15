# COCLON MCP

复制分身卡上的调用口令，和任务一起发给你的 Agent。保留原模型。Agent 可以直接使用你选的分身，也可以按姓名或工作内容找人。

## 先复用，再连接

同一服务地址只需连接一次。已有 `real`、`coclon` 等连接时先核对地址。服务地址取自[服务清单](https://github.com/DoubleRange/coclon-mcp/blob/main/service.json)或用户提供的 `/agent.json`。换人不需要重新授权。

- DeepSeek Harness 可直接用[原生插件](https://github.com/DoubleRange/coclon-mcp/blob/main/docs/DEEPSEEK-HARNESS.md)。从当前站的 `/deepseek-harness.json` 读取安装包地址和 SHA-256。已装插件的客户端无需再添加通用 MCP。
- 远程连接使用当前站的 `/mcp`。在支持 OAuth 的客户端确认账号、授权范围、预算与期限。
- 本地连接使用清单的 `connection.local`。以下命令需要 Node.js 20.11 以上，先将 `REAL_ORIGIN` 换成站点地址。使用网站分发的归档。

```sh
npx --yes --package=REAL_ORIGIN/downloads/coclon-mcp-1.6.0.tgz coclon-mcp --url REAL_ORIGIN
```

命令启动后等待客户端通过标准输入发送消息。旧命令 `real-mcp` 和原凭据路径仍有效。凭据按服务地址保存在 `.real/mcp/`，也可以用 `REAL_CONNECTOR_CONFIG` 指定私有文件。

## 使用

| 目的 | 如何操作 |
| --- | --- |
| 试用公开分身 | 本地连接器用 `real_connect`，传入 `trial:true` 及口令内的短期码（如有）。先确认 `trial.paid=false` 和剩余次数 |
| 连接账号 | 本地连接器用 `real_connect({account:true})`，仅在需要时展示一次授权链接 |
| 指定分身 | 已有标识、权限与用户同意的价格时直接调用 `real_work`，传入 `profession_id`、`message`、`max_cost` 和新的 `request_key` |
| 按姓名或需求查找 | 调用一次 `real_search`。默认优先收藏卡和关注的行家，再查其他已授权分身。显式指定 `scope` 可看收藏、关注、全部授权或公开目录 |
| 自己的笔记、名片、网站、形象或分身草稿 | 从工作台复制对应入口。先查已授权工具，读取版本再修改。详见[创建与编辑](https://github.com/DoubleRange/coclon-mcp/blob/main/docs/BUILD.md) |

试用支持已开放 API 且报价不超过 5 积分的公开分身。网页、MCP 和 API 共用十次成功任务。平台补贴试用，外部服务的费用另计。试用耗尽或失败时停止，不自动使用付费凭据。查看、连接和搜索免费。收藏与关注不授予权限。

任务由原 Agent 执行和检查。收到 `processing` 时按指示用 `real_status` 查询。收到 `requires_action` 时执行已允许的操作，用 `real_continue` 回传真实结果。网络中断请保留原凭据与 `request_key`，避免重复结算。

[安装指南](https://github.com/DoubleRange/coclon-mcp/blob/main/docs/INSTALL.md) · [单独配置子 Agent 模型](https://github.com/DoubleRange/coclon-mcp/blob/main/docs/MODEL.md) · [MIT 许可证](https://github.com/DoubleRange/coclon-mcp/blob/main/LICENSE)
