"""W11 triage 재현 — 가짜 테스트베드·가짜 LLM(EvLLM)·가짜 웹훅. 네트워크·kubectl·실제 LLM 없음.
결함 4·6·7·8·9·10 을 워크플로 수준에서 확인한다."""
import sys, tempfile
sys.path.insert(0, "~/sero-w11/tests/sero")
from test_graph_single import EvLLM, _prom, _finish  # noqa: E402
from workflow_support import REG, feed, incident, make_workflow  # noqa: E402
from sero.selection.report import build_world  # noqa: E402
from sero.testbed.fake import FakeTestbed, scenario  # noqa: E402
from sero.graph.approval import executor_unsupported  # noqa: E402

LONG = "결제 공급자 503 에서 온 하위 의존 장애로 본다. " * 30   # 약 800자
lc = build_world(__import__("pathlib").Path(tempfile.mkdtemp()), registries=REG)

def run(name, steps_fn, label):
    t0, _ = FakeTestbed(scenario(name)).webhooks()[0]
    w = make_workflow(lc, name, route="agent", llm=EvLLM(steps_fn(t0), tokens=500))
    feed(w, 1)
    inc = incident(w)
    return w, inc

print("== A: LLM 이 notify.oncall 제안 → 승인 대기 → 알럿 해제 (결함 4·6·8·10)")
w, inc = run("cpu-overload", lambda t: [_prom(t), _finish("downstream_payment_provider_5xx", "propose", summary=LONG,
             action="notify.oncall", action_args={"service": "order-api", "reason": "downstream", "summary": "x"})], "A")
v = w.wf.view(inc.id)
print(" status:", v["status"], "| progress:", w.book.get(inc.id).progress)
print(" diagnosis.summary len:", len(v["diagnosis"]["summary"] or ""), "(원문", len(LONG.strip()), ")")
p = w.wf.proposal(inc.id)
print(" proposal:", p and p["action"], "| executor_unsupported(notify.oncall)=", executor_unsupported("notify.oncall"),
      "| card unsupported 표시:", {k: p.get(k) for k in ("unsupported", "requires_human")} if p else None)
print(" incident.alert:", inc.alert, "| raw_alert:", inc.raw_alert)
feed(w, None, 1)
v = w.wf.view(inc.id)
print(" after resolve: closure:", v["closure"]["closure"], "| note:", v["closure"]["note"])
print(" escalation:", v["escalation"])

print("\n== B: LLM 이 escalate(온콜에 넘김) → 진행 상태 (결함 9)")
w, inc = run("cpu-overload", lambda t: [_prom(t), _finish("oom_cause_undetermined", "escalate")], "B")
v = w.wf.view(inc.id)
print(" flow status:", v["status"], "| book progress:", w.book.get(inc.id).progress, "| escalation:", v["escalation"])

print("\n== C: notify.oncall 승인 → GitOps 실행기 (결함 7)")
w, inc = run("cpu-overload", lambda t: [_prom(t), _finish("downstream_payment_provider_5xx", "propose",
             action="notify.oncall", action_args={"service": "order-api", "reason": "downstream", "summary": "x"})], "C")
h = w.wf.proposal(inc.id)["approval_hash"]
print(" decide:", w.wf.decide(inc.id, {"decision": "approve", "approval_hash": h, "approver": "alice", "via": "human"})["status"])
pend = w.wf.pending_actions()
print(" pending_actions:", [(x["action"], x.get("executor")) for x in pend])
from sero.gitops.executor import GitOpsExecutor  # noqa: E402
print(" GitOpsExecutor.run_item →", GitOpsExecutor.run_item(object.__new__(GitOpsExecutor), {**pend[0]}) if pend else None)
feed(w, None, 1)
v = w.wf.view(inc.id)
print(" after resolve: status:", v["status"], "| node:", v["node"], "| progress:", w.book.get(inc.id).progress)
