"""W11 triage — 결함 1·2·3·11 (레시피·프롬프트·식). 네트워크 없음."""
import math
from datetime import datetime, timedelta, timezone
from sero.config import PACKAGE_ROOT
from sero.testbed.recipes import RecipeBook, WindowContext
from sero.testbed.rules import check_call, iso
from sero.graph import prompts

book = RecipeBook.load(PACKAGE_ROOT / "catalog" / "recipes.yaml") if hasattr(RecipeBook, "load") else None
if book is None:
    import yaml
    book = RecipeBook.from_dict(yaml.safe_load((PACKAGE_ROOT / "catalog" / "recipes.yaml").read_text()))

print("== 11: 안정 구간 3분 + 설정 오류 배포(알럿 장애 1분 27초) — 웹훅·조사 시각 = 실행 시작 + 4분 40초")
run0 = datetime(2026, 11, 15, 13, 29, 0, tzinfo=timezone.utc)
starts = run0 + timedelta(minutes=3, seconds=87)
now = starts + timedelta(seconds=15)
ctx = WindowContext(run_started_at=iso(run0), now=iso(now), starts_at=iso(starts))
args = {"namespace": "baemin", "service": "order-api"}
for name, tool, a in book.build_calls("k8s.get_pod_status", args, ctx):
    probs = check_call(tool, a, run_started_at=iso(run0))
    print(f"  {name:15s} {a.get('queryType')} end={a.get('endTime')} → {'막힘: ' + probs[0].text() if probs else '통과'}")
for name, tool, a in book.build_calls("prom.memory_trend", args, ctx):
    if a.get("queryType") == "range":
        print(f"  memory_trend.{name}: range {a['startTime']}~{a['endTime']} (알럿 파드 필터 없음: {'kube_pod_info' not in a['expr'] and '@' not in a['expr']})")
        break

print("\n== 1: 요청량")
print("  recipes prom.request_rate:", book.recipes["prom.request_rate"].status)
print("  TOOL_GUIDE 금지 문구 포함:", "조회할 수 없는 것: 요청량" in prompts.TOOL_GUIDE,
      "| count_over_time 사용 자제 문구:", "count_over_time" in prompts.TOOL_GUIDE)

print("\n== 3: sk.resource-usage act_scale_out_cpu = ceil(replicas × max(cpu,mem) / 0.6), cap 4")
for r in (0.70, 0.85, 0.91, 0.97, 1.00, 1.05, 1.19, 1.21):
    n = math.ceil(2 * r / 0.6)
    print(f"  replicas=2 cpu_usage_ratio={r:.2f} → {n}{' → 상한 초과, 상한까지 제안·사람에게' if n > 4 else ''}")


# ---- W12a(2026-11-21) 이후 확인 — 위 출력의 11·2·1·3 이 어떻게 바뀌었는가 -----------------------------------------------
print("\n== W12a: 11(순간 질의 구간 줄임)·2(알럿 시점 파드)·1(요청량)·3(증설식)")
_calls, _clamps = book.plan("k8s.get_pod_status", args, ctx)
_r = next(a for n, _, a in _calls if n == "restarts")
print("  11 restarts expr:", _r["expr"].split("[")[1].split("]")[0], "| window_clamped:", _clamps.get("restarts"),
      "| 규칙 위반:", bool(check_call("query_prometheus", _r, run_started_at=iso(run0))))
_mt = book.recipes["prom.memory_trend"]
print("  2 memory_trend alive 질의:", "alive" in _mt.queries, "| trend 가 알럿 시점 파드로 거름:", _mt.outputs["trend"].alive)
_rr = book.recipes["prom.request_rate"]
print("  1 request_rate:", _rr.status, "| 질의:", {k: q.tool for k, q in _rr.queries.items()}, "| 출력:", sorted(_rr.outputs))
from sero.formats import expr as X
from sero.formats.skill import load_skill
_sk = load_skill(PACKAGE_ROOT / "catalog" / "skills" / "sk.resource-usage").skill
def _pick(**kw):
    sc = {"replicas": 2, "cpu_usage_ratio": 1.0, "mem_usage_ratio": 0.4, "throttle_ratio_5m": 0.0, "cpu_limit_m": 500,
          "current_rps": None, "cpu_ms_per_request": None, "params": _sk.params, **kw}
    outs = _sk.outgoing("check_demand")
    dst = next((e.dst for e in outs if not e.is_else and X.evaluate(e.when, sc) is True), None) or next(e.dst for e in outs if e.is_else)
    return dst, X.resolve_args(_sk.node_map()[dst].args, sc)["replicas"]
print("  3 사용률 0.90(포화 전):", _pick(cpu_usage_ratio=0.9))
print("  3 포화 + 수요(40건/초 × 20ms, limit 500m):", _pick(current_rps=40.0, cpu_ms_per_request=20.0))
print("  3 포화 + 큰 수요(200건/초) → 한 번에 2배까지:", _pick(current_rps=200.0, cpu_ms_per_request=20.0))
print("  3 포화인데 수요 모름 → '포화 — 필요량 미확인(하한)':", _pick())
