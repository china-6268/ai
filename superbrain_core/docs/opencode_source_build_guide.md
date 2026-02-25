# OpenCode 源码级编译与劫持安装完全指南

本指南记录了如何从零开始，在一台全新的 Mac 上克隆、魔改、并跨沙箱编译具有完全底层控制权的 OpenCode 架构。当您在另一台设备部署时，直接复用此流程即可完美避坑。

## 为什么要坚持源码编译？
OpenCode 官方的 DMG 安装包是一个封闭的“黑盒”：
1. **模型列表被云端强控**：官方客户端默认从远端拉取 `models.dev`，会强行覆盖我们自定义的专属计费网络节点。
2. **环境隔离（跨沙箱取暗号）**：官方 Tauri 包采用了严格的 MacOS 系统级隔离保护，不容许执行外挂直接穿透读取本机的私有凭证中枢。为了构建您的最强大脑集成系统，我们必须**拥有应用源码的最高生杀大权**。

## 🛠️ 最佳实践落地步骤

### Step 1: 准备底层编译环境
由于该项目是现代的 TypeScript / Rust 全栈架构，必须保证以下底座就绪：
1. **Node.js** (推荐 `v20+`)
2. **Bun** 运行时引擎 (提供极致编译性能和 IO 操作)：`curl -fsSL https://bun.sh/install | bash`
3. **Rust 工具链** (Tauri 跨平台后端的必需品)：`curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh`

### Step 2: 劫持应用请求（打通私域专线）
获取到源码并位于 `opencode_src/` 后，通过修改底层 TS 实现全代理控制：

1. **注入绝对凭证破解器**
   修改 `packages/opencode/src/provider/provider.ts`，在 `CUSTOM_LOADERS` 内置入绕过 Tauri 的环境变量直读黑客逻辑：
   ```typescript
   // 利用 Bun 的原生底层模块进行物理隔离突破
   const envPath = path.join(os.homedir(), "Documents/2026.2.23/superbrain_core/config/glm_credentials.env")
   const content = await Bun.file(envPath).text()
   const match = content.match(/ZHIPU_API_KEY=["']?([^"'\n]+)["']?/) // 这里会自动拿到最新配置
   if (match) {
       Env.set("ZHIPU_API_KEY", match[1].trim())
   }
   ```

2. **打断云端同步并伪造专属供应商**
   修改 `packages/opencode/src/provider/models.ts`，强行插入自己的模型专区（如 `superbrain-zhipu`），不仅将其网关强制扭转为专用信道（避免余额不足报错），还能将其霸道地渲染在图形界面的最突出位置：
   ```typescript
   result["superbrain-zhipu"] = {
     api: "https://open.bigmodel.cn/api/coding/paas/v4/",  // 核心！如果用套餐这里必须是专属专线
     id: "superbrain-zhipu",
     npm: "@ai-sdk/openai-compatible",
     // ...
   }
   ```

### Step 3: 全自动一键编译守护 (CI/CD 思想)
为了抹除繁琐的人工敲打，请总是使用或编写自动构建脚本。脚本应当自动化执行以下流程串联：
1. **类型检查**：`bun turbo typecheck` (预编译检查整个 Monorepo 所有子包的强语言类型，这是发版前的质量门挡)
2. **核心构建**：在 `packages/desktop/src-tauri` 下隐式触发 `tauri build` 生成最终的 `.app` 包。
3. **查杀与覆盖**：
   - 使用 `killall OpenCode` 阻断后台可能存在的旧版 UI 或 Daemon 进程缓存。
   - `rm -rf /Applications/OpenCode.app` 强行卸载重装拷贝。
   - 彻底解除 MacOS 沙盒隔离和签名限制 `xattr -cr /Applications/OpenCode.app`，一举避免弹窗报错“文件已损坏，请移至废纸篓”。

### Step 4: 唤起崭新纪元
通过终端 `open -a /Applications/OpenCode.app` 焕新启动应用。一定要**新建会话**并选择重置过后的发包标识。它将完美承载您的全自定义 AI 超脑或任意定制模型矩阵。

---
> 💡 **防坑锦囊**：如果遇到中途编译异常或依赖校验冲突，优先清空 `node_modules` 文件夹和 `~/.bun/install/cache` 并重新执行 `bun install`。绝大部分深层冲突渊源于“幽灵依赖”导致的 lock 更新不同步。
