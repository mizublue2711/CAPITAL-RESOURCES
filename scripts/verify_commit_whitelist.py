#!/usr/bin/env python3
"""Reject staged paths outside the approved repository-root whitelist."""

import os
import subprocess
import sys
from pathlib import PurePosixPath

ALLOWED_ROOT_DIRS = {
    "config",
    "registry",
    "scripts",
    "staging_inbox",
    "docs",
    ".husky",
    ".github",
}

# Approved subdirectories under scripts/
ALLOWED_SCRIPTS_SUBDIRS = {
    "tools",
}

ALLOWED_ROOT_FILES = {
    "TREE.txt",
    "STATE.json",
    "AGENT.md",
    "Walkthrough.md",
    "master-registry.json",
    "harvest-report.json",
    "package.json",
    "package-lock.json",
    "tsconfig.json",
    ".gitignore",
    ".gitattributes",
    "README.md",
    "LICENSE",
    "read me.md",
}


def get_staged_files() -> list[str]:
    result = subprocess.run(
        ["git", "diff", "--cached", "--name-only", "-z"],
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        check=True,
    )
    return [
        os.fsdecode(path)
        for path in result.stdout.split(b"\0")
        if path
    ]


def main() -> int:
    try:
        staged_files = get_staged_files()
    except subprocess.CalledProcessError as error:
        message = error.stderr.decode(errors="replace").strip()
        print(f"Unable to inspect staged files: {message or error}", file=sys.stderr)
        return 2

    violations = []
    for file_path in staged_files:
        parts = PurePosixPath(file_path).parts
        if not parts:
            continue

        root_entry = parts[0]
        if len(parts) == 1:
            if root_entry not in ALLOWED_ROOT_FILES:
                violations.append(
                    f"  - Disallowed root file: '{root_entry}' (not in the root-file whitelist)"
                )
        elif root_entry not in ALLOWED_ROOT_DIRS:
            violations.append(
                f"  - Disallowed root directory: '{root_entry}/' "
                f"(staged path: '{file_path}')"
            )

    if violations:
        print("\n" + "=" * 80)
        print("COMMIT BLOCKED: staged paths violate the repository whitelist.")
        print("=" * 80)
        print("Disallowed staged paths:\n")
        print("\n".join(violations))
        print("\nMove the files into an approved directory or update the whitelist.")
        print("=" * 80 + "\n")
        return 1

    print("🛡️ [GUARDRAIL CHECK PASSED]: Toàn bộ file staged đều khớp Whitelist SSOT.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
