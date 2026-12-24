#!/bin/sh
# Resolve the same deployment variables for the Docker startup and Netlify build.
set -eu
export LC_ALL=C

release_base() {
    name=$1
    value=$2
    if [ -z "$value" ]; then
        return
    fi
    case "$value" in
        *[!a-zA-Z0-9:/._-]*) printf '%s contains invalid URL characters.\n' "$name" >&2; return 1 ;;
    esac
    if ! printf '%s' "$value" | grep -Eq '^https://[a-zA-Z0-9]([a-zA-Z0-9.-]*[a-zA-Z0-9])?(:[0-9]+)?(/[a-zA-Z0-9_-]+)*/?$'; then
        printf '%s must be an HTTPS release base URL without credentials, query or fragment.\n' "$name" >&2
        return 1
    fi
    printf '%s/' "${value%/}"
}

shared=${INFINITE_PC_ASSET_BASE_URL:-}
shared=$(release_base INFINITE_PC_ASSET_BASE_URL "$shared")
media=$(release_base INFINITE_PC_MEDIA_BASE_URL "${INFINITE_PC_MEDIA_BASE_URL:-$shared}")
runtime=$(release_base INFINITE_PC_RUNTIME_BASE_URL "${INFINITE_PC_RUNTIME_BASE_URL:-$shared}")

write_config() {
    printf '{"mediaBaseUrl":"%s","runtimeBaseUrl":"%s"}\n' "$media" "$runtime"
}

if [ "$#" -eq 0 ]; then
    write_config
    exit
fi

directory=$1
mkdir -p "$directory"
write_config >"$directory/site-config.json"
if [ -z "$runtime" ]; then
    cat >"$directory/runtime.conf" <<'NGINX'
location ^~ /runtime/ {
    try_files $uri =404;
}
NGINX
else
    {
        printf 'location ^~ /runtime/ {\n    proxy_pass %sruntime/;\n' "$runtime"
        cat <<'NGINX'
    limit_except GET { deny all; }
    proxy_ssl_server_name on;
    proxy_ssl_verify on;
    proxy_ssl_verify_depth 4;
    proxy_ssl_trusted_certificate /etc/ssl/certs/ca-certificates.crt;
    proxy_pass_request_headers off;
    proxy_set_header Host $proxy_host;
    proxy_set_header Range $http_range;
    proxy_set_header If-Range $http_if_range;
    proxy_redirect off;
    proxy_hide_header Cross-Origin-Opener-Policy;
    proxy_hide_header Cross-Origin-Embedder-Policy;
    proxy_hide_header Cross-Origin-Resource-Policy;
}
NGINX
    } >"$directory/runtime.conf"
fi
