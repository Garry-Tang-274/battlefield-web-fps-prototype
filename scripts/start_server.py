"""启动双语本地服务器。 / Start a bilingual local server."""
from __future__ import annotations

import http.server
import socket
import threading
import webbrowser
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


class GameServer(http.server.ThreadingHTTPServer):
    # The first frame pulls many ES modules and models at once. Older
    # Python builds default to a backlog of five, below Chrome's six sockets.
    request_queue_size = 128


class GameHandler(http.server.SimpleHTTPRequestHandler):
    """Always revalidate development files after an update."""

    protocol_version = "HTTP/1.1"
    extensions_map = {
        **http.server.SimpleHTTPRequestHandler.extensions_map,
        ".js": "text/javascript",
        ".glb": "model/gltf-binary",
        ".ogg": "audio/ogg",
        ".webp": "image/webp",
    }

    def end_headers(self) -> None:
        self.send_header("Cache-Control", "no-cache, must-revalidate")
        super().end_headers()


def find_port(start: int = 8000, end: int = 8100) -> int:
    """寻找可用端口。 / Find an available port."""
    for port in range(start, end + 1):
        with socket.socket() as sock:
            try:
                sock.bind(("127.0.0.1", port))
            except OSError:
                continue
            return port
    raise RuntimeError("未找到可用端口。 / No available port was found.")


def main() -> None:
    """运行服务器并打开浏览器。 / Run the server and open the browser."""
    port = find_port()
    handler = lambda *args, **kwargs: GameHandler(  # noqa: E731
        *args, directory=str(ROOT), **kwargs
    )
    url = f"http://127.0.0.1:{port}/"
    print(f"游戏地址 / Game URL: {url}")
    print("按 Ctrl+C 停止服务器。 / Press Ctrl+C to stop the server.")
    with GameServer(("127.0.0.1", port), handler) as server:
        threading.Timer(0.7, lambda: webbrowser.open(url)).start()
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            print("\n服务器已停止。 / Server stopped.")


if __name__ == "__main__":
    main()
