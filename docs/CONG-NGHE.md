# Công nghệ và kỹ thuật trong dự án

Tài liệu này liệt kê những gì dự án đang dùng, dùng để làm gì và cách làm. Cách chạy dự án: xem [README](../README.md).

## 1. Tổng quan kiến trúc

```mermaid
flowchart LR
  B[Trình duyệt] --> N[nginx]
  N -->|trang, /api/auth, /api/nest| F[Next.js]
  N -->|/api/v1| A[NestJS]
  F -->|REST, Bearer token| A
  F -->|better-auth ghi phiên| P[(PostgreSQL)]
  A --> P
  A --> R[(Redis)]
  A --> E[(Elasticsearch)]
  A --> S[Supabase Storage]
  A <-->|tạo link, webhook| Y[payOS]
  A --> M[Gmail SMTP]
```

- **Hai ứng dụng độc lập, chung một cơ sở dữ liệu.** Next.js lo giao diện và đăng nhập; NestJS lo toàn bộ nghiệp vụ.
- **Trình duyệt không gọi thẳng NestJS.** Nó gọi `/api/nest/*` của Next.js; máy chủ Next.js đọc phiên, gắn token rồi chuyển tiếp (mẫu *Backend for Frontend*). JavaScript ở trình duyệt không phải giữ token.
- **NestJS sở hữu cấu trúc bảng**, kể cả bảng của better-auth: mọi thay đổi đi qua migration của TypeORM.

## 2. Công nghệ

### Backend

| Công nghệ | Dùng để |
| --- | --- |
| NestJS 11, TypeScript 5 | Khung REST API chia module, dependency injection |
| PostgreSQL 16 | Cơ sở dữ liệu chính |
| TypeORM 1 | Entity, truy vấn, transaction, migration |
| Redis 7 (ioredis) | Bộ nhớ đệm danh mục/sản phẩm, đếm giới hạn tần suất |
| Elasticsearch 9 | Tìm kiếm sản phẩm và gợi ý khi gõ |
| class-validator, class-transformer | Kiểm tra dữ liệu đầu vào theo DTO |
| Zod | Kiểm tra biến môi trường khi khởi động |
| Swagger (OpenAPI) | Tài liệu API tại `/docs` |
| nestjs-pino | Log dạng JSON, có mã theo dõi cho từng request |
| @nestjs/schedule | Việc định kỳ: hủy đơn quá hạn, dọn tài khoản khách |
| @nestjs/throttler | Giới hạn tần suất gọi API |
| Nodemailer | Gửi email xác minh, đặt lại mật khẩu |
| Jest | Kiểm thử đơn vị |

### Frontend

| Công nghệ | Dùng để |
| --- | --- |
| Next.js 16 (App Router), React 19 | Render phía máy chủ, định tuyến, bộ nhớ đệm |
| React Compiler | Tự tối ưu render, không cần viết `useMemo` thủ công ở đa số chỗ |
| better-auth | Đăng ký, đăng nhập email/Google, phiên, tài khoản khách |
| TanStack Query 5 | Dữ liệu theo phiên ở trình duyệt: giỏ hàng, đơn hàng, yêu thích |
| Tailwind CSS 4, shadcn/ui (Radix UI) | Giao diện và thành phần dễ truy cập |
| react-hook-form + Zod | Biểu mẫu và kiểm tra dữ liệu |
| next-intl | Đa ngôn ngữ |
| Three.js (React Three Fiber) | Mô hình laptop 3D ở trang chủ |
| axios | Gọi API từ trình duyệt |

### Dịch vụ ngoài và hạ tầng

| Công nghệ | Dùng để |
| --- | --- |
| Supabase Storage | Lưu ảnh sản phẩm |
| Render, Vercel, Supabase Postgres | Đưa bản chạy thử lên mạng miễn phí ([hướng dẫn](HUONG-DAN-DEPLOY.md)) |
| payOS | Chuyển khoản bằng mã QR |
| Google OAuth | Đăng nhập Google |
| Docker, Docker Compose | Môi trường phát triển và bản chạy thật |
| nginx | Cổng vào duy nhất, HTTPS, nén |
| Let's Encrypt, certbot | Cấp và tự gia hạn chứng chỉ HTTPS |
| Cloudflare Tunnel | Địa chỉ công khai tạm thời để cho xem thử (`demo.mjs`) |
| Playwright | Mở Chrome thật, kiểm thử trọn luồng mua hàng và quản trị đơn |
| GitHub Actions | Tự động lint, build, test cho mỗi pull request |

## 3. Kỹ thuật theo từng phần

### Đăng nhập và phân quyền

- Phiên lưu trong cơ sở dữ liệu. better-auth tạo phiên; NestJS chỉ đối chiếu token với bảng `session`, nên thu hồi phiên có hiệu lực ngay.
- **Tài khoản khách:** người chưa đăng ký được cấp tài khoản ẩn danh ở lần đầu thêm hàng vào giỏ. Khi đăng ký hoặc đăng nhập, giỏ hàng khách được gộp sang tài khoản thật.
- Ba vai trò (quản trị, khách hàng, khách ẩn danh), kiểm tra bằng Guard và decorator `@RequireRoles`. Giao diện có ẩn trang quản trị, nhưng backend luôn kiểm tra lại quyền.
- API nội bộ giữa hai máy chủ dùng khóa bí mật chung, so sánh bằng `timingSafeEqual` để tránh dò khóa qua thời gian phản hồi.

### Sản phẩm và tồn kho

- Sản phẩm có tùy chọn (màu, dung lượng), giá trị, biến thể và thông số; mỗi biến thể có giá và tồn kho riêng.
- **Chống bán quá số lượng:** trừ kho bằng câu `UPDATE` có điều kiện `stock >= số lượng` trong transaction. Hai người cùng mua món cuối thì chỉ một người thành công.
- Cập nhật sản phẩm ghép bản ghi theo khóa tự nhiên (mã SKU, tên tùy chọn) để giữ nguyên id, nhờ đó giỏ hàng, đơn hàng và bản dịch không bị mất liên kết.
- Xóa mềm cho dữ liệu cần giữ lịch sử.

### Tìm kiếm

- Tìm không cần dấu ("dien thoai"), gõ dở ("sams"), gõ dính ("iphone15") hoặc sai chính tả nhẹ ("samsng") đều ra kết quả.
- Ba mức so khớp, từ chặt đến lỏng: tên, danh mục, màu sắc, thương hiệu; rồi thông số; cuối cùng mới đến sai chính tả. Hệ thống dùng mức đầu tiên có kết quả, nên kết quả lỏng không lẫn vào kết quả đúng.
- **Elasticsearch chỉ quyết định sản phẩm nào khớp và thứ tự.** Giá, tồn kho và nội dung hiển thị vẫn đọc từ PostgreSQL nên luôn đúng.
- **Đồng bộ theo phần khác biệt:** sau mỗi lần dữ liệu đổi, backend so mã băm của từng sản phẩm với chỉ mục và chỉ gửi phần đã đổi. Việc này cũng chạy định kỳ 10 phút, nên chỉ mục tự sửa được khi thiếu hoặc mất dữ liệu.
- Elasticsearch ngừng thì tìm kiếm tự chuyển sang PostgreSQL, và tự quay lại sau khi đồng bộ xong.
- Ô tìm kiếm gợi ý sản phẩm khi gõ, dùng được bằng bàn phím và trình đọc màn hình.

### Giỏ hàng, mã giảm giá, đơn hàng

- Giỏ hàng không lưu giá: mỗi lần đọc đều tính lại theo giá và tồn kho hiện tại.
- Luật mã giảm giá viết thành hàm thuần (không phụ thuộc cơ sở dữ liệu) nên kiểm thử dễ.
- Đơn hàng lưu **bản chụp** giá, tên sản phẩm và địa chỉ lúc đặt; sửa sản phẩm về sau không làm sai đơn cũ.
- Trạng thái đơn đi theo bảng chuyển cho phép. Đơn chưa trả tiền quá hạn tự hủy và trả lại kho.
- Dùng khóa dòng (`SELECT … FOR UPDATE`) theo một thứ tự cố định, đơn hàng trước rồi đến thanh toán, để tránh khóa chéo.

### Thanh toán

- Trạng thái thanh toán chỉ đổi theo webhook đã kiểm chữ ký HMAC-SHA256, hoặc theo kết quả hỏi trực tiếp payOS. Tham số trên URL trả về không được tin vì người dùng sửa được.
- Gọi payOS ngoài transaction để không giữ khóa trong lúc chờ mạng, rồi kiểm tra lại đơn trước khi ghi.
- Webhook gửi lặp lại không ghi nhận tiền hai lần. Tiền về sau khi đơn đã hủy vẫn được ghi lại để hoàn.

### Đa ngôn ngữ

Cửa hàng hiện chỉ có tiếng Việt, nút đổi ngôn ngữ tự ẩn. Phần khung bên dưới vẫn có sẵn nếu sau này cần thêm ngôn ngữ.

- Văn bản giao diện nằm trong `messages/vi.json`. Quản trị viên thay được từng câu ngay trên web; hệ thống kiểm tra biến và thẻ trong câu trước khi lưu.
- Nội dung danh mục và sản phẩm dịch ở các bảng riêng, mỗi ngôn ngữ một dòng. Phần chưa dịch tự hiện tiếng Việt.
- Thêm ngôn ngữ mới từ trang quản trị, không cần sửa mã.

### Tốc độ

- **Server Components là mặc định**; chỉ phần cần tương tác mới gửi JavaScript xuống trình duyệt.
- Hai lớp đệm cho dữ liệu công khai: Redis ở backend và Data Cache ở Next.js. Khi quản trị viên sửa dữ liệu, cả hai lớp được làm mới thay vì chờ hết hạn.
- Xóa đệm Redis bằng cách đổi **khóa phiên bản**: cả nhóm hết hiệu lực trong một lệnh, không phải tìm từng khóa.
- Redis hỏng thì hệ thống đọc thẳng PostgreSQL, không ngừng hoạt động.
- Ảnh qua `next/image`: đúng kích thước, định dạng nhẹ. Mô hình 3D tải riêng, dừng vẽ khi cuộn khỏi màn hình và không tự xoay nếu người dùng tắt hiệu ứng chuyển động.

### SEO

- Trang sản phẩm và danh mục có sẵn nội dung trong HTML từ máy chủ.
- Tiêu đề, mô tả, canonical, ảnh chia sẻ Open Graph cho từng trang.
- Dữ liệu có cấu trúc JSON-LD: sản phẩm, giá, đánh giá, đường dẫn phân cấp, ô tìm kiếm.
- `sitemap.xml` tự cập nhật và `robots.txt`.

### Bảo mật

- DTO chỉ nhận trường đã khai báo; trường lạ bị từ chối.
- Ảnh tải lên được nhận dạng bằng byte đầu file, không tin loại file do trình duyệt khai.
- Giới hạn tần suất theo địa chỉ của từng người dùng; nginx ghi đè header địa chỉ nên không giả mạo được.
- Chuyển hướng sau đăng nhập chỉ chấp nhận đường dẫn trong cùng trang web.
- Bản Docker chỉ mở cổng nginx, container chạy bằng người dùng thường, API nội bộ bị chặn từ ngoài.
- Khóa bí mật chỉ nằm trong file `.env` không đưa lên Git.

### Cơ sở dữ liệu

- Trên Supabase, một migration thu hồi quyền của các vai trò công khai, nên không đọc được bảng nào qua Data API.
- Id dùng UUIDv7: không đoán được như số tăng dần, nhưng vẫn sắp theo thời gian nên chỉ mục hiệu quả hơn UUIDv4.
- Tiền lưu kiểu `numeric(18,2)`, tránh sai số của số thực.
- Ràng buộc đặt ngay trong cơ sở dữ liệu, ví dụ mỗi sản phẩm tối đa một ảnh chính (unique index có điều kiện).
- Địa chỉ theo đơn vị hành chính 2 cấp (tỉnh/thành, phường/xã) áp dụng từ 07/2025, nạp sẵn bằng migration.

### Trang quản trị

- Tổng quan doanh thu, đơn hàng, sản phẩm bán chạy theo khoảng ngày, tính theo giờ Việt Nam bằng SQL tổng hợp. Biểu đồ tự vẽ bằng SVG, không thêm thư viện.
- Quản lý đơn hàng, thanh toán, sản phẩm, danh mục, mã giảm giá, đánh giá, ngôn ngữ.
- Bộ lọc nằm trên URL nên chia sẻ và quay lại được.

### Triển khai

- Dockerfile nhiều giai đoạn: image cuối không chứa mã nguồn hay công cụ build.
- Migration chạy thành một bước riêng trước khi backend khởi động; nếu lỗi, backend không chạy với cấu trúc bảng sai.
- Thứ tự khởi động dựa trên healthcheck.
- Chạy được cả khi tách ra nhiều nơi (Render, Vercel, Supabase): kết nối cơ sở dữ liệu có mã hóa, mỗi máy chủ Vercel chỉ giữ vài kết nối qua pooler, và Next.js tự gửi email khi backend bị chặn cổng mail.
- Khi hai ứng dụng nằm ở hai nơi, Next.js gửi kèm địa chỉ của người xem cùng khóa bí mật, nên giới hạn tần suất vẫn tính theo từng người và không giả mạo được.

## 4. Chưa làm

| Hạng mục | Ghi chú |
| --- | --- |
| Sentry, Axiom | Chưa theo dõi lỗi và log tập trung |
| Triển khai tự động (CD) | CI có sẵn; đưa lên máy chủ còn làm tay |
