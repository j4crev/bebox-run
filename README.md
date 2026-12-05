# bebox.run

The official showcase website for **[bebox](https://github.com/j4crev/bebox)** ("Backend-in-a-Box"), **running directly on `bebox` itself**.

Zero Node/Bun build step, zero NGINX/Caddy, zero external Redis or Postgres: static assets, live interactive demos (`dimedb` `[state]`, `rodedb` `[sql]` BM25 search, `[[sql.mirror]]`, `ReadSetCache`, `[[stream]]` SSE, durable rate limiting), and native Let's Encrypt HTTPS + HTTP/3 are all served by one `bebox` process.

## Local Development

```sh
bebox check
bebox plan
bebox dev
```

Open [http://127.0.0.1:8080](http://127.0.0.1:8080). Edits to `bebox.toml`, `schema.sql`, `handlers/site.ts`, or `public/*` hot-reload without restarting your embedded databases.

## Production Deployment (`https://bebox.run`)

`bebox.prod.toml` binds `0.0.0.0:443` with native TLS 1.3 (`h2` + `http/1.1`), UDP HTTP/3 (QUIC), automatic Let's Encrypt ACME HTTP-01 certificate issuance & renewal, automatic `0.0.0.0:80` → `https://` `308 Permanent Redirect` (with Host allowlisting against `domains`), and HSTS.

### 1. Point DNS & Allow Binding Ports 80/443 (Linux VPS)

Point `A`/`AAAA` records for `bebox.run` and `www.bebox.run` to your server, and allow the `bebox` binary to bind privileged ports without running as `root`:

```sh
sudo setcap 'cap_net_bind_service=+ep' "$(which bebox)"
```

Ensure firewall rules allow:
- **TCP 80** (ACME HTTP-01 challenges + `308` redirect to HTTPS)
- **TCP 443** (TLS 1.3 HTTP/1.1 & HTTP/2)
- **UDP 443** (HTTP/3 QUIC)

### 2. Validate & Run

```sh
export BEBOX_ADMIN_TOKEN="$(openssl rand -hex 32)"
export BEBOX_ACME_EMAIL="ops@bebox.run"

bebox -c bebox.prod.toml check
bebox -c bebox.prod.toml plan
bebox -c bebox.prod.toml serve
```

> Tip: Set `acme_staging = true` in `bebox.prod.toml` first if you want to verify DNS/ACME against Let's Encrypt staging without hitting production rate limits.

### 3. Inspect Certificate Status or Force Renewal

```sh
curl -s https://bebox.run/_bebox/tls/status \
  -H "Authorization: Bearer $BEBOX_ADMIN_TOKEN"

curl -s -X POST https://bebox.run/_bebox/tls/renew \
  -H "Authorization: Bearer $BEBOX_ADMIN_TOKEN"
```

### 4. Container / PaaS Deployment (Fly.io, Railway, Render)

If you prefer platform-managed edge TLS instead of direct VPS ACME:

```sh
bebox build --target image
docker build -f dist/image/Dockerfile -t bebox-run .
docker run -p 8080:8080 -v bebox-run-data:/data bebox-run
```
