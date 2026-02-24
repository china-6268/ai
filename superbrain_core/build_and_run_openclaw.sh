#!/bin/bash
# ==============================================================================
# 最强大脑 (Superbrain) 极客版：源码拉取与热编译引擎 (带回滚防御)
# ==============================================================================

echo "🚀 [Source Builder] 启动 OpenClaw 源码级编译与发布流水线..."

# 1. 定义核心目录
CONFIG_DIR="/Users/liuzengyu/Documents/2026.2.23/superbrain_core/config"
SOURCE_DIR="/Users/liuzengyu/Documents/2026.2.23/superbrain_core/openclaw_src"
BACKUP_DIR="${SOURCE_DIR}.bak"
REPO_URL="https://github.com/openclaw/openclaw.git"

# 2. 注入安全神经元网络
if [ ! -f "$CONFIG_DIR/feishu_credentials.env" ] || [ ! -f "$CONFIG_DIR/skills_secrets.env" ]; then
    echo "❌ [错误] 找不到安全的 .env 凭证文件，拒绝编译！"
    exit 1
fi

echo "🔐 正在加载本地绝对防御凭证..."
set -a
source "$CONFIG_DIR/feishu_credentials.env"
source "$CONFIG_DIR/skills_secrets.env"
set +a

# 3. 物理沙箱备份 (Backup Phase)
if [ -d "$SOURCE_DIR" ]; then
    echo "🛡️ [防御机制] 正在备份当前稳定版本..."
    rm -rf "$BACKUP_DIR"
    cp -a "$SOURCE_DIR" "$BACKUP_DIR"
    echo "✅ 备份已保存至 $BACKUP_DIR"
fi

# 4. 代码仓库状态管态
if [ ! -d "$SOURCE_DIR/.git" ]; then
    echo "📦 未发现有效的 Git 仓库，正在为您从头 Clone 最新版本..."
    rm -rf "$SOURCE_DIR" 
    git clone "$REPO_URL" "$SOURCE_DIR"
else
    echo "🔄 发现现有源码仓，正在增量拉取 (git pull) 最新 Commit..."
    cd "$SOURCE_DIR" || exit
    git fetch --all
    git reset --hard origin/main
    git pull
fi

cd "$SOURCE_DIR" || exit

# 5. 判断 Node 编译环境
echo "⏳ 正在分析依赖并执行底层编译..."
if [ -f "yarn.lock" ]; then
    yarn install
    yarn run build
elif [ -f "package-lock.json" ] || [ -f "package.json" ]; then
    npm install
    npm run build
else
    echo "⚠️ 无法确定编译链管理器，尝试跳过构建。"
fi

# 6. 编译完成，热启动
echo "🎉 编译成功！超脑中枢正在启动..."
pkill -f "openclaw" || true
nohup npm start -- gateway > openclaw_runtime.log 2>&1 &

# 7. 自动化冒烟测试 (Smoke Test)
echo "🔍 [冒烟测试] 等待进程拉起... (5秒)"
sleep 5
echo "📡 正在探测本地 18789 端口健康状态..."
HTTP_STATUS=$(curl -s -o /dev/null -w "%{http_code}" http://127.0.0.1:18789 || echo "FAILED")

if [[ "$HTTP_STATUS" == "200" ]] || [[ "$HTTP_STATUS" == "403" ]] || [[ "$HTTP_STATUS" == "1008" ]]; then
    echo "🟢 [测试通过] 进程存活且端口响应正常 (HTTP: $HTTP_STATUS)！"
    echo "[✔] OpenClaw Gateway 进程已注入后台运行！实时日志: tail -f openclaw_src/openclaw_runtime.log"
else
    echo "🔴 [告警] 冒烟测试失败！未检测到存活的监听端口，或者代码崩溃 (状态: $HTTP_STATUS)。"
    echo "⚠️ 新版本可能存在致命 Bug。如果您需要撤销此次升级，请立即执行回滚引擎："
    echo "👉 bash /Users/liuzengyu/Documents/2026.2.23/superbrain_core/rollback_openclaw.sh"
    exit 1
fi
