"""Optional network preparation. Run only in a clean, dedicated benchmark workspace."""

import concurrent.futures, sys, hashlib, json, subprocess, re
from urllib.request import urlopen
from pathlib import Path
from urllib.parse import urlparse

if sys.argv[1:] != ["--download"] or not Path("benchmark/inputs.json").is_file():
    sys.exit(
        "Run python3 benchmark/provision.py --download from the FirstRun directory."
    )
parent = Path("..").resolve()
for path in ["prep4", "b4", "wheel4", "helmet-cache"]:
    (parent / path).mkdir()
inputs = json.loads(Path("benchmark/inputs.json").read_text())


def get(name):
    if not re.fullmatch(r"[a-zA-Z0-9_+.-]+\.whl", name):
        raise ValueError(name)
    pkg, version = name.split("-")[:2]
    with urlopen(f"https://pypi.org/pypi/{pkg}/{version}/json", timeout=45) as f:
        url = next(u["url"] for u in json.load(f)["urls"] if u["filename"] == name)
    if (
        urlparse(url).scheme != "https"
        or urlparse(url).hostname != "files.pythonhosted.org"
    ):
        raise ValueError()
    with urlopen(url, timeout=90) as response:
        data = response.read(80000000)
    if hashlib.sha256(data).hexdigest() != inputs["wheels"][name]:
        raise ValueError(name)
    (parent / "wheel4" / name).write_bytes(data)


def npm(path):
    if not re.fullmatch(r"(prep4|b4)/\d+", path):
        raise ValueError()
    dest = parent / path
    dest.mkdir()
    deps = inputs["dependencies"][path]
    for name, v in deps.items():
        if not re.fullmatch(r"(?:@[\w.-]+/)?[\w.-]+", name) or not re.fullmatch(
            r"\d[\w.+-]*", v
        ):
            raise ValueError()
    (dest / "package.json").write_text(
        json.dumps({"private": True, "dependencies": deps})
    )
    subprocess.run(
        ["npm", "install", "--legacy-peer-deps", "--prefer-offline", *options],
        cwd=dest,
        check=True,
    )


options = [
    "--no-audit",
    "--no-fund",
    "--ignore-scripts",
    "--cache",
    str(parent / "prep4/npmcache"),
]
with concurrent.futures.ThreadPoolExecutor(4) as pool:
    list(pool.map(get, inputs["wheels"]))
    list(pool.map(npm, inputs["dependencies"]))
for file in ["package.json", "package-lock.json"]:
    (parent / "helmet-cache" / file).write_bytes(
        (parent / "trees/29" / file).read_bytes()
    )
subprocess.run(["npm", "ci", *options], cwd=parent / "helmet-cache", check=True)
for name, digest in inputs["cldr"].items():
    if name not in ("cldr-common-49.zip", "cldr-exemplars-delta-49.zip"):
        raise ValueError()
    with urlopen("https://unicode.org/Public/cldr/49/" + name, timeout=100) as stream:
        data = stream.read(100000000)
    if hashlib.sha512(data).hexdigest() != digest:
        raise ValueError(name)
    (parent / "trees/93/cldr" / name).write_bytes(data)
