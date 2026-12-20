# Mtiktech – website bán đồ công nghệ

Cửa hàng trực tuyến bán điện thoại, laptop và phụ kiện: xem và tìm sản phẩm, giỏ hàng, đặt hàng, thanh toán COD hoặc chuyển khoản qua payOS, đánh giá, yêu thích và trang quản trị.

| Thư mục | Nội dung | Cổng khi phát triển |
| --- | --- | --- |
| `frontend/` | Next.js 16 (cửa hàng, trang quản trị, đăng nhập) | 3000 |
| `backend/` | NestJS 11 (REST API, Swagger) | 8080 |
| `nginx/`, `docker-compose*.yml` | Chạy cả hệ thống bằng Docker | 80 / 443 |

Công nghệ và kỹ thuật đã dùng: xem [docs/CONG-NGHE.md](docs/CONG-NGHE.md).

Có ba cách chạy:

- [Cách 1: chạy để phát triển](#cách-1-chạy-để-phát-triển) – sửa mã thấy kết quả ngay.
- [Cách 2: chạy cả hệ thống bằng Docker](#cách-2-chạy-cả-hệ-thống-bằng-docker) – dùng để xem thử bản hoàn chỉnh hoặc triển khai lên máy chủ.
- [Cách 3: đưa lên mạng miễn phí](#cách-3-đưa-lên-mạng-miễn-phí) – Render, Vercel và Supabase, không cần thuê máy chủ.

## Cách 1: chạy để phát triển

### Cần cài trước

- Node.js 22
- pnpm 11: `npm install -g pnpm@11.20.0`
- Docker Desktop (để chạy PostgreSQL, Redis và Elasticsearch)

### Bước 1: bật PostgreSQL, Redis và Elasticsearch

```bash
cd backend
docker compose -f docker-compose.dev.yml up -d
```

PostgreSQL mở ở cổng **5433** và Redis ở cổng **36379**, để không trùng với bản đã cài sẵn trên máy. Elasticsearch ở cổng 9200 và cần khoảng 1 GB bộ nhớ; máy yếu có thể bỏ qua bằng cách thêm `postgres redis` vào cuối lệnh trên.

### Bước 2: tạo file cấu hình

```bash
# từ thư mục gốc của dự án
cp backend/.env.example backend/.env.dev
cp frontend/.env.example frontend/.env.dev
```

Phần lớn giá trị đã điền sẵn cho máy cá nhân. Bạn chỉ cần điền:

| Biến | Ở file | Giá trị |
| --- | --- | --- |
| `BETTER_AUTH_SECRET` | cả hai | Chuỗi ngẫu nhiên, **giống nhau** ở hai file |
| `INTERNAL_API_SECRET` | cả hai | Chuỗi ngẫu nhiên khác, **giống nhau** ở hai file |
| `SMTP_USER`, `SMTP_FROM` | backend | Địa chỉ Gmail dùng để gửi email |
| `SMTP_PASS` | backend | [App Password của Gmail](https://myaccount.google.com/apppasswords), không phải mật khẩu đăng nhập |

Tạo chuỗi ngẫu nhiên: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`

Các phần sau có thể bỏ trống, hệ thống vẫn chạy:

| Phần | Biến | Khi bỏ trống |
| --- | --- | --- |
| Đăng nhập Google | `GOOGLE_*` (frontend) | Không đăng nhập bằng Google được |
| Ảnh sản phẩm | `SUPABASE_*` (backend) | Tải ảnh lên báo lỗi 503 |
| Chuyển khoản | `PAYOS_*` (backend) | Chỉ thanh toán được COD |
| Redis | `REDIS_*` (backend) | Đọc thẳng từ PostgreSQL |
| Elasticsearch | `ELASTICSEARCH_*` (backend) | Tìm kiếm bằng PostgreSQL: phải gõ đúng dấu và đúng chính tả |

### Bước 3: chạy backend

```bash
cd backend
pnpm install
pnpm migration:run    # tạo bảng và dữ liệu tỉnh/thành, ngôn ngữ
pnpm start:dev
```

Kiểm tra: mở <http://localhost:8080/docs>, trang Swagger hiện ra.

### Bước 4: chạy frontend

Mở cửa sổ dòng lệnh khác:

```bash
cd frontend
pnpm install
pnpm dev
```

Mở <http://localhost:3000>. Cửa hàng lúc này chưa có sản phẩm.

### Bước 5: tạo tài khoản quản trị

1. Đăng ký tài khoản ở <http://localhost:3000/auth/signup> và bấm liên kết xác minh trong email.
2. Cấp quyền quản trị (thay địa chỉ email):

   ```bash
   docker exec ecommerce-postgres psql -U postgres -d ecommerce -c "UPDATE \"user\" SET role='admin', email_verified=true WHERE email='ban@example.com'"
   ```

3. Đăng nhập lại rồi mở <http://localhost:3000/admin> để thêm danh mục và sản phẩm.

Lệnh trên cũng xác minh email luôn, nên dùng được cả khi chưa cấu hình gửi email.

### Dữ liệu mẫu

Nếu có file dữ liệu mẫu trong `backend/seed-data/` (không đưa lên Git):

```bash
cd backend
pnpm seed:demo seed-data/demo-catalog.json seed-data/images   # nạp, chạy lại không bị trùng
pnpm seed:demo --purge                                        # xóa toàn bộ sản phẩm mẫu
```

### Cho người khác xem thử qua Internet

Không cần máy chủ, tên miền hay tài khoản. Mở Docker Desktop rồi chạy ở thư mục gốc:

```bash
node demo.mjs          # in ra địa chỉ dạng https://....trycloudflare.com
node demo.mjs stop     # tắt
```

Cửa hàng chạy trên máy này, dùng chung cơ sở dữ liệu và cấu hình `backend/.env.dev` với bản phát triển: đơn hàng và tài khoản người xem tạo ra sẽ nằm trong đó. Mỗi lần bật có địa chỉ mới và mất vài phút để dựng; chạy lại lệnh khi web đang bật thì chỉ cập nhật mã mới, địa chỉ giữ nguyên. Máy tắt hoặc ngủ thì web cũng tắt. Đăng nhập Google và webhook payOS không dùng được vì chúng cần địa chỉ cố định. Chỉ dùng để xem thử, không để bán hàng.

## Cách 2: chạy cả hệ thống bằng Docker

Chỉ cần Docker, không cần Node.js hay pnpm. Docker dựng PostgreSQL, Redis, Elasticsearch, backend, frontend và nginx; chỉ nginx mở cổng ra ngoài. Cơ sở dữ liệu ở đây tách riêng với Cách 1.

### Bước 1: tạo file cấu hình

```bash
cp .env.example .env
```

Điền `APP_URL`, `POSTGRES_PASSWORD`, `BETTER_AUTH_SECRET`, `INTERNAL_API_SECRET` và ba biến `SMTP_*`. Thiếu biến bắt buộc nào, Docker sẽ báo tên biến đó.

Elasticsearch cần khoảng 1,3 GB bộ nhớ. Máy chủ nhỏ thì để trống `COMPOSE_PROFILES` và `ELASTICSEARCH_NODE`; tìm kiếm khi đó dùng PostgreSQL.

Cổng 80 đang bận thì đặt ví dụ `HTTP_PORT=8088` **và** `APP_URL=http://localhost:8088`.

### Bước 2: dựng và chạy

```bash
docker compose up -d --build
docker compose ps
```

Lần đầu mất vài phút. Khi `frontend` báo `healthy`, mở địa chỉ `APP_URL`. Các migration tự chạy trước khi backend khởi động, nên `migrate` ở trạng thái `Exited (0)` là đúng.

Tạo tài khoản quản trị như ở Cách 1, với lệnh:

```bash
docker compose exec postgres psql -U postgres -d ecommerce -c "UPDATE \"user\" SET role='admin', email_verified=true WHERE email='ban@example.com'"
```

### Đưa lên máy chủ với HTTPS

Cần một máy chủ Linux có IP công khai, khoảng 4 GB RAM, mở cổng 80 và 443, đã cài Docker (`curl -fsSL https://get.docker.com | sh`).

```bash
git clone <địa chỉ kho mã> store && cd store
./deploy.sh        # lần đầu: tạo .env với mật khẩu ngẫu nhiên rồi dừng
nano .env          # điền ba biến SMTP_*, và các dịch vụ muốn dùng
./deploy.sh        # dựng, chạy và xin chứng chỉ HTTPS
```

Chưa có tên miền thì cửa hàng dùng địa chỉ miễn phí tạo từ IP máy chủ, ví dụ `https://203-0-113-7.sslip.io`. Khi có tên miền, tạo bản ghi DNS loại A trỏ về IP máy chủ rồi chạy:

```bash
./deploy.sh shop.example.com
```

Dữ liệu được giữ nguyên khi đổi tên miền. Sau đó khai báo địa chỉ mới (script in sẵn) ở Google và payOS nếu có dùng.

Chứng chỉ Let's Encrypt được cấp và gia hạn tự động. Khi chưa xin được, trang vẫn chạy với chứng chỉ tạm nên trình duyệt sẽ cảnh báo; hệ thống thử lại mỗi 15 phút. Xem lý do bằng `docker compose logs certbot`, thử lại ngay bằng `docker compose restart certbot`.

Địa chỉ `sslip.io` hợp để chạy thử: nó dùng chung hạn mức chứng chỉ với mọi người dùng sslip.io khác, nên có lúc có thể phải chờ. Một lựa chọn miễn phí khác là tạo tên ở [duckdns.org](https://www.duckdns.org) rồi truyền vào `deploy.sh`.

### Lệnh thường dùng

```bash
docker compose logs -f backend                   # xem log
docker compose up -d --build                     # cập nhật sau khi lấy mã mới, hoặc sau khi đổi APP_URL
git pull && ./deploy.sh                          # cập nhật trên máy chủ chạy HTTPS
docker compose exec -T postgres pg_dump -U postgres ecommerce > backup.sql   # sao lưu
docker compose down                              # dừng, giữ dữ liệu
```

`docker compose down -v` **xóa luôn cơ sở dữ liệu**.

## Cách 3: đưa lên mạng miễn phí

| Nơi | Chạy phần nào | Giới hạn của gói miễn phí |
| --- | --- | --- |
| Supabase | Cơ sở dữ liệu và ảnh sản phẩm | 500 MB dữ liệu; tạm dừng sau 1 tuần không dùng, phải vào trang quản lý bật lại |
| Render | `backend/` | Ngủ sau 15 phút không có người vào; lượt vào kế tiếp chờ khoảng 1 phút |
| Vercel | `frontend/` | Chỉ cho mục đích cá nhân, không dùng để kinh doanh |

Cần có trước:

- Dự án đã chạy được trên máy theo Cách 1, và Docker Desktop đang mở.
- Mã nguồn mới nhất ở nhánh `main` trên GitHub. Bạn phải là chủ kho mã; nếu không, bấm **Fork** để có bản của mình.

### Bước 1: Supabase

1. Vào [supabase.com](https://supabase.com), tạo project ở vùng Singapore. Đã có project chứa ảnh sản phẩm thì dùng luôn project đó. Quên mật khẩu cơ sở dữ liệu thì đặt lại trong phần cài đặt Database của project.
2. Ở thư mục gốc của dự án, chạy `node hosting.mjs`. Lệnh tạo ra file `.env.hosting`.
3. Trong Supabase bấm **Connect**, chọn **Session pooler**, chép địa chỉ vào dòng `SUPABASE_DB_URL` của file đó và điền mật khẩu vào dòng `SUPABASE_DB_PASSWORD`.
4. Chạy lại `node hosting.mjs`.

Lệnh này tạo bảng, chép sản phẩm, tài khoản và đơn hàng từ máy lên Supabase, rồi ghi các giá trị cần cho hai bước sau vào `.env.render` và `.env.vercel`. Cả ba file đều chứa mật khẩu: Git đã bỏ qua chúng, đừng gửi cho ai.

### Bước 2: Render

1. Vào [render.com](https://render.com), đăng nhập bằng GitHub, chọn **New > Blueprint** rồi chọn kho mã này.
2. Render đọc file `render.yaml` và hỏi từng giá trị: chép từ `.env.render` sang. `CLIENT_URL` cứ để tạm như trong file.
3. Chờ dịch vụ báo **Live**, rồi mở `https://<địa chỉ Render>/api/v1/i18n/locales`. Thấy dòng chữ có `"vi"` là backend đã chạy.

### Bước 3: Vercel

1. Vào [vercel.com](https://vercel.com), đăng nhập bằng GitHub, chọn **Add New > Project** rồi chọn kho mã này.
2. Ở **Root Directory**, chọn `frontend`.
3. Ở **Environment Variables**, dán toàn bộ nội dung `.env.vercel`, rồi điền `NEXT_PUBLIC_API_URL` là địa chỉ Render, ví dụ `https://mtiktech-api.onrender.com`.
4. Bấm **Deploy**. Xong sẽ có địa chỉ dạng `https://….vercel.app`.

### Bước 4: nối hai bên

- Render, mục **Environment**: đổi `CLIENT_URL` thành địa chỉ Vercel.
- Đăng nhập Google: thêm `https://<địa chỉ Vercel>/api/auth/callback/google` vào *Authorized redirect URIs*.
- Chuyển khoản payOS: thêm ba biến `PAYOS_*` vào mục **Environment** của Render, và khai báo webhook `https://<địa chỉ Render>/api/v1/payments/webhook/payos` ở payOS.

### Nên biết

- Mỗi lần đẩy mã lên `main`, hai nơi tự cập nhật. Migration tự chạy khi backend khởi động.
- Đổi biến trên Vercel xong phải **Redeploy** mới có tác dụng.
- Muốn backend không ngủ, dùng một dịch vụ gọi định kỳ như [cron-job.org](https://cron-job.org) mở địa chỉ `/api/v1/i18n/locales` của Render mỗi 10 phút. Việc này cũng giữ cho Supabase không bị tạm dừng.
- Không có Redis và Elasticsearch, nên tìm kiếm phải gõ đúng dấu và đúng chính tả.
- Email xác minh do Vercel gửi, vì gói miễn phí của Render chặn cổng gửi mail.
- `node hosting.mjs --replace` **xóa dữ liệu trên Supabase** rồi chép lại từ máy này.

## Kiểm tra mã

| | Backend | Frontend |
| --- | --- | --- |
| Lint | `pnpm lint` | `pnpm lint` |
| Test | `pnpm test` | `pnpm test:e2e` |
| Build (kèm kiểm tra kiểu) | `pnpm build` | `pnpm build` |

`pnpm test:e2e` mở Chrome thật và đi hết luồng mua hàng: tìm sản phẩm, giỏ hàng, đăng nhập, mã giảm giá, đặt hàng, quản trị giao đơn. Cần có Chrome và container Postgres đang chạy. Lệnh tự build hai ứng dụng và chạy chúng ở cổng 8090 và 3090, trên cơ sở dữ liệu riêng `ecommerce_e2e` được **xóa và tạo lại mỗi lần chạy**; dữ liệu dev không bị đụng tới và không có email nào được gửi. Khi chỉ sửa test, đặt `E2E_SKIP_BUILD=1` để bỏ qua bước build.

GitHub Actions chạy các bước này cho mỗi pull request và mỗi lần đẩy lên `main`.

## Đổi cấu trúc cơ sở dữ liệu

Sửa entity rồi tạo migration; không sửa migration đã có:

```bash
cd backend
pnpm migration:generate src/migrations/TenThayDoi
pnpm migration:run
```

## Lỗi thường gặp

| Hiện tượng | Cách xử lý |
| --- | --- |
| Backend dừng với `Environment validation failed` | Thiếu biến trong `backend/.env.dev`; tên biến có trong thông báo |
| `relation "…" does not exist` | Chưa chạy `pnpm migration:run` |
| Không nhận được email xác minh | Kiểm tra `SMTP_PASS` là App Password, và `INTERNAL_API_SECRET` giống nhau ở hai file |
| Đã đăng nhập mà API báo 401 | `DB_*` ở hai file phải trỏ cùng một cơ sở dữ liệu |
| Trang chủ trống hoặc lỗi tải sản phẩm | Backend chưa chạy, hoặc `NEXT_PUBLIC_API_URL` sai |
| Bản trên Render và Vercel mở lần đầu rất chậm | Backend đang thức dậy, chờ khoảng 1 phút |
| Sửa dữ liệu bằng SQL mà trang chưa đổi | Dữ liệu còn trong bộ nhớ đệm tới 5 phút, và trong chỉ mục tìm kiếm tới 10 phút |
| Tìm không dấu hoặc gõ sai chính tả mà không ra | Elasticsearch chưa chạy. Log backend phải có `elasticsearch.synced` |

## Nguồn sử dụng lại

- Mô hình MacBook 3D ở trang chủ: [Sketchfab](https://sketchfab.com/3d-models/macbook-3d-model-2b6b3acd0bef43f4bad4e8aa68ba77ef), giấy phép CC BY (tác giả ghi ngay dưới mô hình).
- Dữ liệu tỉnh/thành, phường/xã: [thanglequoc/vietnamese-provinces-database](https://github.com/thanglequoc/vietnamese-provinces-database), giấy phép MIT.
