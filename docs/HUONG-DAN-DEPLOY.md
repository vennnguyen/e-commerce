# Đưa web lên mạng miễn phí với Supabase, Render và Vercel

Làm lần lượt từ Bước 1 đến Bước 5. Xong, bạn có một địa chỉ dạng `https://ten-cua-ban.vercel.app` để gửi cho mọi người.

| Nơi | Chạy phần nào | Giới hạn của gói miễn phí |
| --- | --- | --- |
| [Supabase](https://supabase.com) | Cơ sở dữ liệu và ảnh sản phẩm | 500 MB dữ liệu; bị tạm dừng nếu cả tuần hầu như không ai dùng |
| [Render](https://render.com) | `backend/` (sản phẩm, đơn hàng) | Ngủ sau 15 phút không có người vào; lượt vào kế tiếp chờ khoảng 1 phút |
| [Vercel](https://vercel.com) | `frontend/` (trang web) | Chỉ cho mục đích cá nhân, không dùng để kinh doanh |

## Chuẩn bị

1. Dự án đã chạy được trên máy theo [Cách 1 trong README](../README.md#cách-1-chạy-để-phát-triển).
2. Mở Docker Desktop và bật cơ sở dữ liệu trên máy:

   ```bash
   cd backend
   docker compose -f docker-compose.dev.yml up -d
   ```

3. Mã mới nhất đã nằm ở nhánh `main` trên GitHub.
4. Tài khoản GitHub của bạn là chủ kho mã. Nếu không phải, mở kho mã trên GitHub, bấm **Fork**, rồi dùng bản của bạn ở các bước sau.

> **Giữ bí mật:** các file `.env.hosting`, `.env.render` và `.env.vercel` tạo ra bên dưới đều chứa mật khẩu. Git đã bỏ qua chúng. Chỉ điền giá trị vào đúng ba trang web này, đừng gửi cho ai và che đi khi chụp màn hình.

## Bước 1: Supabase

### Chọn project

- **Đã có project chứa ảnh sản phẩm:** dùng luôn project đó.
- **Chưa có:** bấm **New project**, chọn vùng **Southeast Asia (Singapore)** và lưu lại mật khẩu cơ sở dữ liệu. Nên đặt mật khẩu chỉ gồm chữ và số. Để tải được ảnh sản phẩm, tạo thêm một bucket công khai trong mục **Storage** rồi điền ba biến `SUPABASE_*` vào `backend/.env.dev` (cách lấy ghi trong `backend/.env.example`).

### Lấy địa chỉ kết nối

1. Mở cửa sổ dòng lệnh ở thư mục gốc của dự án và chạy:

   ```bash
   node hosting.mjs
   ```

   Lần đầu, lệnh chỉ tạo file `.env.hosting` để bạn điền.

2. Trên trang Supabase, mở project, bấm **Connect** ở đầu trang, chọn **Session pooler** rồi chép địa chỉ.
3. Mở `.env.hosting` bằng VS Code và điền hai dòng. Phần trong ngoặc vuông cứ để nguyên, mật khẩu điền ở dòng dưới:

   ```bash
   SUPABASE_DB_URL=postgresql://postgres.abcdefgh:[YOUR-PASSWORD]@aws-0-ap-southeast-1.pooler.supabase.com:5432/postgres
   SUPABASE_DB_PASSWORD=mật khẩu cơ sở dữ liệu
   ```

   - Quên mật khẩu: bấm **Reset database password** ngay trong cửa sổ **Connect**. Ảnh đang lưu không bị ảnh hưởng.
   - Mật khẩu có dấu `#` hoặc dấu cách: đặt trong cặp nháy đơn, ví dụ `'ab#12'`.
   - Địa chỉ không có chữ `ap-southeast-1` nghĩa là project không nằm ở Singapore. Web vẫn chạy nhưng chậm hơn. Muốn nhanh, tạo thêm một project ở Singapore chỉ để chứa dữ liệu; ảnh vẫn để ở project cũ.

### Chép dữ liệu lên

Chạy lại `node hosting.mjs`. Kết quả đúng trông như sau (số sản phẩm tùy máy bạn):

```text
→ Kết nối tới Supabase...
→ Tạo bảng...
→ Chép dữ liệu...
✓ Đã chép 147 sản phẩm cùng tài khoản và đơn hàng.
✓ Đã ghi .env.render và .env.vercel: giá trị để điền vào hai trang đó (file bí mật, đừng gửi cho ai).
```

Dữ liệu trên máy không bị thay đổi. Tài khoản trên web giống hệt trên máy, kể cả tài khoản quản trị và mật khẩu.

## Bước 2: Render

1. Vào [dashboard.render.com](https://dashboard.render.com) và đăng nhập bằng GitHub.
2. Bấm **New > Blueprint**, rồi bấm **Connect** ở kho mã này. Đặt tên tùy ý, chọn nhánh `main`.
3. Render đọc file `render.yaml` và hỏi 9 giá trị. Mở `.env.render`, chép phần sau dấu `=` của từng dòng vào ô cùng tên. Riêng `CLIENT_URL` cứ để tạm như trong file, Bước 4 sẽ sửa.
4. Bấm **Deploy Blueprint** và chờ dịch vụ `mtiktech-api` báo **Live**. Lần đầu mất vài phút.
5. Chép địa chỉ của dịch vụ, dạng `https://mtiktech-api.onrender.com`. Render có thể thêm vài ký tự vào tên.
6. Kiểm tra: mở địa chỉ đó kèm `/api/v1/i18n/locales`. Thấy chữ `"vi"` là backend đã chạy. Mở riêng địa chỉ gốc thì báo lỗi 404, như vậy là bình thường.

## Bước 3: Vercel

1. Mở `.env.vercel`, điền địa chỉ Render vào dòng đầu, không có dấu `/` ở cuối, rồi lưu file:

   ```bash
   NEXT_PUBLIC_API_URL=https://mtiktech-api.onrender.com
   ```

2. Vào [vercel.com/new](https://vercel.com/new), đăng nhập bằng GitHub và chọn kho mã này.
3. Ở **Root Directory**, bấm **Edit** và chọn `frontend`. Bỏ qua bước này thì web không dựng được.
4. Ở **Environment Variables**, bấm **Import .env** và chọn file `.env.vercel`, hoặc dán toàn bộ nội dung file vào ô **Key**. Vercel tự tách thành từng biến.
5. Bấm **Deploy** và chờ dựng xong.
6. Địa chỉ của web nằm ở mục **Domains** trên trang của project, dạng `https://ten-cua-ban.vercel.app`. Chỉ gửi địa chỉ này cho mọi người. Các địa chỉ dài có ký tự lạ là của từng lần dựng: người khác mở ra bị đòi đăng nhập Vercel, và đăng nhập cửa hàng ở đó không chạy.

## Bước 4: nối hai bên lại

1. **Render:** mở dịch vụ `mtiktech-api`, vào **Environment**, bấm **Edit**, đổi `CLIENT_URL` thành địa chỉ Vercel rồi chọn **Save and deploy**.
2. **Đăng nhập Google** (nếu dùng): vào [trang quản lý của Google](https://console.cloud.google.com/apis/credentials), mở OAuth client đang dùng và thêm vào **Authorized redirect URIs**:

   ```text
   https://<địa chỉ Vercel>/api/auth/callback/google
   ```

3. **Chuyển khoản payOS** (nếu dùng): thêm `PAYOS_CLIENT_ID`, `PAYOS_API_KEY` và `PAYOS_CHECKSUM_KEY` vào **Environment** của Render. Sau đó mở lại địa chỉ kiểm tra ở Bước 2 để chắc chắn backend đang thức, rồi khai báo webhook ở payOS:

   ```text
   https://<địa chỉ Render>/api/v1/payments/webhook/payos
   ```

## Bước 5: kiểm tra

Mở địa chỉ Vercel. Lần đầu có thể chờ khoảng 1 phút vì backend đang thức dậy.

- [ ] Trang chủ có sản phẩm và ảnh hiện đủ.
- [ ] Đăng nhập được bằng tài khoản quản trị trên máy và mở được `/admin`.
- [ ] Đăng ký bằng một email khác và nhận được email xác minh.
- [ ] Đặt thử một đơn COD rồi hủy.
- [ ] Tải thử một ảnh sản phẩm trong trang quản trị.

## Giữ cho web không ngủ (tùy chọn)

Tạo tài khoản ở [cron-job.org](https://cron-job.org) và thêm một lịch mở địa chỉ `https://<địa chỉ Render>/api/v1/i18n/locales` mỗi 10 phút. Nhờ vậy backend luôn thức và Supabase không bị tạm dừng.

Render cho 750 giờ miễn phí mỗi tháng, đủ để một dịch vụ chạy suốt. Nếu tài khoản có thêm dịch vụ miễn phí khác, chúng dùng chung số giờ này.

## Về sau

| Muốn | Làm thế nào |
| --- | --- |
| Cập nhật web | Đẩy mã lên `main`: Render và Vercel tự dựng lại, cấu trúc bảng tự cập nhật. Dùng bản Fork thì bấm **Sync fork** trên GitHub |
| Đổi một biến trên Render | **Environment > Edit**, sửa, rồi **Save and deploy** |
| Đổi một biến trên Vercel | Sửa trong **Environment Variables**, rồi vào **Deployments**, bấm dấu ba chấm ở bản mới nhất và chọn **Redeploy** |
| Cấp quyền quản trị | Supabase, mục **SQL Editor**: `UPDATE "user" SET role='admin', email_verified=true WHERE email='ban@example.com'` |
| Dùng tên miền riêng | Thêm tên miền ở Vercel rồi **Redeploy**, sau đó làm lại Bước 4 với địa chỉ mới |
| Chép lại dữ liệu từ máy | `node hosting.mjs --replace`. **Đơn hàng và tài khoản tạo trên web sẽ bị xóa** |

## Lỗi thường gặp

Xem log ở mục **Logs** của dịch vụ trên Render, và ở **Deployments** hoặc **Logs** của project trên Vercel.

| Thấy gì | Nguyên nhân và cách sửa |
| --- | --- |
| `node hosting.mjs` báo không kết nối được | Sai địa chỉ hoặc mật khẩu: chép lại địa chỉ **Session pooler**, hoặc đặt lại mật khẩu. Project đang tạm dừng thì mở nó trên Supabase và bấm **Resume project** |
| `node hosting.mjs` báo cơ sở dữ liệu trên máy chưa chạy | Mở Docker Desktop và chạy lại lệnh ở phần Chuẩn bị |
| `node hosting.mjs` báo không tạo được bảng, kèm `Cannot find module` | Chưa chạy `pnpm install` trong `backend/` |
| Render: `Environment validation failed` | Thiếu hoặc sai một biến; tên biến có trong thông báo |
| Render: `password authentication failed`, hoặc không tìm thấy `tenant/user` | Chép thiếu `DB_HOST`, `DB_USERNAME` hoặc `DB_PASSWORD`. Tên đăng nhập phải có dạng `postgres.<mã project>` |
| Render: `email.smtp.connectionFailed` | Bình thường. Render chặn cổng gửi mail, email do Vercel gửi |
| Vercel dựng lỗi ngay từ đầu, không tìm thấy Next.js | Chưa chọn `frontend`: vào **Settings > Build and Deployment > Root Directory**, sửa rồi **Redeploy** |
| Web mở được nhưng không có sản phẩm | Backend đang thức dậy: chờ 1 phút rồi tải lại. Vẫn không có thì kiểm tra `NEXT_PUBLIC_API_URL` trên Vercel, sửa xong phải **Redeploy** |
| Bấm đăng nhập thì báo lỗi | Đang mở địa chỉ dài của từng lần dựng: dùng địa chỉ ở mục **Domains**. Đúng địa chỉ mà vẫn lỗi thì kiểm tra các biến `DB_*` trên Vercel |
| Google báo `redirect_uri_mismatch` | Chưa thêm địa chỉ ở Bước 4, hoặc gõ sai |
| Không nhận được email xác minh | Xem thư rác, rồi kiểm tra các biến `SMTP_*` trên Vercel; `SMTP_PASS` phải là [App Password của Gmail](https://myaccount.google.com/apppasswords) |
| Gõ không dấu thì không tìm ra sản phẩm | Bản miễn phí không có Elasticsearch, nên phải gõ đúng dấu và đúng chính tả |
