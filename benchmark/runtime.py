import sys, subprocess, json, shutil, concurrent.futures
from pathlib import Path

# This is a maintainer benchmark. Review the pinned projects and inputs first.
root = Path(__file__).resolve().parent.parent
if Path.cwd() != root:
    sys.exit("Run from the FirstRun project directory.")
if len(sys.argv) < 2 or sys.argv[1] != "--run-reviewed":
    sys.exit(
        "See benchmark/README.md for preparation. Use --run-reviewed for local code execution."
    )

trees = Path("../trees").resolve()
cache = Path("../prep4/npmcache/_cacache").resolve()
wheels = Path("../wheel4").resolve()
results = Path("../runs4")
results.mkdir(exist_ok=True)
projects = json.load(open("benchmark/projects.json"))


def run(i):
    p = trees / str(i)
    py = i >= 50
    if i == 36:
        p = p / "pkgs/core"
    if py:
        entry = "requests flask click jinja2 werkzeug itsdangerous markupsafe quart httpx starlette uvicorn fastapi typer pydantic pydantic_settings poetry black pytest pytest_cov pytest_asyncio tox trio anyio urllib3 aiohttp boto3 piptools pip build wheel virtualenv packaging sample twine pipx setuptools rich textual tqdm attrs decouple dotenv humanize babel flake8 isort pycodestyle mccabe pylint pygments".split()[
            i - 50
        ]
        mode = (
            "cli"
            if i
            in [
                51,
                57,
                60,
                65,
                66,
                67,
                70,
                77,
                79,
                80,
                82,
                83,
                84,
                88,
                91,
                94,
                95,
                96,
                98,
            ]
            else "import"
        )
    else:
        mode = (
            "app"
            if i in [1, 2, 3, 4, 5, 6, 7, 8, 9]
            else "cli" if i in [10, 11, 18, 19, 25, 33, 40] else "import"
        )
        entry = (
            "start"
            if mode == "app"
            else {
                10: "json-server",
                11: "serve",
                18: "marked",
                19: "prettier",
                25: "express",
                33: "nodemon",
                40: "uuid",
            }.get(i, "package")
        )
    if i == 29:
        mode, entry = "file", "index.ts"
    rev = (
        projects[i]["sha"]
        if py and i in [66, 67, 69, 70, 72, 73, 76, 80, 83, 84, 88, 89, 92, 95]
        else ""
    )
    cmd = [
        sys.executable,
        "-I",
        str(root / "src/sandbox.py"),
        str(p),
        "python" if py else "node",
        entry,
        shutil.which("node"),
        "probe",
        mode,
        str(wheels if py else cache),
        rev,
    ]
    cmd.append(
        {
            57: "py313",
            65: "offline-core",
            74: "no-extensions",
            91: "extras-cli",
            93: "import-cldr",
            29: "tsx",
            36: "ts-loader",
            44: "archive-date",
        }.get(i, "")
    )
    builds = {
        36: [],
        10: ["npm run build"],
        11: ["npm run compile"],
        16: ["./node_modules/.bin/rollup -c"],
        17: ["./node_modules/.bin/cross-env BABEL_ENV=build node build"],
        18: ["npm run build:esbuild"],
        23: ["npm run compile"],
        26: ["npm run build", "npm run postbuild"],
        32: ["npm run build"],
        35: [
            "./node_modules/.bin/tsc --emitDeclarationOnly -p . --outDir dts",
            "./node_modules/.bin/rollup -c rollup.config.js",
        ],
        37: ["npm run build"],
        40: ["npm run build -- --no-pack"],
        44: ["npm run build -- --version 4.1.0"],
        46: ["npm run build"],
        48: ["npm run build"],
    }
    if i in builds:
        cmd.append(
            json.dumps(
                [
                    str(Path("../b4", str(i), "node_modules").resolve()),
                    [s.split() for s in builds[i]],
                ]
            )
        )
    a = subprocess.run(cmd, capture_output=True, text=True, timeout=200)
    r = json.loads(a.stdout)
    if i == 36:
        r["subdirectory"] = "pkgs/core"
    if i == 48:
        r["installDirectory"] = "build/esm"
    for stage in r.get("stages", []):
        if "detail" in stage:
            import re

            stage["detail"] = re.sub(r"\x1b\[[0-9;]*m", "", stage["detail"])[:350]

    (results / str(i)).write_text(json.dumps({**projects[i], **r}, indent=2))
    print(
        i,
        [s.get("detail", "")[:120] for s in r.get("stages", [])[:-2]],
        r["install"],
        r["startup"],
        str(r.get("stages", [{}])[-1].get("detail", ""))[:105],
        flush=True,
    )


with concurrent.futures.ThreadPoolExecutor(5) as pool:
    list(pool.map(run, map(int, sys.argv[2:]) if len(sys.argv) > 2 else range(100)))
