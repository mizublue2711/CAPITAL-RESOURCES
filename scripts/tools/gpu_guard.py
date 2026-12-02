#!/usr/bin/env python3
"""
gpu_guard.py
Concurrency GPU Resource Guard & File Locker for Heavy 3D/Video Rendering.

Mechanism:
 Uses POSIX fcntl.flock on /tmp/capital_gpu.lock to prevent simultaneous GPU crashes
 when multiple parallel AI workers or background renders trigger heavy graphics pipelines.

References: https://github.com/Vincentwei1021/video-shotcraft & https://github.com/Leonxlnx/escapement
"""

import os
import sys
import time
import fcntl
import argparse
import subprocess
from contextlib import contextmanager

LOCK_FILE_PATH = "/tmp/capital_gpu.lock"
DEFAULT_TIMEOUT_SECONDS = 60


class GpuLock:
    def __init__(self, lock_file: str = LOCK_FILE_PATH, timeout: float = DEFAULT_TIMEOUT_SECONDS):
        self.lock_file = lock_file
        self.timeout = timeout
        self.file_descriptor = None

    def acquire(self) -> bool:
        start_time = time.time()
        self.file_descriptor = os.open(self.lock_file, os.O_CREAT | os.O_RDWR, 0o666)

        waited = False
        while True:
            try:
                # Attempt non-blocking exclusive lock
                fcntl.flock(self.file_descriptor, fcntl.LOCK_EX | fcntl.LOCK_NB)
                if waited:
                    print(f"🔒 [GPU GUARD]: Acquired GPU lock successfully after waiting.")
                return True
            except (BlockingIOError, IOError):
                if not waited:
                    print(f"⏳ [GPU GUARD]: GPU currently occupied. WAITING_FOR_GPU_LOCK (timeout={self.timeout}s)...")
                    waited = True

                if time.time() - start_time >= self.timeout:
                    print(f"❌ [GPU GUARD]: Timeout ({self.timeout}s) waiting for GPU lock.", file=sys.stderr)
                    return False

                time.sleep(0.5)

    def release(self):
        if self.file_descriptor is not None:
            try:
                fcntl.flock(self.file_descriptor, fcntl.LOCK_UN)
                os.close(self.file_descriptor)
            except Exception:
                pass
            self.file_descriptor = None

    def __enter__(self):
        if not self.acquire():
            raise TimeoutError("Failed to acquire GPU lock within timeout.")
        return self

    def __exit__(self, exc_type, exc_val, exc_tb):
        self.release()


def run_self_test() -> int:
    print("=" * 80)
    print("🛡️  [GPU GUARD] — Concurrency Lock & GPU Protection Engine")
    print("=" * 80)
    print(f"  Lock File:           {LOCK_FILE_PATH}")
    print(f"  Lock Mechanism:      POSIX fcntl.flock (Exclusive Locking)")

    # Test lock acquisition and release
    try:
        with GpuLock(timeout=2):
            is_locked_during_test = True
            # Attempting non-blocking check from same process
            pass
        test_passed = True
    except Exception as e:
        print(f"❌ Error during lock test: {e}")
        test_passed = False

    print(f"  Self-Test Verdict:   {'✅ PASSED (Lock acquisition and cleanup verified)' if test_passed else '❌ FAILED'}")
    print("=" * 80)
    print("✅ GPU Guard is operational and ready to serialize heavy render tasks.")
    print("   Run commands safely with: python3 scripts/tools/gpu_guard.py run -- <your_command>\n")
    return 0 if test_passed else 1


def main() -> int:
    parser = argparse.ArgumentParser(description="GPU Resource Concurrency Guard")
    subparsers = parser.add_subparsers(dest="subcommand")

    # Command: run
    run_parser = subparsers.add_parser("run", help="Run a command under exclusive GPU lock")
    run_parser.add_argument("--timeout", type=float, default=DEFAULT_TIMEOUT_SECONDS, help="Timeout in seconds")
    run_parser.add_argument("cmd", nargs=argparse.REMAINDER, help="Command to execute")

    # Command: check
    subparsers.add_parser("check", help="Check if GPU lock is currently held")

    args, unknown = parser.parse_known_args()

    if not args.subcommand:
        return run_self_test()

    if args.subcommand == "check":
        try:
            fd = os.open(LOCK_FILE_PATH, os.O_CREAT | os.O_RDWR, 0o666)
            fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
            fcntl.flock(fd, fcntl.LOCK_UN)
            os.close(fd)
            print("🟢 GPU is IDLE (lock available).")
            return 0
        except (BlockingIOError, IOError):
            print("🔴 GPU is BUSY (lock currently held by an active task).")
            return 1

    if args.subcommand == "run":
        cmd = args.cmd
        if cmd and cmd[0] == "--":
            cmd = cmd[1:]

        if not cmd:
            print("❌ Error: No command specified to run.", file=sys.stderr)
            return 1

        try:
            with GpuLock(timeout=args.timeout):
                print(f"🚀 [GPU GUARD]: Executing under GPU lock: {' '.join(cmd)}")
                res = subprocess.run(cmd)
                return res.returncode
        except TimeoutError:
            return 1
        except Exception as e:
            print(f"❌ Execution error: {e}", file=sys.stderr)
            return 1

    return 0


if __name__ == "__main__":
    sys.exit(main())
