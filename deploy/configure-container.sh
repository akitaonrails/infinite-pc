#!/bin/sh
set -eu
/usr/local/bin/configure-assets.sh /tmp/infinite-pc
awk '
    $1 == "nameserver" && $2 ~ /^[0-9a-fA-F:.]+$/ {
        host = $2
        if (host ~ /:/) host = "[" host "]"
        servers = servers " " host
    }
    END {
        if (!servers) servers = " 127.0.0.11"
        print "resolver" servers " valid=60s;"
    }
' /etc/resolv.conf >/tmp/infinite-pc/frogfind-resolver.conf
