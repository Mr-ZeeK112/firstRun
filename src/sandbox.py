"""Offline Linux runner for explicitly selected, trusted local projects."""

import os, sys, json, shutil, subprocess, tempfile, resource, ctypes, errno, re
from pathlib import Path


def filter_fd(stream):
    # Deny creation of network sockets, including local services, in both stages.
    sc = ctypes.CDLL("libseccomp.so.2")
    sc.seccomp_init.restype = ctypes.c_void_p
    ctx = ctypes.c_void_p(sc.seccomp_init(0x7FFF0000))
    if not ctx:
        raise RuntimeError("seccomp unavailable")
    for name in (
        b"socket",
        b"connect",
        b"bind",
        b"listen",
        b"accept",
        b"accept4",
        b"io_uring_setup",
        b"ptrace",
    ):
        number = sc.seccomp_syscall_resolve_name(name)
        if number < 0 or sc.seccomp_rule_add(ctx, 0x50000 | errno.EPERM, number, 0):
            raise RuntimeError("Cannot restrict network")
    if sc.seccomp_export_bpf(ctx, stream.fileno()):
        raise RuntimeError("Cannot export filter")
    sc.seccomp_release(ctx)
    stream.seek(0)
    return stream.fileno()


def limits():
    for key, cap in [
        (resource.RLIMIT_CPU, 45),
        (resource.RLIMIT_FSIZE, 100 * 1024 * 1024),
        (resource.RLIMIT_NPROC, 256),
        (resource.RLIMIT_NOFILE, 512),
        (resource.RLIMIT_CORE, 0),
    ]:
        _, hard = resource.getrlimit(key)
        resource.setrlimit(key, (cap if hard == -1 else min(cap, hard), hard))


def run():
    root = Path(sys.argv[1]).resolve()
    lang, entry, node = sys.argv[2:5]
    probe = sys.argv[5] == "probe"
    if probe:
        mode, cache, snapshot = sys.argv[6:9]
        profile = sys.argv[9] if len(sys.argv) > 9 else ""
        if profile not in (
            "",
            "py313",
            "no-extensions",
            "extras-cli",
            "import-cldr",
            "offline-core",
            "tsx",
            "ts-loader",
            "archive-date",
        ):
            raise ValueError()
        if mode not in ("import", "cli", "app", "file") or (
            lang == "python" and mode in ("app", "file")
        ):
            raise ValueError("Invalid launch mode")
        if not entry or (
            lang == "python"
            and mode == "import"
            and not re.fullmatch(r"[a-zA-Z_]\w*(?:\.\w+)*", entry)
        ):
            raise ValueError("Invalid name")
    if lang not in ("node", "python") or not shutil.which("bwrap"):
        raise RuntimeError("Missing runtime")
    if entry and not re.fullmatch(r"[A-Za-z0-9_][A-Za-z0-9_.-]{0,100}", entry):
        raise ValueError()
    with tempfile.TemporaryDirectory() as d, tempfile.TemporaryFile() as filt:
        temp = Path(d)
        work = temp / "work"
        total = count = 0
        for here, dirs, names in os.walk(root):
            dirs[:] = [
                n
                for n in dirs
                if not n.startswith(".")
                and n not in ("node_modules", "__pycache__", "venv")
                and not (Path(here) / n).is_symlink()
            ]
            dest = work / Path(here).relative_to(root)
            dest.mkdir(parents=True, exist_ok=True)
            for name in names:
                path = Path(here) / name
                if (
                    (
                        name.startswith(".")
                        and not (
                            probe
                            and name in (".babelrc.js", ".babelrc.cjs", ".babelrc")
                        )
                    )
                    or name.endswith((".key", ".pem"))
                    or path.is_symlink()
                    or not path.is_file()
                ):
                    continue
                total += path.stat().st_size
                count += 1
                if total > 100 * 1024**2 or count > 15000:
                    raise ValueError("Input too large")
                shutil.copy(path, dest / name)
        fd = filter_fd(filt)
        cmd = [
            "bwrap",
            "--unshare-user",
            "--unshare-pid",
            "--unshare-ipc",
            "--unshare-uts",
            "--cap-drop",
            "ALL",
            "--new-session",
            "--die-with-parent",
            "--clearenv",
            "--proc",
            "/proc",
            "--dev",
            "/dev",
            "--size",
            "134217728",
            "--tmpfs",
            "/tmp",
            "--bind",
            str(work),
            "/work",
            "--seccomp",
            str(fd),
        ]
        for path in ["/usr", "/bin", "/lib", "/lib64"]:
            if Path(path).exists():
                cmd += ["--ro-bind", path, path]
        for prefix in set([str(Path(node).resolve().parent.parent), sys.base_prefix]):
            if not prefix.startswith("/usr/") and prefix != "/usr":
                if prefix in ("/", "/home", "/opt", "/tmp") or root.is_relative_to(
                    prefix
                ):
                    raise RuntimeError()
                cmd += ["--ro-bind", prefix, prefix]
        for key, value in {
            "HOME": "/tmp",
            "PATH": str(Path(node).parent)
            + ":"
            + str(Path(sys.executable).parent)
            + ":/usr/bin:/bin",
            "CI": "true",
            "PYTHONPATH": "/work/deps",
            "PIP_NO_INDEX": "1",
            "PIP_CONFIG_FILE": "/dev/null",
            "npm_config_offline": "true",
            "npm_config_ignore_scripts": "true",
            "NODE_OPTIONS": "--max-old-space-size=384",
        }.items():
            cmd += ["--setenv", key, value]
        if probe:
            # Install a source package into a clean consumer directory.
            consumer = temp / "consumer"
            consumer.mkdir()
            cmd += [
                "--bind",
                str(consumer),
                "/consumer",
                "--setenv",
                "PYTHONPATH",
                "/consumer/deps",
                "--setenv",
                "PYTHONNOUSERSITE",
                "1",
                "--setenv",
                "PIP_DISABLE_PIP_VERSION_CHECK",
                "1",
                "--setenv",
                "PIP_FIND_LINKS",
                "/wheels",
                "--dir",
                "/wheels",
                "--setenv",
                "npm_config_cache",
                "/tmp/npm",
                "--setenv",
                "npm_config_legacy_peer_deps",
                "true",
            ]
            if cache:
                folder = Path(cache).resolve(strict=True)
                if (
                    not folder.is_dir()
                    or folder == Path("/")
                    or root.is_relative_to(folder)
                ):
                    raise ValueError("Invalid cache")
                dest = "/wheels" if lang == "python" else "/tmp/npm/_cacache"
                if lang == "node":
                    # npm also writes cache metadata in offline mode. Use a disposable copy.
                    if folder.name != "_cacache":
                        raise ValueError("Expected npm _cacache directory")
                    if profile == "tsx" or json.loads(
                        (work / "package.json").read_text()
                    ).get("dependencies"):
                        shutil.copytree(folder, temp / "cache", symlinks=True)
                        cmd += ["--bind", str(temp / "cache"), dest]
                else:
                    wheel_dir = temp / "wheels"
                    wheel_dir.mkdir()
                    for wheel in folder.glob("*.whl"):
                        if wheel.is_file() and not wheel.is_symlink():
                            shutil.copyfile(wheel, wheel_dir / wheel.name)
                    cmd += ["--ro-bind", str(wheel_dir), dest]
            if snapshot:
                if not re.fullmatch(r"[0-9a-f]{40}", snapshot):
                    raise ValueError("Invalid revision")
                cmd += [
                    "--setenv",
                    "SETUPTOOLS_SCM_PRETEND_VERSION",
                    "0.0.0+g" + snapshot[:12],
                ]
            if profile == "archive-date":
                cmd += ["--setenv", "RELEASE_DATE", "2026-12-08T03:50:00Z"]
            if profile == "no-extensions":
                cmd += ["--setenv", "AIOHTTP_NO_EXTENSIONS", "1"]
        builds = []
        if probe and len(sys.argv) > 10:
            modules, commands = json.loads(sys.argv[10])
            if (
                lang != "node"
                or Path(modules).name != "node_modules"
                or not Path(modules).is_dir()
            ):
                raise ValueError()
            shutil.copytree(modules, work / "node_modules", symlinks=True)
            for args in commands:
                if not args or args[0] not in (
                    "npm",
                    "node",
                    "./node_modules/.bin/rollup",
                    "./node_modules/.bin/tsc",
                    "./node_modules/.bin/cross-env",
                ):
                    raise ValueError()
                builds.append(args)
        history = []

        def stage(args, timeout, directory="/work"):
            filt.seek(0)
            with tempfile.TemporaryFile() as log:
                try:
                    proc = subprocess.run(
                        cmd + ["--chdir", directory, "--"] + args,
                        pass_fds=(fd,),
                        stdin=subprocess.DEVNULL,
                        stdout=log,
                        stderr=log,
                        timeout=timeout,
                        preexec_fn=limits,
                        cwd="/",
                    )
                    result = "passed" if proc.returncode == 0 else "failed"
                    record = {"exit": proc.returncode}
                except subprocess.TimeoutExpired:
                    record = {"exit": None}
                    result = "timed out"
                if result != "passed":
                    log.seek(max(0, log.tell() - 10000))
                    text = log.read().decode(errors="replace")
                    lines = [
                        s.strip()
                        for s in text.splitlines()
                        if re.search(
                            r"Error:|^ERROR:|^npm error |failed|^error:|ERR_|^bwrap:",
                            s,
                            re.I,
                        )
                    ]
                    record["detail"] = " ".join(lines or text.splitlines()[-3:])[:600]
                history.append(record)
                return result

        if stage(["/bin/true"], 8) != "passed":
            raise RuntimeError("Sandbox preflight failed")
        if probe:
            dest = "/consumer"
            if lang == "python":
                install = [
                    sys.executable,
                    "-m",
                    "pip",
                    "install",
                    "--target",
                    "deps",
                    "--no-index",
                    "--find-links=/wheels",
                    "--no-compile",
                    "/work",
                ]
                if profile == "extras-cli":
                    install[-1] += "[cli]"
                elif profile == "offline-core":
                    # The source requests a Git-only build of poetry-core. Record this as an alternate test.
                    import tomllib

                    reqs = tomllib.loads((work / "pyproject.toml").read_text())[
                        "project"
                    ]["dependencies"]
                    if not reqs[0].startswith("poetry-core @ git+") or any(
                        "://" in arg or arg.startswith("-") for arg in reqs[1:]
                    ):
                        raise ValueError()
                    cmd += ["--setenv", "PYTHONPATH", "/consumer/deps:/consumer/vendor"]
                    deps = stage(
                        ["vendor" if arg == "deps" else arg for arg in install[:-1]]
                        + ["poetry-core>=2", *reqs[1:]],
                        60,
                        dest,
                    )
                    install.insert(-1, "--no-deps")
                elif profile == "import-cldr":
                    stage([sys.executable, "scripts/download_import_cldr.py"], 80)
                # No global site-packages on the launch path.
                if mode == "cli":
                    launch = [sys.executable, "-S", "deps/bin/" + entry, "--help"]
                else:
                    launch = [
                        sys.executable,
                        "-S",
                        "-c",
                        "import importlib,sys,pathlib; m=importlib.import_module(sys.argv[1]); "
                        'assert pathlib.Path(m.__file__).resolve().is_relative_to(pathlib.Path("deps").resolve())',
                        entry,
                    ]
                if profile == "py313":
                    pip = next(folder.glob("pip-*.whl")).name
                    # Run the wheel with the matching interpreter, without system packages.
                    install[:3] = [
                        "/usr/bin/python3.13",
                        "-c",
                        'import sys,runpy;sys.path.insert(0,sys.argv.pop(1));runpy.run_module("pip",run_name="__main__")',
                        "/wheels/" + pip,
                    ]
                    launch[0] = "/usr/bin/python3.13"
            else:
                meta = json.loads((work / "package.json").read_text())
                name = meta.get("name", "")
                if mode == "import" and not re.fullmatch(
                    r"(?:@[a-zA-Z0-9_.-]+/)?[a-zA-Z0-9_][a-zA-Z0-9_.-]*", name
                ):
                    raise ValueError("Invalid package name")

                (consumer / "package.json").write_text('{"private":true}')
                install = [
                    "npm",
                    "install",
                    "--offline",
                    "--ignore-scripts",
                    "--no-audit",
                    "--no-fund",
                    "--install-links",
                    "--omit=dev",
                    "--legacy-peer-deps",
                    "/work",
                ]
                if mode == "import":
                    launch = [
                        node,
                        "--input-type=module",
                        "-e",
                        'const m=process.argv[1]; if (!import.meta.resolve(m).startsWith("file:///consumer/node_modules/")) throw Error("Wrong path"); await import(m)',
                        name,
                    ]
                elif mode == "cli":
                    launch = [node, "node_modules/.bin/" + entry, "--help"]
                elif mode == "file":
                    launch = [node, entry]
                else:
                    launch = ["npm", "run", entry]
            if profile == "tsx":
                dest = "/work"
                install = [
                    "npm",
                    "ci",
                    "--offline",
                    "--no-audit",
                    "--no-fund",
                    "--ignore-scripts",
                ]
                launch = [node, "--import=tsx", entry]
            for step in builds:
                if stage(step, 60) != "passed":
                    break
            if (
                builds
                and name == "highlight.js"
                and (work / "build/esm/package.json").is_file()
            ):
                install[-1] = "/work/build/esm"
            if profile == "archive-date":
                # Supply a DOM for the jQuery browser library in the benchmark.
                launch[-2] = (
                    'import {JSDOM} from "/work/node_modules/jsdom/lib/api.js"; globalThis.window=new JSDOM("").window; globalThis.document=window.document; '
                    + launch[-2]
                    + '; if (typeof (await import(m)).default !== "function") throw Error("No jQuery export")'
                )
            if profile == "ts-loader":
                launch[1:1] = ["--import", "/work/node_modules/tsx/dist/loader.mjs"]
            status = stage(install, 65, dest)
            if profile == "offline-core" and deps != "passed":
                status = "failed"
            if lang == "node" and mode in ("app", "file"):
                # Preserve the app checkout, using dependencies from the installation.
                dest = "/work"
                if (consumer / "node_modules").is_dir():
                    (consumer / "node_modules").rename(work / "node_modules")
            startup = stage(launch, 12, dest) if status == "passed" else "not run"
            if mode == "app" and startup == "passed":
                startup = "unconfirmed"
            if len(sys.argv) < 10:
                for record in history:
                    record.pop("detail", None)
            return dict(
                build=builds,
                profile=profile,
                install=status,
                startup=startup,
                tool=lang,
                mode=mode,
                entry=entry,
                isolation="Bubblewrap, offline",
                stages=history[1:],
                snapshotVersion=bool(snapshot),
            )
        if lang == "node":
            method = (
                "ci"
                if any(
                    (work / n).is_file()
                    for n in ["package-lock.json", "npm-shrinkwrap.json"]
                )
                else "install"
            )
            install = [
                "npm",
                method,
                "--offline",
                "--ignore-scripts",
                "--no-audit",
                "--no-fund",
            ]
            launch = (
                [node, entry]
                if entry.endswith((".js", ".cjs", ".mjs"))
                else ["npm", "run", entry]
            )
        else:
            install = [
                sys.executable,
                "-m",
                "pip",
                "install",
                "--target",
                "deps",
                "--no-index",
                "--find-links",
                "wheelhouse",
                "--no-build-isolation",
                "--disable-pip-version-check",
            ]
            (work / "wheelhouse").mkdir(exist_ok=True)
            install += (
                ["-r", "requirements.txt"]
                if (work / "requirements.txt").is_file()
                else ["."]
            )
            launch = [sys.executable, entry]
        if sys.argv[5:] == ["version"]:
            launch += ["--version"]
        status = stage(install, 65)
        startup = stage(launch, 12) if entry and status == "passed" else "not run"
        return {
            "install": status,
            "startup": startup,
            "isolation": "Bubblewrap, offline",
            "tool": lang,
        }


try:
    print(json.dumps(run()))
except Exception:
    print(json.dumps({"install": "unavailable", "startup": "not run"}))
