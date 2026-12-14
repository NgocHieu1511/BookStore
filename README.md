# 📚 BookStore

Website thương mại điện tử bán sách full-stack: giao diện khách hàng, trang quản trị (admin), thanh toán trực tuyến, chat thời gian thực và chatbot AI tư vấn sách chạy cục bộ.

## ✨ Tính năng

### Khách hàng
- Đăng ký (xác thực OTP qua email), đăng nhập thường và bằng **Google**, quên mật khẩu
- Xem sách theo danh mục, chi tiết sách, sách liên quan, sách bán chạy theo tuần
- **Tìm kiếm nhanh** với Meilisearch (chịu lỗi chính tả, ưu tiên sách bán chạy, có từ đồng nghĩa như "sgk")
- Giỏ hàng, mã giảm giá (coupon), **Flash Sale** có đồng hồ đếm ngược
- Thanh toán qua **VNPay** và **MoMo**
- Quản lý tài khoản: thông tin cá nhân, sổ địa chỉ, sách yêu thích, lịch sử đơn hàng, hủy đơn
- Đánh giá sản phẩm kèm hình ảnh, đọc blog
- **Chat trực tiếp** với admin (Socket.IO)
- **Chatbot AI** tư vấn sách dựa trên dữ liệu cửa hàng, chạy bằng model cục bộ qua **Ollama**

### Quản trị (Admin)
- Dashboard thống kê (Chart.js)
- Quản lý sách (kèm nhập/xuất file `.xlsx`, `.csv`, `.json`, `.xml`), danh mục, mã giảm giá, giảm giá sản phẩm, Flash Sale
- Quản lý kho: tồn kho, lịch sử nhập/xuất
- Quản lý đơn hàng và cập nhật trạng thái
- Quản lý người dùng (khóa / mở khóa tài khoản)
- Quản lý blog (soạn thảo bằng TinyMCE), phản hồi đánh giá và tin nhắn khách hàng

## 🛠️ Công nghệ

| Phần | Công nghệ |
| --- | --- |
| **Client** | React 19, Vite, React Router 7, Tailwind CSS 4, Ant Design, MUI, Chart.js, Axios, Socket.IO Client, `@react-oauth/google`, TinyMCE |
| **Server** | Node.js, Express 5, MongoDB (Mongoose), JWT + Cookie, Socket.IO, Multer, Nodemailer (Gmail OAuth2), express-rate-limit, node-cron, ExcelJS |
| **Dịch vụ ngoài** | Cloudinary (ảnh), Meilisearch (tìm kiếm), VNPay, MoMo, Ollama (chatbot AI), Google OAuth |

## 📁 Cấu trúc thư mục

```
BookStore/
├── client/                    # Ứng dụng React (Vite)
│   └── src/
│       ├── components/        # Header, Footer, Banner, ChatWidget, AIChatbot, ...
│       ├── pages/             # Trang người dùng + admin/
│       ├── config/            # Axios client và các file gọi API
│       ├── hooks/             # useDebounce, useCountdown, useAutoSave, ...
│       ├── routes/            # Khai báo route
│       └── store/             # Context / Provider
└── server/                    # REST API (Express)
    ├── Modelfile              # Cấu hình model Ollama cho chatbot
    └── src/
        ├── server.js          # Điểm khởi chạy (cổng 3000)
        ├── routes/            # Định tuyến API
        ├── controllers/       # Xử lý nghiệp vụ
        ├── models/            # Schema Mongoose
        ├── middleware/        # authUser, authAdmin
        ├── services/          # chatbot, tìm kiếm, nhập/xuất sản phẩm, cron giỏ hàng
        ├── config/            # MongoDB, Cloudinary, Meilisearch, Socket.IO, cổng thanh toán
        ├── scripts/           # syncMeili.js (đồng bộ dữ liệu tìm kiếm)
        └── utils/             # Gửi mail, tiện ích
```

## ✅ Yêu cầu

- [Node.js](https://nodejs.org/) >= 18
- MongoDB (local hoặc MongoDB Atlas)
- [Meilisearch](https://www.meilisearch.com/) chạy tại `http://127.0.0.1:7700` (mặc định)
- [Ollama](https://ollama.com/) chạy tại `http://127.0.0.1:11434` (chỉ cần cho chatbot AI)
- Tài khoản/khóa API: Cloudinary, Google Cloud (OAuth + Gmail API), VNPay sandbox, MoMo sandbox

## 🚀 Cài đặt và chạy

### 1. Clone dự án

```bash
git clone https://github.com/NgocHieu1511/BookStore
cd BookStore
```

### 2. Cấu hình Server

```bash
cd server
npm install
```

Tạo file `server/.env`:

```env
# Database và bảo mật
MONGO_URI=mongodb://127.0.0.1:27017/book-store
JWT_SECRET=<chuoi-bi-mat-dai-va-ngau-nhien>
CLIENT_URL=http://localhost:5173
NODE_ENV=development            # đặt "production" để bật cookie secure (HTTPS)
REQUIRE_EMAIL_VERIFY=true       # false = bỏ qua bước xác thực OTP khi đăng ký

# Gửi email (Gmail OAuth2)
EMAIL_USER=<email-gui-thu>
CLIENT_ID=<google-client-id>
CLIENT_SECRET=<google-client-secret>
REDIRECT_URI=<redirect-uri>
REFRESH_TOKEN=<refresh-token>

# Đăng nhập Google
GOOGLE_CLIENT_ID=<google-client-id>

# Cloudinary
CLOUDINARY_CLOUD_NAME=<cloud-name>
CLOUDINARY_API_KEY=<api-key>
CLOUDINARY_API_SECRET=<api-secret>

# Thanh toán (dùng sandbox khi phát triển)
VNPAY_TMN_CODE=<ma-tmn>
VNPAY_SECURE_SECRET=<secure-secret>
MOMO_ACCESS_KEY=<access-key>
MOMO_SECRET_KEY=<secret-key>

# Meilisearch
MEILI_HOST=http://127.0.0.1:7700
MEILI_MASTER_KEY=<master-key>

# Chatbot AI (Ollama) - tất cả đều tùy chọn, đây là giá trị mặc định
OLLAMA_HOST=http://127.0.0.1:11434
OLLAMA_MODEL=bookstore-bot
OLLAMA_TIMEOUT_MS=60000

# Tùy chọn khác
CART_EXPIRE_MINUTES=1440        # giỏ hàng quá hạn sẽ được hoàn kho (mặc định 24 giờ)
IMPORT_IMAGE_DIR=<thu-muc>      # nếu đặt, chỉ cho nhập ảnh nằm trong thư mục này
```

Chạy server tại `http://localhost:3000`:

```bash
npm run dev     # tự khởi động lại khi sửa code (nodemon)
# hoặc
npm start       # chạy bằng node
```

Đồng bộ dữ liệu sách sang Meilisearch (chạy khi đã có dữ liệu, hoặc khi cần lập lại chỉ mục):

```bash
npm run sync:search
```

### 3. Cài chatbot AI (tùy chọn)

Chatbot dùng model chạy cục bộ qua Ollama, không cần API key. Nếu Ollama chưa bật, chatbot vẫn trả về vài gợi ý sách thay vì báo lỗi.

```bash
ollama pull qwen2.5:3b-instruct
cd server
ollama create bookstore-bot -f Modelfile
```

Có thể dùng model khác bằng cách đặt `OLLAMA_MODEL` trong `server/.env`.

### 4. Cấu hình Client

```bash
cd ../client
npm install
```

Tạo file `client/.env`:

```env
VITE_API_URL=http://localhost:3000
VITE_CLIENT_ID_GOOGLE=<google-client-id>
VITE_URL_IMAGE=http://localhost:3000   # dùng ở trang admin sản phẩm/blog để hiển thị ảnh cũ
```

Chạy client tại `http://localhost:5173`:

```bash
npm run dev
```

> ⚠️ Server chỉ cho phép CORS từ `http://localhost:5173` và `http://127.0.0.1:5173`. Nếu đổi cổng hoặc domain client, sửa `CLIENT_ORIGINS` trong `server/src/server.js`.

## 📜 Các lệnh có sẵn

| Thư mục | Lệnh | Mô tả |
| --- | --- | --- |
| `client` | `npm run dev` | Chạy môi trường phát triển |
| `client` | `npm run build` | Build bản production (kết quả trong `client/dist`) |
| `client` | `npm run preview` | Xem thử bản build |
| `client` | `npm run lint` | Kiểm tra ESLint |
| `server` | `npm run dev` | Chạy server với nodemon |
| `server` | `npm start` | Chạy server bằng node |
| `server` | `npm run sync:search` | Đồng bộ sản phẩm sang Meilisearch |

## 🔌 Tổng quan API

Tiền tố chung: `/api`

| Nhóm | Endpoint gốc | Ghi chú |
| --- | --- | --- |
| Người dùng | `/api/user` | Đăng ký, đăng nhập, Google login, OTP, địa chỉ, yêu thích; quản lý user (admin) |
| Danh mục | `/api/category` | Xem công khai; thêm/sửa/xóa: admin |
| Sản phẩm | `/api/product` | Danh sách, chi tiết, tìm kiếm, bán chạy; CRUD, nhập/xuất file: admin |
| Giỏ hàng | `/api/cart` | Tạo, cập nhật, xóa, cập nhật thông tin, áp dụng coupon |
| Mã giảm giá | `/api/coupon` | CRUD (admin) |
| Thanh toán / Đơn hàng | `/api/payment` | Tạo thanh toán, callback VNPay/MoMo, đơn của tôi, hủy đơn; quản lý đơn (admin) |
| Đánh giá | `/api/feedback` | Gửi và xem đánh giá; ẩn/phản hồi/xóa (admin) |
| Blog | `/api/blogs` | Danh sách, chi tiết; tạo/sửa/xóa (admin) |
| Tin nhắn | `/api/message` | Chat người dùng - admin |
| Chatbot | `/api/chatbot/ask` | Giới hạn 15 yêu cầu/phút/IP |
| Flash Sale | `/api/flash-sale` | Xem; tạo/xóa (admin) |
| Kho | `/api/inventory` | Tổng quan, danh sách, lịch sử, nhập/xuất kho (admin) |
| Thống kê | `/api/statistical` | Dữ liệu dashboard (admin) |

Xác thực dùng JWT lưu trong cookie (`accessToken`, có `refresh-token`). Socket.IO cũng xác thực bằng cookie này; mỗi user có phòng riêng và admin có phòng chung `admins`.

## 🚧 Việc cần làm trước khi triển khai production

- **Địa chỉ callback thanh toán** VNPay/MoMo đang ghi cứng `http://localhost:3000/...` trong `server/src/controllers/payment.controller.js`; cần chuyển sang domain thật (nên đưa vào `.env`).
- **VNPay** đang đặt `testMode: true` và trỏ sandbox trong `server/src/config/paymentGateway.js`.
- **Cổng server và CORS** đang ghi cứng trong `server/src/server.js`.
- **Khóa TinyMCE** đang ghi cứng trong `AddProduct.jsx` và `AddBlog.jsx`; nên chuyển vào biến môi trường `VITE_...`.
- Chưa có test tự động, CI/CD và Docker.
- File JS build khá nặng (~2 MB); có thể chia nhỏ bằng `React.lazy`.

## 🔒 Lưu ý bảo mật

- **Không commit file `.env`** (đã khai báo trong `.gitignore`). Nếu từng đẩy khóa thật (Mongo, Cloudinary, Gmail, VNPay, MoMo, Meilisearch...), hãy **đổi (rotate) toàn bộ**.
- Dùng môi trường sandbox của VNPay/MoMo khi phát triển.
- Đặt `JWT_SECRET` dài và ngẫu nhiên, đặt `NODE_ENV=production` khi chạy thật (HTTPS).

## 📝 Giấy phép

Dự án phục vụ mục đích học tập. Cập nhật thông tin giấy phép tại đây nếu cần.
