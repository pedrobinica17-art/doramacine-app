import http.server
import socketserver
import os
import re
import ssl
import urllib.request
import urllib.parse
import urllib.error

PORT = int(os.environ.get("PORT", 8080))
HOST = "0.0.0.0" if os.environ.get("PORT") else "127.0.0.1"
DIRECTORY = os.path.dirname(os.path.abspath(__file__))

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
        self.send_header("Access-Control-Allow-Methods", "GET, HEAD, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "*")
        super().end_headers()

    def do_OPTIONS(self):
        self.send_response(204)
        self.end_headers()

    def do_GET(self):
        parsed = urllib.parse.urlparse(self.path)
        if parsed.path == "/api/proxy":
            self.handle_proxy(parsed)
            return
        if parsed.path == "/api/health":
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.end_headers()
            self.wfile.write(b'{"ok":true,"proxy":true}')
            return
        super().do_GET()

    def handle_proxy(self, parsed):
        qs = urllib.parse.parse_qs(parsed.query)
        target_url = qs.get("url", [""])[0]
        ua = qs.get("ua", [""])[0] or DEFAULT_UA
        ref = qs.get("ref", [""])[0]
        rewrite = qs.get("rewrite", ["0"])[0] == "1"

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
                        rewritten = rewrite_m3u8(text, final_url, qs.get("ua", [""])[0], ref)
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
