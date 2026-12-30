#!/bin/bash
set -eu
cd "$(dirname "$0")"
export HF_HOME="$PWD/.venv/hf-cache" HF_HUB_OFFLINE=1
exec .venv/bin/python learn.py "$@"
