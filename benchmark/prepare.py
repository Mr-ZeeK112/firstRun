"""Verify source revisions, then copy regular files only. Never follow archive links."""

import argparse, json, tarfile, re, subprocess, shutil
from pathlib import Path

parser = argparse.ArgumentParser()
parser.add_argument("cache", type=Path)
parser.add_argument("destination", type=Path)
parser.add_argument("--download", action="store_true")
args = parser.parse_args()
args.cache.mkdir(parents=True, exist_ok=True)
args.destination.mkdir(parents=True, exist_ok=True)
projects = json.loads(Path(__file__).with_name("projects.json").read_text())
for i, project in enumerate(projects):
    name, sha = project["repo"], project["sha"]
    if not re.fullmatch(r"[\w-]+/[\w.-]+", name) or not re.fullmatch(
        r"[0-9a-f]{40}", sha
    ):
        raise ValueError()
    file = args.cache / (name.replace("/", "--") + ".tgz")
    if not file.exists() and args.download:
        url = "https://codeload.github.com/" + name + "/tar.gz/" + sha
        subprocess.run(
            [
                "curl",
                "-fsSL",
                "--retry",
                "2",
                "--max-time",
                "100",
                "--max-filesize",
                "80000000",
                url,
                "-o",
                str(file),
            ],
            check=True,
        )
    folder = args.destination / str(i)
    with tarfile.open(file) as bundle:
        if bundle.pax_headers.get("comment") != sha:
            raise ValueError("Wrong revision for " + name)
        folder.mkdir()
        size = 0
        for count, m in enumerate(bundle):
            path = m.name.partition("/")[2]
            if not m.isfile() or not path:
                continue
            size += m.size
            if count > 50000 or size > 200 * 1024**2:
                raise ValueError("Source tree too large")
            dest = folder / path
            if ".." in Path(path).parts or not dest.resolve().is_relative_to(
                folder.resolve()
            ):
                raise ValueError("Unexpected archive path")
            dest.parent.mkdir(exist_ok=True, parents=True)
            with dest.open("xb") as out:
                shutil.copyfileobj(bundle.extractfile(m), out)
            if m.mode & 0o111:
                dest.chmod(0o755)
    print(i, name, sha)
