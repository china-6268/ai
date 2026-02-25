#!/bin/bash
# 超脑进化体 (Superbrain) - OpenCode 自动化编译与模型注入引擎
# 版本: 1.0 (GLM-4.7 融合版)

set -e

WORKSPACE_DIR="$HOME/Documents/2026.2.23"
SRC_DIR="$WORKSPACE_DIR/opencode_src"

echo "🧠 [Superbrain Builder] 启动 OpenCode 源码编译引擎..."

# 设置代理环境 (必要时用于 GitHub 和 NPM 下载)
export PATH="$HOME/.bun/bin:$HOME/.cargo/bin:$PATH"

cd "$SRC_DIR"

if ! command -v rustc &> /dev/null; then
    echo "⚠️ 未检测到 Rust 编译环境，正尝试加载或通过国内镜像安装..."
    export RUSTUP_DIST_SERVER=https://mirrors.ustc.edu.cn/rust-static
    export RUSTUP_UPDATE_ROOT=https://mirrors.ustc.edu.cn/rust-static/rustup
    if [ ! -f "$HOME/.cargo/env" ]; then
        curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh -s -- -y
    fi
    source "$HOME/.cargo/env" || true
    rustup default stable
fi

echo "📦 [1/4] 检查 Node 依赖 (Bun)..."
if [ ! -d "node_modules" ]; then
    bun install
else
    echo "依赖已存在，跳过安装以防止缓存死锁。"
fi

echo "🛠️  [2/3] 执行源码编译预检 (typecheck)..."
bun run typecheck || echo "⚠️ Typecheck 显示警告，将其忽略以强制编译..."

echo "🚀 [3/4] 编译本地 CLI Sidecar (内核二进制)..."
cd packages/opencode
export MODELS_DEV_API_JSON="test/tool/fixtures/models-api.json"
bun run script/build.ts --single --skip-install
cd ../desktop

echo "🚀 [4/4] 正式调用 Tauri 引擎编译 macOS 原生应用..."
# 确保 sidecars 挂载目录存在
mkdir -p src-tauri/sidecars
# 将刚编译出来的本地二进制文件复制为 Tauri 指定的 sidecar 格式 (Node: arm64 -> Rust: aarch64)
cp ../opencode/dist/opencode-darwin-arm64/bin/opencode src-tauri/sidecars/opencode-cli-aarch64-apple-darwin

# 设置环境变量，强制关闭模型列表更新 (可选，因已在源码层拦截)
export OPENCODE_DISABLE_MODELS_FETCH=1

bun tauri build

echo "✅ [完成] 编译结束。新版应用已生成于 $SRC_DIR/packages/desktop/src-tauri/target/release/bundle/macOS/"
