#!/bin/bash
# ==============================================================================
# 最强大脑 (Superbrain) 终极启动引擎
# 说明：此脚本用于将安全的本地凭证 (.env) 注入并唤醒底层的 OpenClaw 应用
# ==============================================================================

echo "🚀 [Superbrain Ignition] 正在准备超脑环境..."

# 1. 确保在正确的根目录下
BASE_DIR="/Users/liuzengyu/Documents/2026.2.23/superbrain_core/config"

# 2. 检查凭证文件是否存在
if [ ! -f "$BASE_DIR/feishu_credentials.env" ] || [ ! -f "$BASE_DIR/skills_secrets.env" ]; then
    echo "❌ [错误] 找不到安全的 .env 凭证文件！"
    echo "请确保 feishu_credentials.env 和 skills_secrets.env 存在于 $BASE_DIR"
    exit 1
fi

echo "🔐 加载安全神经元网络 (Environment Variables)..."

# 3. 环境变量注入：将 .env 文件中的值读入当前 Shell 会话，但不打印出来以防泄露
set -a
source "$BASE_DIR/feishu_credentials.env"
source "$BASE_DIR/skills_secrets.env"
set +a

echo "✅ 神经元挂载完毕！"

# 4. 判断底层 OpenClaw 躯干是否存在
OPENCLAW_APP="/Applications/OpenClaw.app"

if [ -d "$OPENCLAW_APP" ]; then
    echo "🤖 探测到原生 DMG 躯干，正在唤醒并注入全局变量..."
    
    # 彻底关掉可能已经在此前没有密码状态下裸奔启动的 OpenClaw
    pkill -x "OpenClaw" 2>/dev/null
    sleep 1
    
    # 带着当前的超强环境变量，启动原生 App
    # 使用 nohup 让它脱离当前终端的绑定，在后台静默绽放
    nohup "$OPENCLAW_APP/Contents/MacOS/OpenClaw" > /dev/null 2>&1 &
    
    echo "🎉 [唤醒成功] 您的原生桌面端超脑已启动！请在右上角菜单栏寻找它的图标。"
else
    echo "⚠️ [警告] 未能在 /Applications/ 找到原生 OpenClaw 躯干！"
    echo "如果您想走纯终端模式（不依赖 DMG），请确保全局安装了 npm i -g openclaw，并修改此脚本的启动逻辑。"
    exit 1
fi
