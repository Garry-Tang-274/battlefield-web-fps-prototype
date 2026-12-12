"""Fetch just the individual CC0 VSCO Community Edition notes used by Northbound."""
import json
import subprocess
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.parse import quote

HERE = Path(__file__).resolve().parent
CACHE = HERE.parents[1] / ".artwork" / "orchestra"
LIB = json.loads((HERE / "orchestra.json").read_text(encoding="utf-8"))
REV = "440300901dfe9275fd84e0b7763af1f8443ae62e"
SOURCE = f"https://raw.githubusercontent.com/sgossner/VSCO-2-CE/{REV}/"


def fetch(name):
    path = (CACHE / name).resolve()
    if not path.is_relative_to(CACHE.resolve()):
        raise ValueError(name)
    if path.is_file():
        return
    data = subprocess.run(
        ["curl", "--fail", "--location", "--silent", "--show-error", "--max-time", "70",
         "--retry", "3", "--retry-all-errors", SOURCE + quote(name)],
        check=True, stdout=subprocess.PIPE
    ).stdout
    if not data.startswith(b"RIFF") or data[8:12] != b"WAVE" or int.from_bytes(data[4:8], "little") + 8 > len(data):
        raise ValueError("Expected WAV: " + name)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(data)


if __name__ == "__main__":
    paths = sorted({item for section in LIB.values() for item in section.values()})
    with ThreadPoolExecutor(max_workers=5) as pool:
        for i, _ in enumerate(pool.map(fetch, paths), 1):
            if i % 10 == 0 or i == len(paths):
                print(f"{i}/{len(paths)}")
