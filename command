Tên mẫu: Trần Thị Dương Thanh
Trường mẫu: Trường THPT Sơn Trà.

docker run --rm cloudflare/cloudflared:latest tunnel --no-autoupdate run --token <CLOUDFLARED_TOKEN>
docker run --rm cloudflare/cloudflared:latest tunnel --url http://host.docker.internal:8080

docker compose --profile quick up -d
docker compose logs -f cloudflared-quick