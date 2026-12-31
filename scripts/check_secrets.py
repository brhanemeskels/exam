#!/usr/bin/env python3
"""Offline release guard. Run: python scripts/check_secrets.py
Use --staged in a pre-commit hook to examine the index. Reports paths and
categories only, never the matched value. Heuristic, not a security guarantee.
"""
import argparse
import pathlib
import re
import subprocess
import sys

PATTERNS = {
    "Telegram bot token": rb"\b\d{8,12}:[A-Za-z0-9_-]{30,50}\b",
    "GitHub token": rb"\b(?:gh[pousr]_[A-Za-z0-9]{30,255}|github_pat_[A-Za-z0-9_]{40,255})\b",
    "private key": rb"-----BEGIN (?:RSA |EC |OPENSSH |DSA |ENCRYPTED |PGP )?PRIVATE KEY(?: BLOCK)?-----",
    "AWS access key": rb"\b(?:AKIA|ASIA)[A-Z0-9]{16}\b",
    "OpenAI-style secret key": rb"\bsk-(?:proj-|svcacct-)?[A-Za-z0-9_-]{28,200}\b",
    "Google API key": rb"\bAIza[A-Za-z0-9_-]{35}\b",
    "Slack token": rb"\bxox[baprs]-[A-Za-z0-9-]{20,100}\b",
    "Stripe live key": rb"\b(?:sk|rk)_live_[A-Za-z0-9]{20,100}\b",
    "credential in URL": rb"https?://[^/\s:@]+:[^/\s@]{6,100}@[^/\s]+",
    "possible hardcoded credential": rb"""\b(?:api[_-]?key|api[_-]?token|access[_-]?token|client[_-]?secret|bot[_-]?token|password)\s*[:=]\s*["'][A-Za-z0-9_./+@=-]{16,200}["']""",
}
COMPILED = {name: re.compile(pattern, re.I if name == "possible hardcoded credential" else 0) for name, pattern in PATTERNS.items()}


def sensitive_path(path):
    name = pathlib.PurePosixPath(path).name.lower()
    return ((name == ".env" or name.startswith(".env.")) and name != ".env.example"
            or name.startswith(".dev.vars")
            or name.endswith((".pem", ".key", ".p12", ".pfx"))
            or name in {"credentials.json", "secrets.json"}
            or name.startswith(("service-account", "secrets.local"))
            or "-study-backup" in name and name.endswith(".json"))


def inspect(path, data):
    found = ["sensitive filename"] if sensitive_path(path) else []
    found.extend(name for name, regex in COMPILED.items() if regex.search(data))
    return found


def run():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--staged", action="store_true", help="read staged index contents")
    parser.add_argument("--directory", type=pathlib.Path, help="scan a source export without a Git checkout")
    args = parser.parse_args()
    if args.directory and args.staged:
        parser.error("--directory and --staged cannot be combined")
    if args.directory:
        root = args.directory.resolve()
        files = [p.relative_to(root).as_posix() for p in root.rglob("*") if p.is_file() and not p.is_symlink()
                 and not any(part in {".git", "__pycache__", "node_modules"} for part in p.relative_to(root).parts)]
    else:
        root = pathlib.Path(subprocess.check_output(["git", "rev-parse", "--show-toplevel"], text=True).strip())
        files = [x.decode("utf-8", errors="surrogateescape") for x in subprocess.check_output(["git", "ls-files", "-z"], cwd=root).split(b"\0") if x]
    flagged, checked, unreadable = 0, 0, 0
    for path in sorted(set(files)):
        try:
            p = root / path
            if args.staged:
                data = subprocess.check_output(["git", "show", ":" + path], cwd=root, stderr=subprocess.DEVNULL)
            elif p.is_symlink():
                print("REVIEW",path,"symlink not scanned")
                unreadable += 1
                continue
            else:
                data = p.read_bytes()
            checked += 1
            for category in inspect(path, data):
                print("REVIEW", path, category)
                flagged += 1
        except (OSError, subprocess.CalledProcessError):
            print("REVIEW", path, "could not read")
            unreadable += 1
    print(f"Scanned {checked} files; {flagged} findings; {unreadable} unreadable.")
    return int(bool(flagged or unreadable))


if __name__ == "__main__":
    sys.exit(run())
