#!/bin/sh
# Runs in the certbot container: gets a certificate for $DOMAIN, renews it, and
# hands it to nginx through /certs. nginx cannot start without one, so /certs
# holds a self-signed certificate until the real one arrives.
umask 077
live=/etc/letsencrypt/live/$DOMAIN
challenge=/var/www/acme/.well-known/acme-challenge

# `version` is written last: nginx reloads when it changes.
publish() {
  cp "$1" /certs/fullchain.pem && cp "$2" /certs/privkey.pem &&
    echo "$DOMAIN $(sha256sum < /certs/fullchain.pem)" > /certs/version
}

if [ -f "$live/fullchain.pem" ]; then
  publish "$live/fullchain.pem" "$live/privkey.pem"
elif [ "$(cut -d " " -f 1 /certs/version 2> /dev/null)" != "$DOMAIN" ]; then
  openssl req -x509 -newkey rsa:2048 -nodes -days 365 -subj "/CN=$DOMAIN" \
    -keyout /tmp/key.pem -out /tmp/cert.pem 2> /dev/null
  publish /tmp/cert.pem /tmp/key.pem
fi

# nginx reads these as an unprivileged user.
umask 022
mkdir -p "$challenge"
chmod 755 /var/www/acme /var/www/acme/.well-known "$challenge"
echo ok > "$challenge/ready"

until wget -qO /dev/null http://nginx/.well-known/acme-challenge/ready; do
  sleep 3
done

while :; do
  if certbot certonly --non-interactive --agree-tos --register-unsafely-without-email \
    --server "$ACME_SERVER" --webroot --webroot-path /var/www/acme \
    --cert-name "$DOMAIN" --domain "$DOMAIN" --keep-until-expiring; then
    # Once real, the key stays readable by root only.
    (umask 077 && publish "$live/fullchain.pem" "$live/privkey.pem")
    sleep 12h
  else
    # Let's Encrypt allows five failures an hour.
    echo "No certificate for $DOMAIN yet: its DNS must point to this server and port 80 must be open. Trying again in 15 minutes."
    sleep 15m
  fi
done
