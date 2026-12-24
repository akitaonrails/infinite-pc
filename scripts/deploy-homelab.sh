#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
host=${1:?Usage: deploy-homelab.sh SSH_HOST SERVER_ASSET_ROOT [ACCESS_ORIGIN]}
assets=${2:?Pass the server-side directory containing media/ and runtime/}
access_origin=${3:-}
stack=/var/opt/docker/infinite-pc
revision=$(git rev-parse --short HEAD)
image="infinite-pc:$revision"
netlify_origin=${INFINITE_PC_NETLIFY_ORIGIN:-}
local_release=${INFINITE_PC_LOCAL_RELEASE:-}

if [[ ! "$assets" =~ ^/[a-zA-Z0-9._/-]+$ ]]; then
    echo "Use an absolute server asset path without spaces." >&2
    exit 1
fi

if [[ -n "$access_origin" ]]; then
    if [[ ! "$access_origin" =~ ^https://[a-zA-Z0-9.-]+$ ]]; then
        echo "Pass an HTTPS Access origin without a path." >&2
        exit 1
    fi
    for resource in / /media/index.json /media/objects/verify.img /runtime/pcem/roms/verify.bin; do
        headers=$(curl --silent --show-error --max-time 15 --output /dev/null --dump-header - "$access_origin$resource")
        if ! grep -Eiq '^location: https://[^/]+/cdn-cgi/access/login/' <<< "$headers"; then
            echo "Cloudflare Access did not intercept $resource." >&2
            exit 1
        fi
    done
elif [[ "$assets" == */private ]]; then
    echo "Pass the Cloudflare Access origin when deploying the private collection." >&2
    exit 1
fi

if [[ -n "$netlify_origin" || -n "$local_release" ]]; then
    [[ -n "$netlify_origin" && -n "$local_release" ]] || {
        echo 'Set both INFINITE_PC_NETLIFY_ORIGIN and INFINITE_PC_LOCAL_RELEASE for a paired deployment.' >&2
        exit 1
    }
    catalog=$(node scripts/check-catalog-parity.mjs "$local_release" "$netlify_origin")
    read -r index digest <<< "$catalog"
    [[ "$index" =~ ^index(-[a-z0-9-]+)?\.json$ && "$digest" =~ ^[a-f0-9]{64}$ ]]
    ssh -o BatchMode=yes -o ConnectTimeout=10 "$host" \
        "printf '%s\n' '$digest  $assets/media/$index' | sha256sum -c -"
fi

ssh -o BatchMode=yes -o ConnectTimeout=10 "$host" "test -r '$assets/media/index.json' && test -r '$assets/runtime/seabios.bin' && mkdir -p '$stack'"
docker build -t "$image" .
if [[ -n "$netlify_origin" ]]; then
    bundle_pattern='/assets/index-[a-zA-Z0-9_-]+\.js'
    live_bundle=$(curl -fsS --max-time 15 -H 'Cache-Control: no-cache' "$netlify_origin" | grep -Eo "$bundle_pattern")
    local_bundle=$(docker run --rm --entrypoint cat "$image" /usr/share/nginx/html/index.html | grep -Eo "$bundle_pattern")
    [[ "$live_bundle" == "$local_bundle" ]] || {
        echo 'Netlify is serving a different application bundle. Wait for the matching production deployment.' >&2
        exit 1
    }
fi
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
