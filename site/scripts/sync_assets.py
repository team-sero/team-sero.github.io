"""archive-site 의 자료를 public/ 으로 복사(빌드 전 자동 실행). 원본은 건드리지 않는다."""
import shutil
from pathlib import Path
SITE = Path(__file__).resolve().parents[1]
ROOT = SITE.parent
PUB = SITE / "public"
COPY = {
    ROOT / "captures": PUB / "captures",
    ROOT / "figures/home": PUB / "figures",
    ROOT / "figures/brand/out": PUB / "brand",
    ROOT / "figures/icons": PUB / "icons",
    ROOT / "blog/covers": PUB / "blog/covers",
    ROOT / "replay/dist": PUB / "console",
}
for src, dst in COPY.items():
    if not src.exists():
        print("없음:", src); continue
    if dst.exists():
        shutil.rmtree(dst)
    shutil.copytree(src, dst)
    print("복사:", src.relative_to(ROOT), "→", dst.relative_to(SITE))
figs = ROOT / "blog/posts/figures"
if figs.exists():
    d = PUB / "blog/figures"
    if d.exists(): shutil.rmtree(d)
    shutil.copytree(figs, d)
