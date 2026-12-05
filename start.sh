#!/usr/bin/env sh
# Mesélő indítása Linuxon / macOS-en
cd "$(dirname "$0")" || exit 1
exec python3 server.py "$@"
