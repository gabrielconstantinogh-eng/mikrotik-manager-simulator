#!/usr/bin/env bash
set -euo pipefail
api=${1:?Usage: bash benchmark/build.sh /path/to/api}
root=$(git -C "$(dirname "$0")" rev-parse --show-toplevel)
revision=2d6cbb5914f43f465f800abe23cf443861749c4c
git -C "$api" cat-file -e "$revision^{commit}"
ctx=$(mktemp -d)
trap 'rm -rf "$ctx"' EXIT
mkdir "$ctx/api" "$ctx/simulator"
git -C "$api" archive "$revision" | tar -x -C "$ctx/api"
git -C "$root" archive HEAD | tar -x -C "$ctx/simulator"
docker build -t mikrotik-simulator-lab:0.1 -f "$ctx/simulator/benchmark/Dockerfile" "$ctx"
