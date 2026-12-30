"""Build the standalone MoonBit JS sandbox engine into docs/engine/tracks.js."""

from pathlib import Path
import shutil
import subprocess
import sys

ROOT = Path(__file__).resolve().parent.parent
ENGINE = ROOT / "engine"
OUT_DIR = ROOT / "docs" / "engine"
BUILT = ENGINE / "_build" / "js" / "release" / "build" / "engine.js"


def main() -> int:
    res = subprocess.run(
        ["moon", "build", "--target", "js", "--release"],
        cwd=ENGINE,
        check=False,
    )
    if res.returncode != 0:
        return res.returncode
    candidates = [BUILT, *ENGINE.glob("_build/js/release/build/*.js")]
    src = next((p for p in candidates if p.exists()), None)
    if src is None:
        print("compiled JS engine artifact not found under engine/_build/js/release/build/", file=sys.stderr)
        return 1
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    dst = OUT_DIR / "tracks.js"
    shutil.copy2(src, dst)
    print(f"copied {src} -> {dst} ({dst.stat().st_size} bytes)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
