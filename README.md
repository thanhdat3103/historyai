# HistoryAI – AI kể chuyện lịch sử (Internal)

Repo này đã được **làm sạch secrets** để bạn có thể đẩy lên GitHub an toàn hơn:
- Không commit `.env` thật / token thật
- Docker Compose đọc secrets từ file `.env` tại root (trên server/VM)
- Dữ liệu runtime (SQLite + media TTS/images) được ignore

## Chạy nhanh bằng Docker (khuyến nghị)
1) Tạo file env cho Docker Compose:
```bash
cp .env.compose.example .env
nano .env
```
2) Build & run:
```bash
docker compose up -d --build
```
3) Mở web:
- http://localhost:8080
- API docs: http://localhost:8080/api/docs

## Deploy Oracle Cloud Always Free
Xem hướng dẫn chi tiết: `README_DEPLOY_ORACLE.md`

## Local dev (Vite)
- Copy `.env.example` -> `.env` rồi điền `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` (nếu dùng), và `VITE_API_URL`.
- `npm install`
- `npm run dev`
