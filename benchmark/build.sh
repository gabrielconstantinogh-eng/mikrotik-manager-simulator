#!/usr/bin/env bash
set -euo pipefail
api=${1:?Usage: bash benchmark/build.sh /path/to/api [api-revision] [image-tag]}
root=$(git -C "$(dirname "$0")" rev-parse --show-toplevel)
revision=$(git -C "$api" rev-parse --verify "${2:-2d6cbb5914f43f465f800abe23cf443861749c4c}^{commit}")
tag=${3:-mikrotik-simulator-lab:0.1}
ctx=$(mktemp -d)
trap 'rm -rf "$ctx"' EXIT
mkdir "$ctx/api" "$ctx/simulator"
git -C "$api" archive "$revision" | tar -x -C "$ctx/api"
git -C "$root" archive HEAD | tar -x -C "$ctx/simulator"
printf '%s\n' "$revision" > "$ctx/simulator/benchmark/api-revision.txt"
docker build -t "$tag" -f "$ctx/simulator/benchmark/Dockerfile" "$ctx"
