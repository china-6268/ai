#!/bin/bash
set -e
export https_proxy=http://127.0.0.1:7897 http_proxy=http://127.0.0.1:7897 all_proxy=socks5://127.0.0.1:7897
export npm_config_proxy=http://127.0.0.1:7897
export npm_config_https_proxy=http://127.0.0.1:7897

echo "[OpenCode Builder] 正在从 GitHub (Shallow) 拉取 v1.2.10 源码..."
git clone --depth 1 -b v1.2.10 https://github.com/anomalyco/opencode.git ~/Documents/2026.2.23/opencode_src

cd ~/Documents/2026.2.23/opencode_src
echo "[OpenCode Builder] 浅层拉取成功！正在安装 NPM 依赖..."
npm install

echo "[OpenCode Builder] 依赖安装完成！"
