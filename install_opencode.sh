#!/bin/bash
set -e

# 设置代理环境，确保能顺畅拉下 GitHub 仓库及 Node 依赖
export https_proxy=http://127.0.0.1:7897 http_proxy=http://127.0.0.1:7897 all_proxy=socks5://127.0.0.1:7897
export npm_config_proxy=http://127.0.0.1:7897
export npm_config_https_proxy=http://127.0.0.1:7897

echo "[OpenCode Builder] 正在从 GitHub 拉取 v1.2.10 源码..."
git clone -b v1.2.10 https://github.com/anomalyco/opencode.git ~/Documents/2026.2.23/opencode_src

cd ~/Documents/2026.2.23/opencode_src
echo "[OpenCode Builder] 拉取成功！正在安装 NPM 依赖 (这可能需要几分钟)..."
npm install

echo "[OpenCode Builder] 依赖安装完成！准备进入下一阶段 (魔改配置)..."
