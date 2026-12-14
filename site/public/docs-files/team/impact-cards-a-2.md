
## 요약 <!-- summary -->

A-2는 로컬 k3d에서 검증된 sero-testbed 매니페스트를 NCP 서버 k3s 단일 노드로 옮기고, 파이썬 러너·서버용 설정·실행 문서를 추가하는 작업이다. 지금 구현된 것은 base·local·observability 매니페스트와 로컬 k3d 기동 절차까지이며, 서버용 설정, 러너, 서버 Ingress 외부 접속은 스펙에 없다(root '앞으로 더할 것'). 직접 변경은 대부분 sero-testbed 안에서 일어난다.

## 직접 수정 대상 <!-- direct -->

- `raw/sero-testbed/specs/root` — 서버(NCP k3s) 구축·재구축·삭제 절차 문서화. 로컬 기동(k3d) 외에 서버용 설치/삭제 명령을 파이썬 러너로 추가하고 윈도우·서버 동일 실행 보장. 구성의 '앞으로 더할 것'(러너, 서버용 설정)을 구현.
- `raw/sero-testbed/specs/k8s__local` — k8s/local은 dev 태그 이미지를 쓰는 로컬용. 서버용 overlay(예: k8s/server)를 별도로 만들거나 이미지 버전을 고정해 재설치 후에도 같은 이미지 버전·limit이 유지되게 한다.
- `raw/sero-testbed/specs/k8s__base` — 서버 단일 노드 기준 requests/limits, 헬스체크, 롤링 업데이트, Postgres 볼륨(volumeClaimTemplates 1Gi)과 Ingress(traefik) 재검토. 서버에서 클러스터 밖 주문 API 호출이 되도록 Ingress 호스트/포트 확인.
- `raw/sero-testbed/specs/k8s__observability` — B-0 관측 스택을 서버에 올린 상태에서 노드 자원 여유를 확인. 필요 시 Mimir/Grafana requests·limits, cluster.name(sero-local), 서버용 비밀번호 값 조정.

## 영향 분석 <!-- impacted -->

- `raw/sero-order-api/specs/app` — 이미지 sero-order-api, config:DATABASE_URL, /readyz·/healthz 프로브, config:PAYMENT_URL 등을 base 매니페스트가 소비: 서버 이미지 태그·레지스트리 방식이 바뀌면 빌드/배포 흐름이 영향받음. 서버 이미지 반입 방식이 정해져야 함.
- `raw/sero-order-api/specs/root` — Dockerfile 주석상 서버는 k3s baemin 네임스페이스에 배포: 서버 이미지 빌드·전달 경로(레지스트리 또는 import)에 영향.
- `raw/sero-payment-mock/specs/root` — pg-external 네임스페이스, 레플리카 1·Recreate, 관리 API는 Ingress로 열지 않는 정책 공유: 서버 Ingress 설계 시 pg-external 노출 금지 정책을 지켜야 함.
- `raw/sero-payment-mock/specs/app` — api:GET /healthz 및 POST /payments를 payment-mock 프로브·order-api 호출이 소비: 서버 환경에서도 헬스체크·결제 호출 계약 유지 필요.
- `raw/sero-testbed/specs/k6` — config:BASE_URL로 클러스터 밖에서 POST /orders 호출: 서버의 외부 Ingress 주소로 BASE_URL이 바뀜.
- `raw/sero-testbed/specs/k8s__tools` — alert-receiver, 알럿 규칙이 observability 네임스페이스와 Grafana에 의존: 서버 이전 시 알럿 절차·수신기 배치도 함께 옮길지에 영향.

## 충돌 / 리스크 <!-- risks -->

- **[코드-스펙 갭] 서버용 설정·러너 미구현** — 스펙상 서버 구성은 '앞으로 더할 것'이고 현재는 로컬 k3d 기준(k8s/local, dev 태그)뿐이다. 완료 기준(빈 서버에서 재구축, 이미지 버전 유지)은 아직 근거가 없다. _(근거: raw/sero-testbed/specs/root: '앞으로 더할 것: Loki, Tempo, 러너, 서버용 설정'; k8s/local: dev 태그 이미지)_
- **[기존 정책 충돌] dev 태그 이미지와 '같은 설정 유지' 기준 충돌** — dev 태그는 가변이라 재설치 후 이미지 버전 동일성을 보장하지 못한다. _(근거: k8s/local: 'dev 태그 이미지를 쓴다' vs 완료 기준 '재설치 후에도 같은 설정(이미지 버전, limit) 유지')_
- **[기타] 노드 자원 여유 근거 부족** — 관측은 평시 메모리 약 530Mi·CPU 약 50m가 로컬에서만 측정됐다. limit 합계(order-api 2×512Mi, Postgres 512Mi, Mimir 1Gi, Grafana 512Mi 등)는 서버 노드 크기에 따라 부담이 될 수 있다. Loki/Tempo는 서버 단계에서 추가 예정이라 더 늘어난다. _(근거: 진행 메모(10/15); k8s__base·k8s__observability resources)_
- **[기타] 로컬 전용 비밀값을 서버에 그대로 사용할 위험** — DB 비밀번호와 Grafana 관리자 비밀번호(sero-local)는 로컬 시험용이다. 외부 접속 Ingress가 열리는 서버에서는 노출 위험이 있다. _(근거: raw/sero-testbed/specs/root '지켜야 할 것': Secret의 DB 비밀번호와 Grafana 관리자 비밀번호는 로컬 시험용 값)_
- **[기존 정책 충돌] Ingress 외부 노출 범위** — 외부 Ingress는 order-api만 열어야 하고 payment-mock 관리 API(pg-external)는 열면 안 된다. 서버 외부 접속 구성에서 노출 범위 확인 필요. _(근거: payment-mock root 스펙: 'pg-external 네임스페이스에 두고 Ingress로 열지 않는다')_
- **[기타] 단일 노드에서 시나리오 고정값 유지** — order-api 레플리카 2와 메모리 limit 512Mi는 시나리오 중 바꾸지 않는 값이다. 서버 자원 때문에 조정하면 정책과 충돌한다. _(근거: k8s/base: '시나리오 중 레플리카와 메모리 limit을 바꾸지 않는다')_
- **[미합의 사항] 서버 이전 관련 합의 부재** — 제공된 합의 목록에는 NCP 서버 구성, 러너 방식, 이미지 전달 방식에 대한 합의가 없다. _(근거: raw/agreements 목록에 해당 항목 없음)_

## 확인 필요 <!-- questions -->

- [ ] A-2가 의존하는 선행 카드(이미지 빌드 A-1, 관측 B-0 등)의 완료 상태는 어떻게 되는가? (카드에 '선행 작업' 절이 없음, 선행 미완료 여부 불명)
- [ ] 서버용 설정은 k8s/local과 별도의 k8s/server overlay로 만들 것인가?
- [ ] 서버에서 order-api·payment-mock 이미지는 레지스트리, 서버 내 빌드, k3s image import 중 어떤 방식으로 올리고 태그는 무엇으로 고정할 것인가?
- [ ] 파이썬 러너의 명령 체계(설치·삭제·재설치·상태 확인)와 위치는 어디로 할 것인가?
- [ ] NCP 서버 사양(vCPU, 메모리, 디스크)은 얼마이며, '노드 자원 여유 확보'의 정량 기준은 무엇인가?
- [ ] 외부 Ingress의 호스트명 또는 IP, 포트, TLS 여부는 어떻게 할 것인가?
- [ ] 서버용 DB 비밀번호와 Grafana 관리자 비밀번호는 어떻게 주입하고 보관할 것인가?
- [ ] Postgres 볼륨의 서버 스토리지 클래스와 용량(현재 1Gi)은 그대로 괜찮은가?
- [ ] 서버에서 관측 스택(Mimir, Grafana, k8s-monitoring 차트 4.5.3)은 A-2 범위에서 같이 올리는가, B-0 쪽에서 올리는가?
- [ ] 재설치 시 Postgres·Mimir 볼륨 데이터는 보존하는가, 삭제하는가?
- [ ] alert-receiver 등 k8s/tools도 서버 구축 범위에 포함되는가?

## 근거(SSOT) <!-- basis -->

- `raw/sero-testbed/specs/k8s__base` — 식별자 `order-api`, 식별자 `payment-mock`, 식별자 `postgres`
- `raw/sero-testbed/specs/root` — 식별자 `baemin`, 식별자 `observability`, 식별자 `pg-external`
- `raw/sero-payment-mock/specs/root` — 식별자 `pg-external`, 별칭·의도 'payment-mock root', 별칭·의도 'payment-mock 컨테이너 설정'
- `raw/sero-testbed/specs/k8s__observability` — 식별자 `observability`, 식별자 `B-0`, 별칭·의도 'B-0'
- `raw/sero-agent/specs/tests` — 식별자 `B-0`, 식별자 `POST`, 별칭·의도 '리뷰 테스트'
- `raw/sero-order-api/specs/root` — 식별자 `baemin`, 식별자 `payment-mock`, 별칭·의도 'order-api 저장소 루트'
- 모델 claude-sonnet-5-5 · 토큰 in 16,645 / out 3,232
