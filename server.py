import http.server
import socketserver
import os
import json
import uuid
import smtplib
import secrets
from datetime import datetime, timedelta
from email.message import EmailMessage
from urllib.parse import unquote

PORT = int(os.environ.get("PORT", 8080))
HOST = os.environ.get("HOST", "0.0.0.0")
DIRECTORY = os.path.dirname(os.path.abspath(__file__))
VIDEOS_DIR = os.path.join(DIRECTORY, "videos")
DATA_DIR = os.path.join(DIRECTORY, "db")
CATALOG_FILE = os.path.join(DATA_DIR, "catalog.json")
USERS_FILE = os.path.join(DATA_DIR, "users.json")
CONFIG_FILE = os.path.join(DATA_DIR, "smtp_config.json")
SESSIONS_FILE = os.path.join(DATA_DIR, "admin_sessions.json")

os.makedirs(VIDEOS_DIR, exist_ok=True)
os.makedirs(DATA_DIR, exist_ok=True)

ALLOWED_EXTS = {".mp4", ".webm", ".ogg", ".mov", ".m4v"}


def read_json(path, default):
    if not os.path.exists(path):
        with open(path, "w", encoding="utf-8") as f:
            json.dump(default, f, ensure_ascii=False, indent=2)
        return default
    with open(path, "r", encoding="utf-8") as f:
        return json.load(f)


def write_json(path, data):
    with open(path, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)


# Garante usuário administrador inicial com código de acesso e validade
read_json(USERS_FILE, [
    {
        "id": "usr-1",
        "name": "Josemi (Admin)",
        "email": "josemilima23@gmail.com",
        "plan": "Admin",
        "status": "ativo",
        "access_code": "ADMIN123",
        "expires_at": "2030-12-31"
    }
])

read_json(CONFIG_FILE, {
    "smtp_host": "smtp.gmail.com",
    "smtp_port": 587,
    "smtp_user": "",
    "smtp_password": "",
    "public_url": f"http://127.0.0.1:{PORT}"
})

read_json(SESSIONS_FILE, [])


def is_admin_authorized(headers):
    token = (headers.get("X-Admin-Token") or "").strip()
    if not token:
        return False
    tokens = read_json(SESSIONS_FILE, [])
    return token in tokens


def send_access_email(user_obj, cfg):
    if not cfg.get("smtp_user") or not cfg.get("smtp_password"):
        return False, "SMTP não configurado"

    public_url = (cfg.get("public_url") or f"http://127.0.0.1:{PORT}").rstrip("/")
    login_link = f"{public_url}/index.html?email={user_obj['email']}&code={user_obj['access_code']}"

    msg = EmailMessage()
    msg["Subject"] = "Seu acesso ao DoramaCine foi liberado!"
    msg["From"] = cfg["smtp_user"]
    msg["To"] = user_obj["email"]
    msg.set_content(
        f"Olá, {user_obj['name']}!\n\n"
        f"Sua assinatura ({user_obj['plan']}) no DoramaCine está ativa até {user_obj['expires_at']}.\n\n"
        f"Acesse pelo link abaixo:\n{login_link}\n\n"
        f"Dados de acesso:\n"
        f"E-mail: {user_obj['email']}\n"
        f"Código/Senha: {user_obj['access_code']}\n\n"
        f"Bom entretenimento!\nEquipe DoramaCine"
    )

    try:
        with smtplib.SMTP(cfg.get("smtp_host", "smtp.gmail.com"), int(cfg.get("smtp_port", 587)), timeout=10) as server:
            server.starttls()
            server.login(cfg["smtp_user"], cfg["smtp_password"])
            server.send_message(msg)
        return True, "E-mail enviado com sucesso"
    except Exception as exc:
        return False, str(exc)


class DoramaCineHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=DIRECTORY, **kwargs)

    def send_json(self, status, payload):
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def read_body_json(self):
        length = int(self.headers.get("Content-Length", 0))
        if length <= 0:
            return {}
        raw = self.rfile.read(length).decode("utf-8")
        return json.loads(raw)

    def do_GET(self):
        clean_path = self.path.split("?")[0]

        # Bloqueia acesso direto aos arquivos JSON do banco
        if clean_path.startswith("/db/"):
            return self.send_json(403, {"error": "Acesso negado"})

        if clean_path == "/api/local-videos":
            files = []
            if os.path.isdir(VIDEOS_DIR):
                for name in sorted(os.listdir(VIDEOS_DIR)):
                    ext = os.path.splitext(name)[1].lower()
                    if ext in ALLOWED_EXTS:
                        full_path = os.path.join(VIDEOS_DIR, name)
                        size_mb = round(os.path.getsize(full_path) / (1024 * 1024), 1)
                        files.append({
                            "name": name,
                            "title": os.path.splitext(name)[0].replace("_", " ").replace("-", " "),
                            "url": f"/videos/{name}",
                            "size_mb": size_mb
                        })
            return self.send_json(200, {"videos": files, "folder": VIDEOS_DIR})

        if clean_path == "/api/catalog":
            items = read_json(CATALOG_FILE, [])
            return self.send_json(200, {"items": items})

        if clean_path == "/api/users":
            if not is_admin_authorized(self.headers):
                return self.send_json(401, {"error": "Acesso restrito ao administrador"})
            users = read_json(USERS_FILE, [])
            return self.send_json(200, {"users": users})

        if clean_path == "/api/smtp-config":
            if not is_admin_authorized(self.headers):
                return self.send_json(401, {"error": "Acesso restrito ao administrador"})
            cfg = read_json(CONFIG_FILE, {})
            safe_cfg = dict(cfg)
            safe_cfg["has_password"] = bool(cfg.get("smtp_password"))
            safe_cfg["smtp_password"] = ""
            return self.send_json(200, {"config": safe_cfg})

        self.path = unquote(self.path)
        super().do_GET()

    def do_POST(self):
        clean_path = self.path.split("?")[0]

        if clean_path == "/api/login":
            body = self.read_body_json()
            email = (body.get("email") or "").strip().lower()
            code = (body.get("code") or "").strip()
            users = read_json(USERS_FILE, [])
            matched = next((u for u in users if u.get("email", "").strip().lower() == email), None)
            if not matched:
                return self.send_json(401, {"error": "E-mail não cadastrado na plataforma."})
            if matched.get("status") != "ativo":
                return self.send_json(403, {"error": "Assinatura bloqueada. Fale com o administrador."})
            expected_code = (matched.get("access_code") or "").strip()
            if expected_code and code.lower() != expected_code.lower():
                return self.send_json(401, {"error": "Código/Senha de acesso incorreto."})
            expires_at = matched.get("expires_at")
            if expires_at:
                try:
                    if datetime.now().date() > datetime.strptime(expires_at, "%Y-%m-%d").date():
                        return self.send_json(403, {"error": f"Assinatura vencida em {expires_at}."})
                except ValueError:
                    pass

            is_admin = (matched.get("plan") or "").strip().lower() == "admin"
            admin_token = None
            if is_admin:
                admin_token = secrets.token_hex(24)
                tokens = read_json(SESSIONS_FILE, [])
                tokens.append(admin_token)
                write_json(SESSIONS_FILE, tokens[-20:])

            return self.send_json(200, {
                "user": {
                    "id": matched["id"],
                    "name": matched["name"],
                    "email": matched["email"],
                    "plan": matched["plan"],
                    "is_admin": is_admin,
                    "expires_at": matched.get("expires_at", "")
                },
                "admin_token": admin_token
            })

        if clean_path == "/api/catalog/seed":
            body = self.read_body_json()
            items = body.get("items", [])
            if not os.path.exists(CATALOG_FILE) or len(read_json(CATALOG_FILE, [])) == 0:
                write_json(CATALOG_FILE, items)
            return self.send_json(200, {"items": read_json(CATALOG_FILE, [])})

        if clean_path == "/api/catalog":
            if not is_admin_authorized(self.headers):
                return self.send_json(401, {"error": "Acesso restrito ao administrador"})
            item = self.read_body_json()
            items = read_json(CATALOG_FILE, [])
            if not item.get("id"):
                item["id"] = f"item-{uuid.uuid4().hex[:8]}"
            items.insert(0, item)
            write_json(CATALOG_FILE, items)
            return self.send_json(201, {"item": item, "total": len(items)})

        if clean_path == "/api/users":
            if not is_admin_authorized(self.headers):
                return self.send_json(401, {"error": "Acesso restrito ao administrador"})
            user = self.read_body_json()
            users = read_json(USERS_FILE, [])
            days = 365 if "anual" in (user.get("plan") or "").lower() else 30
            expires_at = (datetime.now() + timedelta(days=days)).strftime("%Y-%m-%d")
            access_code = (user.get("access_code") or "").strip() or secrets.token_hex(3).upper()

            new_user = {
                "id": f"usr-{uuid.uuid4().hex[:6]}",
                "name": user.get("name", "Assinante"),
                "email": user.get("email", "").strip(),
                "plan": user.get("plan", "Mensal 4K"),
                "status": "ativo",
                "access_code": access_code,
                "expires_at": expires_at
            }
            users.append(new_user)
            write_json(USERS_FILE, users)

            cfg = read_json(CONFIG_FILE, {})
            sent, email_msg = send_access_email(new_user, cfg)
            public_url = (cfg.get("public_url") or f"http://127.0.0.1:{PORT}").rstrip("/")
            invite_link = f"{public_url}/index.html?email={new_user['email']}&code={new_user['access_code']}"

            return self.send_json(201, {
                "user": new_user,
                "email_sent": sent,
                "email_message": email_msg,
                "invite_link": invite_link
            })

        if clean_path == "/api/smtp-config":
            if not is_admin_authorized(self.headers):
                return self.send_json(401, {"error": "Acesso restrito ao administrador"})
            body = self.read_body_json()
            cfg = read_json(CONFIG_FILE, {})
            cfg["smtp_host"] = body.get("smtp_host", cfg.get("smtp_host", "smtp.gmail.com"))
            cfg["smtp_port"] = int(body.get("smtp_port", cfg.get("smtp_port", 587)))
            cfg["smtp_user"] = body.get("smtp_user", cfg.get("smtp_user", "")).strip()
            if body.get("smtp_password"):
                cfg["smtp_password"] = body["smtp_password"].strip()
            cfg["public_url"] = body.get("public_url", cfg.get("public_url", f"http://127.0.0.1:{PORT}")).strip()
            write_json(CONFIG_FILE, cfg)
            return self.send_json(200, {"saved": True})

        return self.send_json(404, {"error": "Rota não encontrada"})

    def do_PATCH(self):
        if self.path.startswith("/api/users/"):
            if not is_admin_authorized(self.headers):
                return self.send_json(401, {"error": "Acesso restrito ao administrador"})
            uid = self.path.split("/api/users/")[-1]
            body = self.read_body_json()
            users = read_json(USERS_FILE, [])
            for u in users:
                if u["id"] == uid:
                    u.update(body)
                    write_json(USERS_FILE, users)
                    return self.send_json(200, {"user": u})
            return self.send_json(404, {"error": "Usuário não encontrado"})
        return self.send_json(404, {"error": "Rota não encontrada"})

    def do_DELETE(self):
        if self.path.startswith("/api/catalog/"):
            if not is_admin_authorized(self.headers):
                return self.send_json(401, {"error": "Acesso restrito ao administrador"})
            item_id = unquote(self.path.split("/api/catalog/")[-1])
            items = read_json(CATALOG_FILE, [])
            new_items = [i for i in items if i.get("id") != item_id]
            write_json(CATALOG_FILE, new_items)
            return self.send_json(200, {"deleted": item_id, "total": len(new_items)})

        if self.path.startswith("/api/users/"):
            if not is_admin_authorized(self.headers):
                return self.send_json(401, {"error": "Acesso restrito ao administrador"})
            uid = unquote(self.path.split("/api/users/")[-1])
            users = read_json(USERS_FILE, [])
            new_users = [u for u in users if u.get("id") != uid]
            write_json(USERS_FILE, new_users)
            return self.send_json(200, {"deleted": uid})

        return self.send_json(404, {"error": "Rota não encontrada"})


class ReusableTCPServer(socketserver.TCPServer):
    allow_reuse_address = True


if __name__ == "__main__":
    with ReusableTCPServer((HOST, PORT), DoramaCineHandler) as httpd:
        print(f"DoramaCine rodando em http://{HOST}:{PORT}")
        print(f"Painel Admin: http://127.0.0.1:{PORT}/admin/admin.html")
        httpd.serve_forever()
