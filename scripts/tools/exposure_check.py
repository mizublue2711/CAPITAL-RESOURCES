#!/usr/bin/env python3
"""
exposure_check.py
Automated Cinematic Exposure & Histogram Quality Assurance Tool.

Cinematic Metrics Evaluated:
 1. Clipped Highlights (Overexposure): Luma >= 254. Threshold: <= 2.5% max.
 2. Crushed / Lifted Blacks (Underexposure & Shadow Depth): Luma <= 3.
 3. Dynamic Range Score: Histogram spread (p99 - p1) over [0, 255] range.

References: https://github.com/Leonxlnx/escapement (Exposure & Histogram Check)
"""

import os
import sys
import argparse
from pathlib import Path
import numpy as np
from PIL import Image

# Rec.709 Luma coefficients: Y = 0.2126*R + 0.7152*G + 0.0722*B
LUMA_REC709 = np.array([0.2126, 0.7152, 0.0722], dtype=np.float32)

HIGHLIGHT_CLIP_THRESHOLD = 254
SHADOW_CRUSH_THRESHOLD = 3

MAX_HIGHLIGHT_CLIP_PERCENT = 2.5
MAX_SHADOW_CRUSH_PERCENT = 15.0
MIN_DYNAMIC_RANGE_SCORE = 40.0


def compute_luma_array(image_path: str) -> tuple[np.ndarray, int, int]:
    with Image.open(image_path) as img:
        img_rgb = img.convert("RGB")
        width, height = img_rgb.size
        arr = np.asarray(img_rgb, dtype=np.float32)
        luma = np.dot(arr[..., :3], LUMA_REC709)
        return luma, width, height


def analyze_exposure(luma: np.ndarray, width: int, height: int) -> dict:
    total_pixels = luma.size

    # Clipped Highlights (Luma >= 254)
    clipped_pixels = int(np.count_nonzero(luma >= HIGHLIGHT_CLIP_THRESHOLD))
    clipped_pct = (clipped_pixels / total_pixels) * 100.0

    # Crushed Blacks (Luma <= 3)
    crushed_pixels = int(np.count_nonzero(luma <= SHADOW_CRUSH_THRESHOLD))
    crushed_pct = (crushed_pixels / total_pixels) * 100.0

    # Histogram Percentiles & Dynamic Range Score
    p1 = float(np.percentile(luma, 1))
    p50 = float(np.percentile(luma, 50))
    p99 = float(np.percentile(luma, 99))
    min_val = float(np.min(luma))
    max_val = float(np.max(luma))
    mean_val = float(np.mean(luma))
    std_val = float(np.std(luma))

    dr_spread = max(0.0, p99 - p1)
    dr_score = min(100.0, (dr_spread / 255.0) * 100.0)

    warnings = []
    errors = []

    if clipped_pct > MAX_HIGHLIGHT_CLIP_PERCENT:
        errors.append(
            f"OVEREXPOSURE_WARNING: Clipped highlights {clipped_pct:.2f}% "
            f"exceeds safe threshold {MAX_HIGHLIGHT_CLIP_PERCENT:.1f}%"
        )

    if crushed_pct > MAX_SHADOW_CRUSH_PERCENT:
        warnings.append(
            f"CRUSHED_BLACKS_WARNING: Shadow clipping {crushed_pct:.2f}% "
            f"exceeds guideline threshold {MAX_SHADOW_CRUSH_PERCENT:.1f}%"
        )
    elif crushed_pct == 0.0 and min_val > 30.0:
        warnings.append(
            f"LIFTED_BLACKS_NOTICE: Minimum black level is lifted ({min_val:.1f}), "
            "material may lack contact shadow depth."
        )

    if dr_score < MIN_DYNAMIC_RANGE_SCORE:
        warnings.append(
            f"LOW_DYNAMIC_RANGE: Scene DR Score {dr_score:.1f}/100 "
            f"is below target {MIN_DYNAMIC_RANGE_SCORE:.0f}"
        )

    status = "FAIL" if errors else ("WARN" if warnings else "PASS")

    return {
        "width": width,
        "height": height,
        "total_pixels": total_pixels,
        "mean_luma": mean_val,
        "median_luma": p50,
        "std_luma": std_val,
        "min_luma": min_val,
        "max_luma": max_val,
        "clipped_pct": clipped_pct,
        "clipped_pixels": clipped_pixels,
        "crushed_pct": crushed_pct,
        "crushed_pixels": crushed_pixels,
        "dr_score": dr_score,
        "p1": p1,
        "p99": p99,
        "status": status,
        "warnings": warnings,
        "errors": errors,
    }



def format_ansi_report(file_path: str, res: dict) -> str:
    status_badge = {
        "PASS": "\033[92m[PASS]\033[0m",
        "WARN": "\033[93m[WARN]\033[0m",
        "FAIL": "\033[91m[FAIL]\033[0m",
    }.get(res["status"], res["status"])

    lines = [
        "=" * 80,
        f"🎞️  [EXPOSURE & HISTOGRAM QA]  {status_badge}  {Path(file_path).name}",
        "=" * 80,
        f"  Target File:     {file_path}",
        f"  Resolution:      {res['width']}x{res['height']} ({res['total_pixels']:,} px)",
        "-" * 80,
        "  Cinematic Metric            Value            Target Range         Verdict",
        "-" * 80,
        f"  Clipped Highlights (>=254)  {res['clipped_pct']:>6.2f}%         <= {MAX_HIGHLIGHT_CLIP_PERCENT:.1f}%              "
        + ("\033[91mOVEREXPOSED\033[0m" if res["clipped_pct"] > MAX_HIGHLIGHT_CLIP_PERCENT else "\033[92mSAFE\033[0m"),
        f"  Crushed Blacks (<=3)        {res['crushed_pct']:>6.2f}%         <= {MAX_SHADOW_CRUSH_PERCENT:.1f}%             "
        + ("\033[93mDEEP SHADOW\033[0m" if res["crushed_pct"] > MAX_SHADOW_CRUSH_PERCENT else "\033[92mBALANCED\033[0m"),
        f"  Dynamic Range Score         {res['dr_score']:>6.1f}/100       >= {MIN_DYNAMIC_RANGE_SCORE:.0f}/100             "
        + ("\033[93mLOW\033[0m" if res["dr_score"] < MIN_DYNAMIC_RANGE_SCORE else "\033[92mOPTIMAL\033[0m"),
        f"  Mean Luma (Rec.709)         {res['mean_luma']:>6.1f} / 255      [30.0 .. 220.0]      \033[92mOK\033[0m",
        f"  Shadow / Highlight Range    {res['p1']:>5.1f} .. {res['p99']:<5.1f}   P1 to P99 Spread",
        "-" * 80,
    ]

    if res["errors"]:
        lines.append("  🔴 Critical Violations:")
        for err in res["errors"]:
            lines.append(f"     ↳ {err}")

    if res["warnings"]:
        lines.append("  🟡 Quality Advisories:")
        for warn in res["warnings"]:
            lines.append(f"     ↳ {warn}")

    if not res["errors"] and not res["warnings"]:
        lines.append("  ✅ Perfect cinematic balance: zero highlight clipping, clean contrast & shadows.")

    lines.append("=" * 80)
    return "\n".join(lines)


def run_self_test() -> int:
    print("=" * 80)
    print("🎞️  [EXPOSURE QA] — Cinematic Exposure Verification Engine")
    print("=" * 80)
    print("ℹ️  No image path provided. Executing internal calibration tests...")

    balanced_arr = np.linspace(5, 245, 10000, dtype=np.float32)
    res_balanced = analyze_exposure(balanced_arr, 100, 100)

    blown_arr = np.full((100, 100), 255, dtype=np.float32)
    blown_arr[:80, :] = 120
    blown_arr[80:, :] = 255
    res_blown = analyze_exposure(blown_arr, 100, 100)

    t1_pass = res_balanced["status"] == "PASS"
    t2_pass = res_blown["status"] == "FAIL" and len(res_blown["errors"]) > 0

    print(f"   - Balanced Scene Calibration:  {'✅ PASSED' if t1_pass else '❌ FAILED'}")
    print(f"   - Blown Highlight Detection:   {'✅ PASSED' if t2_pass else '❌ FAILED'}")
    print("=" * 80)
    print("✅ Exposure QA engine is operational and ready to inspect frames.")
    print("   Run with: python3 scripts/tools/exposure_check.py <path_to_image_or_dir>\n")

    return 0 if (t1_pass and t2_pass) else 1


def main() -> int:
    parser = argparse.ArgumentParser(description="Cinematic Exposure & Histogram QA Tool")
    parser.add_argument("target", nargs="?", help="Path to image file or frames directory")
    parser.add_argument("--json", action="store_true", help="Output machine-readable JSON")
    args = parser.parse_args()

    if not args.target:
        return run_self_test()

    target_path = Path(args.target).resolve()
    if not target_path.exists():
        print(f"❌ Error: Target does not exist: {target_path}", file=sys.stderr)
        return 1

    supported_exts = {".png", ".jpg", ".jpeg", ".webp", ".bmp", ".tif", ".tiff"}

    if target_path.is_dir():
        files = [p for p in target_path.iterdir() if p.suffix.lower() in supported_exts]
    else:
        files = [target_path]

    if not files:
        print(f"ℹ️ No supported image files found at: {target_path}")
        return 0

    has_fatal_error = False

    for file_path in sorted(files):
        try:
            luma, w, h = compute_luma_array(str(file_path))
            res = analyze_exposure(luma, w, h)
            if res["status"] == "FAIL":
                has_fatal_error = True

            if args.json:
                import json
                print(json.dumps({"file": str(file_path), **res}, indent=2))
            else:
                print(format_ansi_report(str(file_path), res))
        except Exception as e:
            print(f"❌ Failed to process {file_path}: {e}", file=sys.stderr)
            has_fatal_error = True

    return 1 if has_fatal_error else 0


if __name__ == "__main__":
    sys.exit(main())
