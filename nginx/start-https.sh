#!/bin/sh
# Starts nginx and reloads it when certbot.sh delivers a new certificate.
(
  seen=$(cat /etc/nginx/certs/version)
  while sleep 5; do
    version=$(cat /etc/nginx/certs/version)
    if [ "$version" != "$seen" ] && nginx -s reload; then
      seen=$version
    fi
  done
) &
exec /docker-entrypoint.sh nginx -g 'daemon off;'
