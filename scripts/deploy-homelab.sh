#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
host=${1:?Usage: deploy-homelab.sh SSH_HOST SERVER_ASSET_ROOT}
assets=${2:?Pass the server-side directory containing media/ and runtime/}
stack=/var/opt/docker/infinite-pc
revision=$(git rev-parse --short HEAD)
image="infinite-pc:$revision"

if [[ ! "$assets" =~ ^/[a-zA-Z0-9._/-]+$ ]]; then
    echo "Use an absolute server asset path without spaces." >&2
    exit 1
fi

ssh "$host" "test -r '$assets/media/index.json' && test -r '$assets/runtime/seabios.bin' && mkdir -p '$stack'"
docker build -t "$image" .
docker save "$image" | gzip | ssh "$host" 'gzip -d | docker load'
scp -q compose.yaml "$host:$stack/compose.yaml"
scp -q deploy/compose.tunnel.yaml "$host:$stack/compose.tunnel.yaml"
ssh "$host" "cd '$stack' && umask 077 &&
    printf '%s\n' 'INFINITE_PC_IMAGE=$image' 'INFINITE_PC_MEDIA=$assets/media' 'INFINITE_PC_RUNTIME=$assets/runtime' > .env.next &&
    mv .env.next .env &&
    if test -r tunnel/config.yaml; then
        docker compose -f compose.yaml -f compose.tunnel.yaml up -d --no-build --wait web
    else
        docker compose up -d --no-build --wait web
    fi"
