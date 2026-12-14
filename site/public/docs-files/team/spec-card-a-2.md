
## 목표 <!-- goal -->

A-2는 로컬 k3d에서 검증된 sero-testbed 매니페스트를 NCP 서버 k3s 단일 노드로 옮기고, 파이썬 러너·서버용 설정·실행 문서를 추가하는 작업이다. 지금 구현된 것은 base·local·observability 매니페스트와 로컬 k3d 기동 절차까지이며, 서버용 설정, 러너, 서버 Ingress 외부 접속은 스펙에 없다(root '앞으로 더할 것'). 직접 변경은 대부분 sero-testbed 안에서 일어난다.

## 범위 <!-- scope -->

- `raw/sero-testbed/specs/root` — 서버(NCP k3s) 구축·재구축·삭제 절차 문서화. 로컬 기동(k3d) 외에 서버용 설치/삭제 명령을 파이썬 러너로 추가하고 윈도우·서버 동일 실행 보장. 구성의 '앞으로 더할 것'(러너, 서버용 설정)을 구현.
- `raw/sero-testbed/specs/k8s__local` — k8s/local은 dev 태그 이미지를 쓰는 로컬용. 서버용 overlay(예: k8s/server)를 별도로 만들거나 이미지 버전을 고정해 재설치 후에도 같은 이미지 버전·limit이 유지되게 한다.
- `raw/sero-testbed/specs/k8s__base` — 서버 단일 노드 기준 requests/limits, 헬스체크, 롤링 업데이트, Postgres 볼륨(volumeClaimTemplates 1Gi)과 Ingress(traefik) 재검토. 서버에서 클러스터 밖 주문 API 호출이 되도록 Ingress 호스트/포트 확인.
- `raw/sero-testbed/specs/k8s__observability` — B-0 관측 스택을 서버에 올린 상태에서 노드 자원 여유를 확인. 필요 시 Mimir/Grafana requests·limits, cluster.name(sero-local), 서버용 비밀번호 값 조정.

## 제외 범위 <!-- out_of_scope -->



## 인터페이스·계약 변경 <!-- contracts -->



## 경계 조건 <!-- boundaries -->



## 확인 사항 결정 <!-- decisions -->

- [ ] A-2가 의존하는 선행 카드(이미지 빌드 A-1, 관측 B-0 등)의 완료 상태는 어떻게 되는가? (카드에 '선행 작업' 절이 없음, 선행 미완료 여부 불명)
  - 결정: 
- [ ] 서버용 설정은 k8s/local과 별도의 k8s/server overlay로 만들 것인가?
  - 결정: 
- [ ] 서버에서 order-api·payment-mock 이미지는 레지스트리, 서버 내 빌드, k3s image import 중 어떤 방식으로 올리고 태그는 무엇으로 고정할 것인가?
  - 결정: 
- [ ] 파이썬 러너의 명령 체계(설치·삭제·재설치·상태 확인)와 위치는 어디로 할 것인가?
  - 결정: 
- [ ] NCP 서버 사양(vCPU, 메모리, 디스크)은 얼마이며, '노드 자원 여유 확보'의 정량 기준은 무엇인가?
  - 결정: 
- [ ] 외부 Ingress의 호스트명 또는 IP, 포트, TLS 여부는 어떻게 할 것인가?
  - 결정: 
- [ ] 서버용 DB 비밀번호와 Grafana 관리자 비밀번호는 어떻게 주입하고 보관할 것인가?
  - 결정: 
- [ ] Postgres 볼륨의 서버 스토리지 클래스와 용량(현재 1Gi)은 그대로 괜찮은가?
  - 결정: 
- [ ] 서버에서 관측 스택(Mimir, Grafana, k8s-monitoring 차트 4.5.3)은 A-2 범위에서 같이 올리는가, B-0 쪽에서 올리는가?
  - 결정: 
- [ ] 재설치 시 Postgres·Mimir 볼륨 데이터는 보존하는가, 삭제하는가?
  - 결정: 
- [ ] alert-receiver 등 k8s/tools도 서버 구축 범위에 포함되는가?
  - 결정:

## 보존할 구현 맥락 <!-- preserve -->



## 검증 계획 <!-- verify -->



## 구현 기록(자동) <!-- tracking -->

_자동 갱신 — 카드 A-2 의 PR·직접 커밋·일지·CI 를 모은 칸. 사람이 고치지 않는다(다음 갱신에서 바뀜)._

**진행 상태**: 진행 기록 있음(PR 없음)

**PR 없이 올라온 커밋 — 분석 이후(계획 모듈을 건드림)**
- 2026-10-27 [k8s 관측: Loki 추가, baemin 파드 로그와 K8s 이벤트, 종료 코드 지표 수집](https://github.com/team-sero/sero-testbed/commit/ecfc2d0d6d52c8a36ef6ff996fc3cff4878211ad) — sero-testbed/k8s__observability, sero-testbed/root
- 2026-11-03 [직접 커밋 2건: README: Tempo 반영 (직접 질의, OTLP 주소, 7일 보관, 남는 볼륨)](https://github.com/team-sero/sero-testbed/commit/668596a8caa056129cfe17fdf5a0395bf4db43ee) — sero-testbed/k8s__local, sero-testbed/k8s__observability, sero-testbed/root
- 2026-11-03 [공용 서버: MCP 서버(mcp-grafana 2.0.2)와 Let's Encrypt 인증서, order-api 입구는 80만](https://github.com/team-sero/sero-testbed/commit/86751ac06952d63f722bd7c96fa141f2dc08e2f2) — sero-testbed/k8s__base, sero-testbed/root
- 2026-11-04 [직접 커밋 2건: check-alerts.py: --follow가 200이 아니거나(401 빼고) 연결이 끊기면 5초 뒤 같은 번호부터 다시 부르게](https://github.com/team-sero/sero-testbed/commit/c4e1ab342ad756c57459d91b193c4558eb299ce3) — sero-testbed/root

**분석 전 커밋 1건** — 사전 영향도(2026-10-19)가 이미 '구현됨'으로 반영한 부분: [2026-10-18 직접 커밋 3건: 부하와 알럿 시험: k6 부하 스크립트, 임시 웹훅 수신기, order-api 알럿 규칙](https://github.com/team-sero/sero-testbed/commit/479673f6b75d46de78619a0e2bd8727bfd286be7)

**계획 vs 실제**

| 모듈 | 계획(사전 영향도) | 실제 변경 |
|---|---|---|
| `sero-testbed/root` | ✓ | ✓ 직접 커밋 |
| `sero-testbed/k8s__local` | ✓ | ✓ 직접 커밋 |
| `sero-testbed/k8s__base` | ✓ | ✓ 직접 커밋 |
| `sero-testbed/k8s__observability` | ✓ | ✓ 직접 커밋 |
