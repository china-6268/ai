#!/bin/bash
# ==============================================================================
# 超脑 (Superbrain) 极速倒带回滚引擎
# 说明：此脚本用于在冒烟测试失败或发现新版本致命 Bug 时，1秒内物理回滚到上一个稳定版本。
# ==============================================================================

SOURCE_DIR="/Users/liuzengyu/Documents/2026.2.23/superbrain_core/openclaw_src"
BACKUP_DIR="${SOURCE_DIR}.bak"

echo "🚨 [Rollback Engine] 正在启动紧急状态回滚协议..."

# 1. 验证备份可用性
if [ ! -d "$BACKUP_DIR" ]; then
    echo "❌ [致命错误] 找不到历史备份文件夹 ($BACKUP_DIR)，无法执行回滚！"
    exit 1
fi

# 2. 物理灭杀故障进程
echo "⚔️ 正在切断并隔离故障进程..."
pkill -f "openclaw" || true

# 3. 核心沙箱掉包
echo "📦 正在执行物理级软路由切换，用上一个稳定构建覆盖故障源码..."
rm -rf "$SOURCE_DIR"
cp -a "$BACKUP_DIR" "$SOURCE_DIR"

# 4. 稳定版重新点火
echo "🔥 源码层回退完毕。正在重新点燃稳定内核..."
cd "$SOURCE_DIR" || exit
nohup npm start -- gateway > openclaw_runtime.log 2>&1 &

echo "🏥 [恢复成功] 抢救已完成！超脑已恢复至上一次健康运转状态。"
echo "您可以执行 tail -f $SOURCE_DIR/openclaw_runtime.log 来观察它。"
