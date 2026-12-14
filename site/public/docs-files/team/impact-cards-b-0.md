
## 요약 <!-- summary -->

B-0 중 지표 경로(Mimir 모놀리식, Grafana, k8s-monitoring 4.5.3)는 sero-testbed 479673f로 이미 구현됐다. 남은 것은 Loki·Tempo 설치와 세 데이터 소스 조회 확인이다. 진행 메모에 따르면 이 둘은 8주차 서버 단계로 미뤄졌고, 그 전까지 완료 기준 중 '세 데이터 소스 조회'는 충족되지 않는다. 현재 직접 수정 대상은 sero-testbed의 k8s/observability와 root README이다.

## 직접 수정 대상 <!-- direct -->

- `raw/sero-testbed/specs/k8s__observability` — Loki(단일 바이너리)와 Tempo(모놀리식)를 로컬 디스크 볼륨으로 추가하고 보관 기간·resources를 설정한다. Grafana 데이터 소스에 Loki, Tempo를 파일로 더한다(현재는 uid `mimir` 하나). k8s-monitoring 값에 로그·트레이스 destination이 필요할지는 미정이다. 현재 스펙은 '지표만 모은다'이므로 갱신이 필요하다.
- `raw/sero-testbed/specs/root` — '구성'과 '관측 스택' 절의 '지표만 모은다', '앞으로 더할 것: Loki, Tempo'를 갱신한다. Loki·Tempo 접근법과 삭제 절차(볼륨 잔존 여부)를 추가한다. '설정 파일만으로 재설치'와 '재시작 후 데이터 유지'를 검증하는 절차를 적는다.

## 영향 분석 <!-- impacted -->

- `raw/sero-testbed/specs/k8s__local` — file:../observability 소비, `kubectl apply -k k8s/local`: Loki·Tempo 리소스가 kustomization에 들어가면 local 묶음에도 포함된다. 로컬 자원 총량이 늘어난다.
- `raw/sero-testbed/specs/k8s__tools` — Grafana 알럿 규칙 `OrderApiCpuHigh`, `OrderApiPodRestarting`과 `alert-receiver`: 같은 observability 네임스페이스와 Grafana를 공유한다. Grafana 재기동이나 데이터 소스 변경이 규칙 평가와 provisioning API에 영향을 줄 수 있다.
- `raw/sero-testbed/specs/k8s__base` — 네임스페이스 `observability`를 base가 생성: 새 구성 요소가 base의 네임스페이스에 의존한다. 로그·트레이스 수집 대상이 되는 `baemin`의 order-api는 `trace_id`, `span_id`를 쓸 예정이다.
- `raw/sero-order-api/specs/app` — JSON stdout 로그와 `trace_id`/`span_id` 필드: Loki 수집과 Tempo 연계의 입력이 된다. 현재 trace 필드는 5단계부터 쓸 예정이어서 Tempo 트레이스 조회는 선행 계측에 기대는 부분이다.
- `raw/sero-payment-mock/specs/root` — 운영 규칙 '계측과 로그 수집은 하지 않는다', `pg-external` 네임스페이스: `pg-external` 지표·로그는 수집하지 않는 정책이다. Loki·Tempo 수집 설정이 이 정책을 따라야 한다.

## 충돌 / 리스크 <!-- risks -->

- **[코드-스펙 갭] 완료 기준 일부 미충족** — 완료 기준 '세 데이터 소스 조회'는 Loki·Tempo가 없어 확인할 수 없다. 지금 구현은 지표 쪽만이고 스펙도 '지표만 모은다'이다. '전 구성 요소 Ready'도 Loki·Tempo 기준으로는 미충족이다. _(근거: 진행 메모 '파드 6개 Ready … Loki, Tempo는 8주차 서버에서 더하고'; k8s/observability 스펙 첫 줄)_
- **[기존 정책 충돌] 수집 제외 정책을 새 수집 경로에도 적용해야 함** — `pg-external`, `chaos-mesh`는 수집하지 않고 설정을 더할 때도 같은 두 곳을 뺀다고 되어 있다. 로그·트레이스 수집을 더하면 별도 제외가 필요하다. 또한 baemin 이름·라벨에 금지어(chaos, test 등) 제한이 있고, Grafana 대시보드·알럿 제목에도 금지어와 원인 추측 표현을 쓰지 않는다는 제약이 있다. 새 데이터 소스나 대시보드의 이름에도 적용되는지 확인해야 한다. _(근거: root 스펙 '지켜야 할 것')_
- **[기타] 장애 시나리오 중 관측 스택 정상 동작이 검증되지 않음** — 완료 기준 '장애 시나리오 중에도 정상 동작'에 대한 검증 방법이 스펙에 없다. 평시 자원(메모리 약 530Mi, CPU 약 50m)만 있고 부하 시 수치는 없다. Loki·Tempo 추가로 자원이 늘면 k3d 노드 메모리에 영향을 줄 수 있다. 시나리오 중 order-api 메모리를 건드리지 않는 규칙과 노드 자원 경합도 고려 대상이다. _(근거: 진행 메모 '평시 자원은 메모리 약 530Mi'; Mimir limits 1Gi, Grafana limits 512Mi)_
- **[코드-스펙 갭] 재설치·데이터 유지 검증 시 Grafana 볼륨 비대칭** — 관측 스택 삭제 시 Mimir 볼륨(data-mimir-0)은 남고 Grafana 볼륨은 지워진다. '설정 파일만으로 재설치'와 '재시작 후 데이터 유지'의 기준이 이 비대칭과 맞는지 모호하다. Loki·Tempo 볼륨 정책도 정해지지 않았다. 또한 k8s-monitoring 차트는 kustomize 밖에서 helm으로 따로 설치되므로, kubectl apply -k만으로는 재설치가 완결되지 않는다. _(근거: root 스펙 '관측 스택만 지우기'; 진행 메모 vs 완료 기준 '설정 파일만으로 재설치')_
- **[기타] 보관 기간 보류 항목** — 7일 보관은 Mimir `compactor_blocks_retention_period: 7d`만 확정이다. Loki·Tempo 보관 기간과 자원 limit은 스펙에 없다. 로그·트레이스는 지표보다 디스크 증가가 클 수 있으나 근거 수치가 없다. _(근거: 이슈 본문 '보관 기간(예: 7일)과 자원 limit 설정'; k8s/observability 스펙)_

## 확인 필요 <!-- questions -->

- [ ] Loki·Tempo 설치는 8주차 서버 단계로 미루는 것으로 확정인가, 아니면 B-0 범위 내에서 로컬에도 올리는가?
- [ ] B-0 카드를 닫는 기준을 지표 스택(Mimir·Grafana)만으로 낮출 것인가, 세 데이터 소스 조회까지 필수인가?
- [ ] 카드에 선행 작업 절이 없다. Loki·Tempo 설치가 의존하는 선행 카드(서버 환경, order-api 계측의 trace 단계 등)는 무엇인가? 선행 미완료로 보류한다.
- [ ] Loki와 Tempo의 보관 기간과 볼륨 크기, 자원 limit은 얼마로 하는가?
- [ ] 로그·트레이스 수집 대상 네임스페이스는 어디까지인가? `pg-external`, `chaos-mesh` 제외 규칙을 로그·트레이스에도 적용하는가?
- [ ] '장애 시나리오 중에도 관측 스택 정상 동작'은 어떤 시나리오와 지표로 검증하는가?
- [ ] '재시작 후 데이터 유지'의 재시작 범위(파드 재시작, k3d stop/start, 관측 스택 삭제 후 재설치)는 무엇인가?
- [ ] helm으로 따로 까는 k8s-monitoring 차트를 '설정 파일만으로 재설치'에 포함한다면 설치 스크립트나 Makefile을 둘 것인가?
- [ ] Grafana 관리자 비밀번호와 데이터 소스 접속 정보를 서버 단계에서 어떻게 분리·관리하는가?

## 근거(SSOT) <!-- basis -->

- `raw/sero-testbed/specs/k8s__observability` — 식별자 `observability`, 식별자 `B-0`, 식별자 `grafana`
- `raw/sero-testbed/specs/root` — 식별자 `chaos-mesh`, 식별자 `observability`, 식별자 `pg-external`
- `raw/sero-payment-mock/specs/root` — 식별자 `pg-external`, 별칭·의도 'payment-mock 컨테이너 설정', 별칭·의도 '장애 시나리오별 설정을 확인하려면'
- `raw/sero-order-api/specs/app` — 식별자 `PORT`, 별칭·의도 'DB 연결 설정이나 타임아웃을 바꾸려면'
- `raw/sero-agent/specs/root` — 식별자 `B-0`, 별칭·의도 '에이전트 작업 규칙 확인', 별칭·의도 '협업 흐름 확인'
- `raw/sero-payment-mock/specs/app` — 식별자 `PORT`
- 모델 claude-sonnet-5-5 · 토큰 in 16,804 / out 3,119
