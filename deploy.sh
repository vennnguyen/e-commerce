#!/usr/bin/env bash
# Puts the store online with HTTPS on a Linux server that has Docker:
#   ./deploy.sh                     free address made from the server's IP
#   ./deploy.sh shop.example.com    your own domain (its DNS points here)
# Run it again after `git pull`, after editing .env, or to change the domain.
set -euo pipefail
cd "$(dirname "$0")"

fail() { echo "✗ $*" >&2; exit 1; }
get() { sed -n "s/^$1=//p" .env | tail -n 1 | tr -d '\r'; }
put() {
  if grep -q "^$1=" .env; then
    sed -i "s|^$1=.*|$1=$2|" .env
  else
    printf '\n%s=%s\n' "$1" "$2" >> .env
  fi
}

docker compose version > /dev/null 2>&1 ||
  fail "Chưa có Docker. Cài bằng: curl -fsSL https://get.docker.com | sh"
docker info > /dev/null 2>&1 ||
  fail "Không kết nối được Docker. Thử lại với sudo."

if [ ! -f .env ]; then
  # A new password would not open a database created with an old one.
  if docker volume inspect "${COMPOSE_PROJECT_NAME:-ecommerce-prod}_pgdata" > /dev/null 2>&1; then
    fail "Máy này đã có cơ sở dữ liệu của cửa hàng nhưng thiếu file .env. Hãy khôi phục file .env cũ."
  fi
  (umask 077 && cp .env.example .env)
  for name in POSTGRES_PASSWORD BETTER_AUTH_SECRET INTERNAL_API_SECRET; do
    put "$name" "$(openssl rand -hex 32)"
  done
  echo "✓ Đã tạo .env với mật khẩu ngẫu nhiên. Hãy sao lưu file này ở nơi an toàn."
fi

missing=()
for name in SMTP_USER SMTP_PASS SMTP_FROM; do
  [ -n "$(get "$name")" ] || missing+=("$name")
done
[ ${#missing[@]} -eq 0 ] ||
  fail "Điền ${missing[*]} trong file .env (nano .env), rồi chạy lại. Cách lấy: xem README, mục biến môi trường."

ip=$(curl -4fsS --max-time 10 https://api.ipify.org || true)
domain=${1:-$(get DOMAIN)}
if [ -z "$domain" ]; then
  [ -n "$ip" ] || fail "Không tìm được IP công khai. Chạy: ./deploy.sh <tên miền>"
  # sslip.io answers every such name with the IP written in it.
  domain=${ip//./-}.sslip.io
fi
domain=${domain,,}
[[ $domain =~ ^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z0-9-]+$ ]] ||
  fail "Tên miền không hợp lệ: $domain (chỉ ghi tên, không có https://)"

put DOMAIN "$domain"
put APP_URL "https://$domain"
put COMPOSE_FILE docker-compose.yml:docker-compose.https.yml
url=https://$domain
echo "→ Địa chỉ cửa hàng: $url"

if [ -n "$ip" ] && command -v getent > /dev/null && ! getent ahostsv4 "$domain" | grep "^$ip " > /dev/null; then
  echo "! $domain chưa trỏ về máy chủ này ($ip). Tạo bản ghi DNS loại A; chứng chỉ sẽ tự được cấp khi DNS đúng."
fi

docker compose up -d --build

echo "→ Đang chờ chứng chỉ HTTPS..."
for _ in $(seq 1 60); do
  if curl -fsS --max-time 5 -o /dev/null "$url/robots.txt" 2> /dev/null; then
    echo "✓ Cửa hàng đã chạy: $url"
    echo "  Nếu dùng đăng nhập Google, thêm redirect URI: $url/api/auth/callback/google"
    echo "  Nếu dùng payOS, đặt webhook: $url/api/v1/payments/webhook/payos"
    exit 0
  fi
  sleep 5
done
fail "Chưa mở được $url. Kiểm tra cổng 80 và 443 đã mở, DNS đã đúng, rồi chạy: docker compose restart certbot && docker compose logs -f certbot"
