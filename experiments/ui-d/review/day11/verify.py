"""Run the Day 11 app checks on a fresh copy without touching the working tree."""
import json
import shutil
import subprocess
import sys
import tarfile
from pathlib import Path
from tempfile import TemporaryDirectory

BASE = "190d46f35190145a9214ad2d2b5ef6fadc566498"
HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[3]


def run(*args, cwd=ROOT):
    subprocess.run(args, cwd=cwd, check=True)


def main():
    run(sys.executable, "-X", "utf8", HERE / "test_study.py")
    local = ROOT / ".local"
    local.mkdir(exist_ok=True)
    with TemporaryDirectory(dir=local, prefix="day11-") as tmp:
        work = Path(tmp)
        archive = work / "base.tar"
        run("git", "archive", "--format=tar", "-o", archive, BASE, "src", "tests", "data",
            "learning", "models", "package.json", "tsconfig.json", "build.mjs")
        with tarfile.open(archive) as files:
            files.extractall(work, filter="data")
        for name in ("react/LICENSE", "react-dom/LICENSE", "lucide-react/LICENSE",
                     "pretendard/dist/LICENSE.txt",
                     "pretendard/dist/web/variable/woff2/PretendardVariable.woff2"):
            path = Path("node_modules") / name
            (work / path).parent.mkdir(exist_ok=True, parents=True)
            shutil.copyfile(ROOT / path, work / path)
        run("git", "apply", "--directory=" + work.relative_to(ROOT).as_posix(), HERE / "ranking.patch")
        run("node", "build.mjs", cwd=work)
        run("node", ROOT / "node_modules/typescript/bin/tsc", "--noEmit", cwd=work)
        for name in ("failures", "journey"):
            run("node", HERE / (name + ".mjs"), cwd=work)
        checks = ["day5-editor", "day6-editor", "day6-edits", "day7-browser",
                  "day4-routes", "home-first", "recover-variants"]
        for name in checks:
            run("node", "tests/" + name + ".mjs", cwd=work)
        result = {"base": BASE, "patch": "ranking.patch", "typescript": "pass",
                  "regressions_passed": checks, "study": "catalog + synthetic inputs only",
                  "holdout_opened": False, "deployment": False}
        (HERE / "verification.json").write_text(json.dumps(result, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
