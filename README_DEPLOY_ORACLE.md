# Deploy on Oracle Cloud Always Free (Ubuntu) – Quick Guide

This project runs as:
- Frontend: React/Vite served by Nginx
- Backend: FastAPI
- DB/Media: SQLite + local files inside Docker volumes

## 1) Create an Ubuntu VM (A1.Flex) and open ports
- Open TCP 22 (SSH) and TCP 8080 (web) in OCI Security List / NSG.
- Ensure the VM firewall also allows 8080.

## 2) Install Docker (recommended method)
Follow Docker's official Ubuntu instructions, then verify:
```bash
docker version
docker compose version
```

## 3) Configure environment
On the VM, in the project root:
```bash
cp .env.compose.example .env
nano .env
```
Fill at least:
- JWT_SECRET
- GROQ_API_KEY (optional but recommended)
- VIETTEL_TTS_TOKEN (optional if you use TTS)
- CORS_ORIGINS (set to your public URL, e.g. http://<PUBLIC_IP>:8080)

## 4) Run
```bash
docker compose up -d --build
docker compose ps
docker compose logs -f web
docker compose logs -f backend
```

Website:
- http://<PUBLIC_IP>:8080
- API docs: http://<PUBLIC_IP>:8080/api/docs

## 5) Optional: Cloudflare Tunnel
- Quick tunnel (random URL):
  ```bash
  docker compose --profile quick up -d
  docker compose logs -f cloudflared-quick
  ```
- Token tunnel (your own domain):
  ```bash
  docker compose --profile tunnel up -d
  docker compose logs -f cloudflared-token
  ```
  Put the token in `.env` as `CLOUDFLARED_TOKEN=...`.
