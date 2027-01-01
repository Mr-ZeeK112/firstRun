"""Verify a prepared dataset against the packaged command line and its recorded reports."""

import json, sys, tempfile, subprocess
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor

root = Path(__file__).resolve().parent.parent


def verify(item):
    filename = item["repo"].replace("/", "--") + ".json"
    files = json.loads((Path(sys.argv[1]) / filename).read_text())
    with tempfile.TemporaryDirectory() as scratch:
        for name, value in files.items():
            path = (Path(scratch) / name).resolve()
            assert path.is_relative_to(Path(scratch).resolve())
            path.parent.mkdir(exist_ok=True, parents=True)
            path.write_text(value if isinstance(value, str) else "")
        proc = subprocess.run(
            ["node", str(root / "src/cli.js"), scratch, "--json"],
            text=True,
            capture_output=True,
            timeout=20,
        )
        report = json.loads(proc.stdout)
        assert proc.returncode == {"errors": 1, "unassessed": 3, "evidence": 3}.get(
            report["status"], 0
        ), filename
        assert report == item["original"], filename
        return True


data = json.loads((root / "benchmark/results.json").read_text())
with ThreadPoolExecutor(4) as pool:
    print(sum(pool.map(verify, data)), "command-line reports matched")
