#!/usr/bin/env python3
"""
Mazeman local server helper for Desktop & Meta Quest 3S (WebXR).

Usage:
  python serve.py            # HTTP on http://localhost:8000 (and HTTPS if cert tooling exists)
  python serve.py --https    # Require HTTPS on port 8443 for Meta Quest 3S over LAN Wi-Fi
"""

import argparse
import functools
import http.server
import ipaddress
import mimetypes
import os
import shutil
import socket
import ssl
import subprocess
import sys
from pathlib import Path

# Ensure proper MIME types for ES modules
mimetypes.add_type("application/javascript", ".js")
mimetypes.add_type("application/javascript", ".mjs")
mimetypes.add_type("text/css", ".css")

ROOT = Path(__file__).resolve().parent
CERT_DIR = ROOT / ".certs"
CERT_FILE = CERT_DIR / "cert.pem"
KEY_FILE = CERT_DIR / "key.pem"


def get_lan_ip() -> str:
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
            s.connect(("8.8.8.8", 80))
            return s.getsockname()[0]
    except Exception:
        return "127.0.0.1"


def ensure_cert(lan_ip: str) -> bool:
    if CERT_FILE.exists() and KEY_FILE.exists():
        return True
    CERT_DIR.mkdir(parents=True, exist_ok=True)

    # Try Python cryptography package first
    try:
        from datetime import datetime, timedelta, timezone
        from cryptography import x509
        from cryptography.hazmat.primitives import hashes, serialization
        from cryptography.hazmat.primitives.asymmetric import rsa
        from cryptography.x509.oid import NameOID

        key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
        subject = issuer = x509.Name([x509.NameAttribute(NameOID.COMMON_NAME, "mazeman.local")])
        sans = [x509.DNSName("localhost"), x509.IPAddress(ipaddress.IPv4Address("127.0.0.1"))]
        if lan_ip != "127.0.0.1":
            sans.append(x509.IPAddress(ipaddress.IPv4Address(lan_ip)))

        now = datetime.now(timezone.utc)
        cert = (
            x509.CertificateBuilder()
            .subject_name(subject)
            .issuer_name(issuer)
            .public_key(key.public_key())
            .serial_number(x509.random_serial_number())
            .not_valid_before(now - timedelta(days=1))
            .not_valid_after(now + timedelta(days=365))
            .add_extension(x509.SubjectAlternativeName(sans), critical=False)
            .sign(key, hashes.SHA256())
        )
        KEY_FILE.write_bytes(
            key.private_bytes(
                serialization.Encoding.PEM,
                serialization.PrivateFormat.TraditionalOpenSSL,
                serialization.NoEncryption(),
            )
        )
        CERT_FILE.write_bytes(cert.public_bytes(serialization.Encoding.PEM))
        print(f"Generated self-signed TLS certificate in {CERT_DIR}")
        return True
    except ImportError:
        pass

    # Fallback to openssl CLI if installed
    openssl = shutil.which("openssl")
    if openssl:
        cmd = [
            openssl, "req", "-x509", "-newkey", "rsa:2048", "-nodes",
            "-keyout", str(KEY_FILE),
            "-out", str(CERT_FILE),
            "-days", "365",
            "-subj", "/CN=mazeman.local",
        ]
        subprocess.run(cmd, check=True)
        print(f"Generated self-signed TLS certificate via OpenSSL in {CERT_DIR}")
        return True

    return False


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()


def main():
    parser = argparse.ArgumentParser(description="Serve Mazeman for Desktop & Meta Quest 3S WebXR")
    parser.add_argument("--port", type=int, default=8000, help="HTTP/HTTPS port (default: 8000, or 8443 with --https)")
    parser.add_argument("--https", action="store_true", help="Enable HTTPS with a self-signed certificate for Quest 3S LAN WebXR")
    args = parser.parse_args()

    lan_ip = get_lan_ip()
    port = 8443 if (args.https and args.port == 8000) else args.port
    handler = functools.partial(QuietHandler, directory=str(ROOT))
    httpd = http.server.ThreadingHTTPServer(("0.0.0.0", port), handler)

    use_https = args.https
    if use_https:
        if not ensure_cert(lan_ip):
            print("ERROR: Need Python 'cryptography' package or 'openssl' to generate a self-signed HTTPS cert.")
            print("Install once with:  pip install cryptography")
            print("Or use HTTP + ADB USB forwarding (see README.md).")
            sys.exit(1)
        ctx = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
        ctx.load_cert_chain(certfile=str(CERT_FILE), keyfile=str(KEY_FILE))
        httpd.socket = ctx.wrap_socket(httpd.socket, server_side=True)
        scheme = "https"
    else:
        scheme = "http"

    print("\n=== MAZEMAN SERVER ===")
    print(f"Desktop:        {scheme}://localhost:{port}")
    if use_https:
        print(f"Meta Quest 3S:  {scheme}://{lan_ip}:{port}")
        print("(Accept the self-signed certificate warning in Quest Browser -> Advanced -> Proceed)")
    else:
        print("Quest 3S tip:   Run 'python serve.py --https' for Wi-Fi WebXR,")
        print("                or forward via USB: adb reverse tcp:8000 tcp:8000")
        print("                and open http://localhost:8000 in Quest Browser.")
    print("Press Ctrl+C to stop.\n")

    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        print("\nServer stopped.")


if __name__ == "__main__":
    main()
