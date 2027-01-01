"""Merge reviewed run records without converting a skipped test or an exit code into readiness."""

import json, sys, re
from pathlib import Path

data = json.loads(Path("benchmark/results.json").read_text())
prior = json.loads(Path("benchmark/baseline.json").read_text())
notes = {
    1: "The application expects BASE_URL and other local settings. No credentials were supplied.",
    2: "The start script calls Nx, which was absent from the production dependencies.",
    3: "The server tried to listen on port 5000. The sandbox blocks sockets.",
    4: "The server process exceeded 12 seconds. No service readiness was verified.",
    5: "The process exited with code 0. The sandbox blocks listening sockets, so the server remains unconfirmed.",
    6: "The SQLite native binding was absent. Automatic installation scripts were disabled.",
    7: "The start script needs cross-env, which was absent from the production dependencies.",
    8: "The server could not find the built frontend in dist/index.html.",
    9: "PM2 could not connect to its local socket. The attempt timed out.",
    11: "The help command tried to inspect network interfaces. The isolated environment blocked it.",
    29: "Installed with npm ci and loaded the TypeScript source with tsx.",
    36: "Installed the core package from pkgs/core and used a TypeScript loader for its declared entry.",
    44: "Built using the archive date and package version. Loaded jQuery with a simulated document in jsdom.",
    48: "Installed and imported the generated build/esm package.",
    57: "Used Python 3.13. The contributor guide references a missing requirements/dev.txt file.",
    65: "Alternate installation. Used released poetry-core in place of the Git dependency. The original Git dependency was not verified.",
    74: "Used the supported pure Python build without optional compiled extensions.",
    91: "Installed the optional CLI dependencies.",
    93: "Generated locale data from both checksum-verified CLDR 49 archives before installation.",
}
rows = []
for i, item in enumerate(data):
    row = json.loads((Path(sys.argv[1]) / str(i)).read_text())
    assert (
        row["repo"] == item["repo"] == prior[i]["repo"]
        and row["sha"] == item["sha"] == prior[i]["sha"]
    )
    assert row["install"] == "passed" and row["startup"] in (
        "passed",
        "failed",
        "timed out",
        "unconfirmed",
    )
    assert len(row["stages"]) >= 2 and row["stages"][-2]["exit"] == 0
    assert (row["stages"][-1]["exit"] == 0) == (
        row["startup"] in ("passed", "unconfirmed")
    )
    row["previouslyUnassessed"] = prior[i]["localChecked"] == 0
    row["note"] = notes.get(i, "")
    if not row["note"]:
        row["note"] = (
            (
                "The installed command opened with --help."
                if row["mode"] == "cli"
                else "The installed library loaded successfully."
            )
            if row["startup"] == "passed"
            else "Launch incomplete. Review the recorded exit status."
        )
    if row.get("snapshotVersion"):
        row[
            "note"
        ] += " Version metadata used the archive commit because Git tags were absent."
    if row.get("build") and all(r["exit"] == 0 for r in row["stages"][:-2]):
        row["note"] += " Built before installation."
    rows.append(row)
Path(sys.argv[2]).write_text(json.dumps(rows, indent=2) + "\n")
