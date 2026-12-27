import http.server
import socketserver
import os
import re
import ssl
import json
import hmac
import hashlib
import time
import threading
import uuid
import urllib.request
import urllib.parse
import urllib.error

PORT = int(os.environ.get("PORT", 8080))
HOST = "0.0.0.0" if os.environ.get("PORT") else "127.0.0.1"
DIRECTORY = os.path.dirname(os.path.abspath(__file__))
CATALOG_FILE = os.path.join(DIRECTORY, "private_catalog.json")
CLIENTS_FILE = os.path.join(DIRECTORY, "private_clients.json")
CATALOG_LOCK = threading.Lock()

ADMIN_PASSWORD = os.environ.get("ADMIN_PASSWORD", "topcine2026")
ADMIN_SECRET = (os.environ.get("ADMIN_SECRET") or f"topcine-secret-{ADMIN_PASSWORD}").encode("utf-8")

# Contexto SSL permissivo para streams IPTV com certificados auto-assinados
SSL_CTX = ssl.create_default_context()
SSL_CTX.check_hostname = False
SSL_CTX.verify_mode = ssl.CERT_NONE

DEFAULT_UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36"


def build_proxy_url(target_url, ua="", ref="", rewrite=True):
    params = {"url": target_url}
    if ua:
        params["ua"] = ua
    if ref:
        params["ref"] = ref
    if rewrite:
        params["rewrite"] = "1"
    return "/api/proxy?" + urllib.parse.urlencode(params)


def rewrite_m3u8(text, base_url, ua="", ref=""):
    """Reescreve URLs relativas e absolutas dentro de manifestos HLS (.m3u8) para passar pelo proxy."""
    lines = text.splitlines()
    out = []

    def repl_uri_attr(match):
        raw_uri = match.group(1)
        abs_uri = urllib.parse.urljoin(base_url, raw_uri)
        return f'URI="{build_proxy_url(abs_uri, ua, ref, rewrite=True)}"'

    for line in lines:
        stripped = line.strip()
        if not stripped:
            out.append(line)
            continue
        if stripped.startswith("#"):
            # Reescrever atributos URI="..." (ex: #EXT-X-KEY, #EXT-X-MEDIA, #EXT-X-MAP)
            if 'URI="' in line:
                line = re.sub(r'URI="([^"]+)"', repl_uri_attr, line)
            out.append(line)
        else:
            abs_url = urllib.parse.urljoin(base_url, stripped)
            is_playlist = ".m3u8" in abs_url.lower()
            out.append(build_proxy_url(abs_url, ua, ref, rewrite=is_playlist))

    return "\n".join(out)


def load_private_catalog():
    with CATALOG_LOCK:
        if not os.path.exists(CATALOG_FILE):
            return []
        try:
            with open(CATALOG_FILE, "r", encoding="utf-8") as f:
                data = json.load(f)
                return data if isinstance(data, list) else []
        except Exception:
            return []


def save_private_catalog(items):
    with CATALOG_LOCK:
        with open(CATALOG_FILE, "w", encoding="utf-8") as f:
            json.dump(items, f, ensure_ascii=False, indent=2)


def load_clients():
    with CATALOG_LOCK:
        if not os.path.exists(CLIENTS_FILE):
            return []
        try:
            with open(CLIENTS_FILE, "r", encoding="utf-8") as f:
                data = json.load(f)
                return data if isinstance(data, list) else []
        except Exception:
            return []


def save_clients(clients):
    with CATALOG_LOCK:
        with open(CLIENTS_FILE, "w", encoding="utf-8") as f:
            json.dump(clients, f, ensure_ascii=False, indent=2)


def make_client_token(username):
    exp = str(int(time.time()) + 86400)
    payload = f"{username}:{exp}"
    sig = hmac.new(ADMIN_SECRET, payload.encode("utf-8"), hashlib.sha256).hexdigest()
    return f"{username}:{exp}.{sig}"


def verify_client_token(token):
    if not token or "." not in token or ":" not in token:
        return False
    payload, sig = token.rsplit(".", 1)
    username, exp = payload.rsplit(":", 1)
    if not exp.isdigit() or int(exp) < int(time.time()):
        return False
    expected = hmac.new(ADMIN_SECRET, payload.encode("utf-8"), hashlib.sha256).hexdigest()
    if not hmac.compare_digest(sig, expected):
        return False
    clients = load_clients()
    today_str = time.strftime("%Y-%m-%d")
    for c in clients:
        if c.get("username") == username and c.get("active", True):
            due = str(c.get("dueDate") or "").strip()
            if due and due < today_str:
                return False
            return True
    return False


def make_admin_token():
    exp = str(int(time.time()) + 86400 * 7)
    sig = hmac.new(ADMIN_SECRET, exp.encode("utf-8"), hashlib.sha256).hexdigest()
    return f"{exp}.{sig}"


def verify_admin_token(token):
    if not token or "." not in token:
        return False
    exp, sig = token.split(".", 1)
    if not exp.isdigit() or int(exp) < int(time.time()):
        return False
    expected = hmac.new(ADMIN_SECRET, exp.encode("utf-8"), hashlib.sha256).hexdigest()
    return hmac.compare_digest(sig, expected)


class ThreadingTCPServer(socketserver.ThreadingMixIn, socketserver.TCPServer):
    allow_reuse_address = True
    daemon_threads = True


class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=DIRECTORY, **kwargs)

    def log_message(self, format, *args):
        # Log mais limpo no terminal
        pass

    def end_headers(self):
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, DELETE, HEAD, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "*")
        super().end_headers()

    def send_json(self, status, payload):
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def read_json_body(self):
        length = int(self.headers.get("Content-Length", "0") or 0)
        if length <= 0 or length > 2_000_000:
            return None
        raw = self.rfile.read(length)
        return json.loads(raw.decode("utf-8"))

    def is_admin_authorized(self):
        auth = self.headers.get("Authorization", "")
        if auth.startswith("Bearer "):
            return verify_admin_token(auth[7:].strip())
        return False

    def is_client_authorized(self):
        if self.is_admin_authorized():
            return True
        auth = self.headers.get("Authorization", "")
        if auth.startswith("Bearer "):
            return verify_client_token(auth[7:].strip())
        qs = urllib.parse.parse_qs(urllib.parse.urlparse(self.path).query)
        ct = qs.get("ct", [""])[0]
        if ct:
            return verify_client_token(ct)
        return False

    def do_OPTIONS(self):
        self.send_response(204)
        self.end_headers()

    def do_GET(self):
        parsed = urllib.parse.urlparse(self.path)
        if parsed.path in ("/private_catalog.json", "/private_clients.json"):
            self.send_error(403, "Acesso negado")
            return
        if parsed.path == "/admin":
            self.path = "/admin.html"
            super().do_GET()
            return
        if parsed.path == "/api/proxy":
            self.handle_proxy(parsed)
            return
        if parsed.path == "/api/health":
            self.send_json(200, {"ok": True, "proxy": True})
            return
        if parsed.path == "/api/client/verify":
            if not self.is_client_authorized():
                self.send_json(401, {"ok": False})
                return
            self.send_json(200, {"ok": True})
            return
        if parsed.path == "/api/catalog":
            if not self.is_client_authorized():
                self.send_json(401, {"error": "Login necessario"})
                return
            items = load_private_catalog()
            public_items = []
            for item in items:
                clean = {k: v for k, v in item.items() if k != "videoUrl"}
                clean["videoUrl"] = f"/api/stream/{item['id']}" if item.get("videoUrl") else ""
                public_items.append(clean)
            self.send_json(200, {"items": public_items})
            return
        if parsed.path.startswith("/api/stream/"):
            item_id = parsed.path[len("/api/stream/"):].strip("/")
            items = load_private_catalog()
            match = next((x for x in items if x.get("id") == item_id), None)
            if not match or not match.get("videoUrl"):
                self.send_error(404, "Stream nao encontrado")
                return
            self.stream_target(match["videoUrl"], rewrite=True)
            return
        if parsed.path == "/api/admin/items":
            if not self.is_admin_authorized():
                self.send_json(401, {"error": "Nao autorizado"})
                return
            self.send_json(200, {"items": load_private_catalog()})
            return
        if parsed.path == "/api/admin/clients":
            if not self.is_admin_authorized():
                self.send_json(401, {"error": "Nao autorizado"})
                return
            self.send_json(200, {"clients": load_clients()})
            return
        if parsed.path == "/api/admin/backup":
            if not self.is_admin_authorized():
                self.send_json(401, {"error": "Nao autorizado"})
                return
            self.send_json(200, {
                "items": load_private_catalog(),
                "clients": load_clients(),
                "exportedAt": int(time.time()),
            })
            return
        super().do_GET()

    def do_POST(self):
        parsed = urllib.parse.urlparse(self.path)
        if parsed.path == "/api/admin/login":
            try:
                body = self.read_json_body() or {}
            except Exception:
                self.send_json(400, {"error": "JSON invalido"})
                return
            if hmac.compare_digest(str(body.get("password", "")), ADMIN_PASSWORD):
                self.send_json(200, {"ok": True, "token": make_admin_token()})
            else:
                self.send_json(401, {"error": "Senha incorreta"})
            return

        if parsed.path == "/api/admin/items":
            if not self.is_admin_authorized():
                self.send_json(401, {"error": "Nao autorizado"})
                return
            try:
                body = self.read_json_body() or {}
            except Exception:
                self.send_json(400, {"error": "JSON invalido"})
                return
            title = str(body.get("title", "")).strip()
            video_url = str(body.get("videoUrl", "")).strip()
            if not title or not (video_url.startswith("http://") or video_url.startswith("https://")):
                self.send_json(400, {"error": "Titulo e URL http(s) valida sao obrigatorios"})
                return
            items = load_private_catalog()
            item_id = str(body.get("id") or "").strip() or f"adm-{uuid.uuid4().hex[:10]}"
            new_item = {
                "id": item_id,
                "title": title,
                "type": body.get("type") if body.get("type") in ("filme", "dorama", "serie") else "filme",
                "year": int(body.get("year") or 2026),
                "rating": float(body.get("rating") or 8.5),
                "duration": str(body.get("duration") or "HD"),
                "country": str(body.get("country") or "Internacional"),
                "genres": body.get("genres") if isinstance(body.get("genres"), list) and body.get("genres") else ["Destaque"],
                "synopsis": str(body.get("synopsis") or "Disponível no TOP-CINE."),
                "posterUrl": str(body.get("posterUrl") or "").strip(),
                "videoUrl": video_url,
                "badge": str(body.get("badge") or "TOP").strip(),
                "addedAt": int(time.time()),
            }
            existing_idx = next((i for i, x in enumerate(items) if x.get("id") == item_id), None)
            if existing_idx is not None:
                items[existing_idx] = new_item
            else:
                items.insert(0, new_item)
            save_private_catalog(items)
            self.send_json(200, {"ok": True, "item": new_item})
            return

        if parsed.path == "/api/client/login":
            try:
                body = self.read_json_body() or {}
            except Exception:
                self.send_json(400, {"error": "JSON invalido"})
                return
            username = str(body.get("username", "")).strip()
            code = str(body.get("code", "")).strip()
            if not username or not code:
                self.send_json(400, {"error": "Informe login e codigo"})
                return
            clients = load_clients()
            match = next(
                (
                    c for c in clients
                    if c.get("active", True)
                    and hmac.compare_digest(str(c.get("username", "")).lower(), username.lower())
                    and hmac.compare_digest(str(c.get("code", "")), code)
                ),
                None,
            )
            if not match:
                self.send_json(401, {"error": "Login ou codigo invalido"})
                return
            due = str(match.get("dueDate") or "").strip()
            if due and due < time.strftime("%Y-%m-%d"):
                self.send_json(403, {"error": "Mensalidade vencida. Entre em contato para renovar."})
                return
            self.send_json(200, {"ok": True, "username": match["username"], "token": make_client_token(match["username"])})
            return

        if parsed.path == "/api/admin/clients":
            if not self.is_admin_authorized():
                self.send_json(401, {"error": "Nao autorizado"})
                return
            try:
                body = self.read_json_body() or {}
            except Exception:
                self.send_json(400, {"error": "JSON invalido"})
                return
            username = str(body.get("username", "")).strip()
            code = str(body.get("code", "")).strip()
            if not username or not code:
                self.send_json(400, {"error": "Login e codigo sao obrigatorios"})
                return
            clients = load_clients()
            client_id = str(body.get("id") or "").strip() or f"cli-{uuid.uuid4().hex[:8]}"
            default_due = time.strftime("%Y-%m-%d", time.localtime(time.time() + 30 * 86400))
            due_date = str(body.get("dueDate") or "").strip() or default_due
            monthly_fee = str(body.get("monthlyFee") or "35.00").strip()
            new_client = {
                "id": client_id,
                "username": username,
                "code": code,
                "monthlyFee": monthly_fee,
                "dueDate": due_date,
                "active": bool(body.get("active", True)),
                "createdAt": int(time.time()),
            }
            existing_idx = next((i for i, c in enumerate(clients) if c.get("username", "").lower() == username.lower()), None)
            if existing_idx is not None:
                new_client["id"] = clients[existing_idx]["id"]
                clients[existing_idx] = new_client
            else:
                clients.insert(0, new_client)
            save_clients(clients)
            self.send_json(200, {"ok": True, "client": new_client})
            return

        if parsed.path == "/api/admin/backup":
            if not self.is_admin_authorized():
                self.send_json(401, {"error": "Nao autorizado"})
                return
            try:
                body = self.read_json_body() or {}
            except Exception:
                self.send_json(400, {"error": "JSON invalido"})
                return
            items = body.get("items")
            clients = body.get("clients")
            if isinstance(items, list):
                save_private_catalog(items)
            if isinstance(clients, list):
                save_clients(clients)
            self.send_json(200, {
                "ok": True,
                "itemsCount": len(items) if isinstance(items, list) else 0,
                "clientsCount": len(clients) if isinstance(clients, list) else 0,
            })
            return

        self.send_json(404, {"error": "Rota nao encontrada"})

    def do_DELETE(self):
        parsed = urllib.parse.urlparse(self.path)
        if parsed.path.startswith("/api/admin/clients/"):
            if not self.is_admin_authorized():
                self.send_json(401, {"error": "Nao autorizado"})
                return
            client_id = parsed.path[len("/api/admin/clients/"):].strip("/")
            clients = load_clients()
            filtered = [c for c in clients if c.get("id") != client_id]
            save_clients(filtered)
            self.send_json(200, {"ok": True, "deleted": len(clients) - len(filtered)})
            return
        if parsed.path.startswith("/api/admin/items/"):
            if not self.is_admin_authorized():
                self.send_json(401, {"error": "Nao autorizado"})
                return
            item_id = parsed.path[len("/api/admin/items/"):].strip("/")
            items = load_private_catalog()
            filtered = [x for x in items if x.get("id") != item_id]
            save_private_catalog(filtered)
            self.send_json(200, {"ok": True, "deleted": len(items) - len(filtered)})
            return
        self.send_json(404, {"error": "Rota nao encontrada"})

    def handle_proxy(self, parsed):
        qs = urllib.parse.parse_qs(parsed.query)
        target_url = qs.get("url", [""])[0]
        ua = qs.get("ua", [""])[0] or DEFAULT_UA
        ref = qs.get("ref", [""])[0]
        rewrite = qs.get("rewrite", ["0"])[0] == "1"
        self.stream_target(target_url, ua=ua, ref=ref, rewrite=rewrite)

    def stream_target(self, target_url, ua="", ref="", rewrite=True):
        ua = ua or DEFAULT_UA

        if not target_url or not (target_url.startswith("http://") or target_url.startswith("https://")):
            self.send_error(400, "URL invalida")
            return

        headers = {
            "User-Agent": ua,
            "Accept": "*/*",
            "Connection": "close",
        }
        if ref:
            headers["Referer"] = ref
        range_hdr = self.headers.get("Range")
        if range_hdr:
            headers["Range"] = range_hdr

        req = urllib.request.Request(target_url, headers=headers, method="GET")

        try:
            with urllib.request.urlopen(req, timeout=25, context=SSL_CTX) as resp:
                status = resp.getcode() or 200
                final_url = resp.geturl() or target_url
                content_type = resp.headers.get("Content-Type", "application/octet-stream")

                is_m3u8 = (
                    "mpegurl" in content_type.lower()
                    or ".m3u8" in final_url.lower()
                    or ".m3u8" in target_url.lower()
                )

                if is_m3u8 and rewrite:
                    raw = resp.read()
                    text = raw.decode("utf-8", errors="replace")
                    if "#EXTM3U" in text or "#EXTINF" in text or "#EXT-X-" in text:
                        rewritten = rewrite_m3u8(text, final_url, ua, ref)
                        data = rewritten.encode("utf-8")
                        self.send_response(status)
                        self.send_header("Content-Type", "application/vnd.apple.mpegurl; charset=utf-8")
                        self.send_header("Content-Length", str(len(data)))
                        self.send_header("Cache-Control", "no-cache")
                        self.end_headers()
                        self.wfile.write(data)
                        return
                    else:
                        self.send_response(status)
                        self.send_header("Content-Type", content_type)
                        self.send_header("Content-Length", str(len(raw)))
                        self.end_headers()
                        self.wfile.write(raw)
                        return

                self.send_response(status)
                self.send_header("Content-Type", content_type)
                for h_name in ("Content-Length", "Content-Range", "Accept-Ranges"):
                    h_val = resp.headers.get(h_name)
                    if h_val:
                        self.send_header(h_name, h_val)
                if not resp.headers.get("Accept-Ranges"):
                    self.send_header("Accept-Ranges", "bytes")
                self.send_header("Cache-Control", "no-cache")
                self.end_headers()

                while True:
                    chunk = resp.read(65536)
                    if not chunk:
                        break
                    try:
                        self.wfile.write(chunk)
                    except (BrokenPipeError, ConnectionResetError):
                        break

        except urllib.error.HTTPError as e:
            self.send_response(e.code)
            self.send_header("Content-Type", "text/plain; charset=utf-8")
            self.end_headers()
            try:
                self.wfile.write(f"Erro upstream {e.code}: {e.reason}".encode("utf-8"))
            except Exception:
                pass
        except Exception as e:
            self.send_response(502)
            self.send_header("Content-Type", "text/plain; charset=utf-8")
            self.end_headers()
            try:
                self.wfile.write(f"Erro no proxy: {str(e)}".encode("utf-8"))
            except Exception:
                pass


if __name__ == "__main__":
    with ThreadingTCPServer((HOST, PORT), Handler) as httpd:
        print(f"TOP-CINE + IPTV rodando em http://{HOST}:{PORT}")
        httpd.serve_forever()
