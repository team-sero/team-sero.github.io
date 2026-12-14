
## 요약 <!-- summary -->

테스트베드 실측 요청 5건. 직접 수정 대상은 (1) order-api 앱에 /healthz 지연 주입 설정 추가와 시나리오 연결(k8s/base 설정, 시나리오 정의처는 색인에 없음), (2) OrderApiPodRestarting 기준·심각도 변경(order-api.json, grafana-alerting.yaml), (3) kube_pod_owner 지표 확보. 조회 하한 예외(get_annotations)는 sero-agent 규칙 영역이고 근거 스펙이 없어 확인이 필요하다. Tempo는 진행 중이라 이번 범위 밖.

## 직접 수정 대상 <!-- direct -->

- `raw/sero-order-api/specs/app` — GET /healthz 응답을 일정 시간 지연시키는 주입(환경변수 또는 플래그) 추가. 현재 /healthz는 외부 의존 없이 200 {"status":"ok"}만 반환하므로 지연 설정 키·기본값(미지연)·런타임 토글 여부를 정해야 함. livenessProbe(timeout 5s, failureThreshold 3, period 10s)를 넘기려면 지연이 5초 초과여야 함.
- `raw/sero-testbed/specs/k8s__base` — liveness 실패 시나리오용 지연 주입 설정을 order-api 환경변수/ConfigMap에 반영하는 방법 결정(order-api-config 변경은 새 배포 버전을 만듦). livenessProbe 값은 변경하지 않는 전제.
- `raw/sero-testbed/specs/k8s__tools` — OrderApiPodRestarting 규칙(order-api.json) 기준·심각도 라벨 변경 여부 반영: 현재 10m increase > 1.5, for 1m, 심각도 라벨 없음. CrashLoopBackOff 대기 상태 지속 기준 또는 warning 라벨 추가 시 요약·규칙 수정.
- `raw/sero-testbed/specs/k8s__server` — files/grafana-alerting.yaml의 order-api-pod-restarting을 order-api.json과 동일하게 갱신(두 파일은 같아야 함). 파일 변경 시 ConfigMap 해시가 바뀌어 서버 Grafana가 재기동됨.
- `raw/sero-testbed/specs/k8s__observability` — kube_pod_owner 지표가 Mimir에 수집되도록 kube-state-metrics 설정 확인/추가. 현재 스펙에 kube-state-metrics 관련 기술이 없어 수집 구성 위치를 확인해야 함.

## 영향 분석 <!-- impacted -->

- `raw/sero-agent/specs/docs__runbooks` — RB-ORDER-001 2-A·2-C가 'liveness 실패 후 Killing이면 프로브 설정(2-C)'로 분기하고 kube_pod_container_status_restarts_total을 조회: liveness 시나리오가 생기면 이 분기를 실측 가능. 재시작 알럿 기준/심각도가 바뀌면 런북 전제(알럿 의미)와 11분 관찰 기준(5-B)도 어긋날 수 있음.
- `raw/sero-agent/specs/scripts__testbed` — 실측 채점기 judge.py가 eval/mvp/answers.yaml로 OrderApiPodRestarting 시나리오를 채점: 새 시나리오(liveness 실패)와 알럿 기준 변경 시 정답 항목 추가/수정 필요.
- `raw/sero-agent/specs/eval__mvp` — file:eval/mvp/answers.yaml 정답 데이터: liveness 재시작 시나리오 정답·분기 기대값 추가 후보.
- `raw/sero-agent/specs/sero__replay` — load_answers·judge_run이 answers.yaml 소비: 정답 스키마가 바뀌면 영향.
- `raw/sero-agent/specs/catalog__runbooks` — KubePodCrashLooping 식별자가 질의에 매칭: CrashLoopBackOff 지속 기준 채택 시 카탈로그 런북의 알럿 해석과 맞춰야 할 수 있음(근거 스펙 부족).
- `raw/sero-testbed/specs/root` — alert:OrderApiPodRestarting과 file:k8s/tools/alert-rules/order-api.json 소비: 알럿 규칙 변경이 루트 서버 적용 절차(kubectl apply -k k8s/server)와 알럿 수신(/alerts)에 반영됨.
- `raw/sero-agent/specs/sero__testbed` — 웹훅 파싱 후 testbed_incidents로 묶음: 알럿 심각도 라벨 추가·알럿 발생 빈도 변화가 인시던트 생성에 영향.
- `raw/sero-testbed/specs/k8s__local` — base·observability를 묶어 적용: order-api 설정·관측 구성 변경이 local 적용에 전파.

## 충돌 / 리스크 <!-- risks -->

- **[코드-스펙 갭] 조회 하한 규칙·get_annotations 예외 근거 스펙 없음** — RUN_STARTED_AT 하한, rule_violation 판정, get_annotations 도구 동작은 제공된 스펙에 없다. 서버 mcp-grafana는 annotations 도구를 켜 두었을 뿐 하한 규칙은 에이전트 쪽 영역으로 보인다. _(근거: k8s__server: --enabled-tools=prometheus,loki,tempo,dashboard,annotations; 이슈 3항)_
- **[기존 정책 충돌] 알럿 의미(증상 기준)와 CrashLoopBackOff 기준 전환** — 규칙 요약은 '10분 동안 2번 이상 재시작'이며 규칙 이름·요약은 웹훅으로 그대로 나가므로 증상으로만 쓰는 정책이 있다. 기준을 대기 상태 지속으로 바꾸면 요약·for·런북 가정이 함께 바뀐다. 또 짧은 재시작 2회 시나리오(실측 대상)가 알럿을 못 울릴 수 있어 시험 목적과 충돌 가능. _(근거: k8s__tools: increase 1.5 초과, for 1m, 요약 '10분 동안 2번 이상 재시작'; 이슈 2항)_
- **[계약 변경] 규칙 두 곳 동기화** — order-api.json과 server의 grafana-alerting.yaml이 같아야 하고 후자는 provisioning 잠김·변경 시 Grafana 재기동. _(근거: k8s__server: 규칙은 order-api.json 과 같다; 파일을 고치면 해시가 바뀌어 Grafana가 다시 뜬다)_
- **[기타] liveness 지연 주입의 부작용** — /healthz 지연은 liveness 외에 readiness와 무관하나 단일 워커(workers=1)에서 이벤트 루프를 막는 방식이면 /readyz·주문 처리까지 지연된다. 또 order-api는 tini PID1이라 kill 1 시나리오와 종료 코드(143) 구분 의도가 있어 프로브 종료도 143으로 나타나는지 확인 필요. _(근거: order-api app: workers=1, tini PID 1, 의도: 정상 종료(143)와 OOMKilled(137) 구분)_
- **[미합의 사항] 심각도 라벨(warning/티켓) 미합의** — 현재 규칙 스펙에 심각도 라벨 정의가 없고 관련 합의도 제공 근거에 없다. _(근거: k8s__tools 스펙·합의 목록에 심각도 정책 없음)_
- **[코드-스펙 갭] kube_pod_owner 수집 구성 불명** — observability 스펙에 kube-state-metrics 구성이 없어 지표 수집 위치와 라벨 노출 여부를 확인할 수 없다. _(근거: k8s__observability provides 목록에 해당 항목 없음)_

## 확인 필요 <!-- questions -->

- [ ] liveness 지연 주입은 환경변수(재배포 필요)와 런타임 토글(관리 API 등) 중 무엇으로 할까?
- [ ] 지연 시간과 지속 시간 기본값은 얼마로 하고, 프로브 3회 실패(약 30초+)를 보장하려면 어떻게 설정할까?
- [ ] liveness 시나리오는 어느 저장소·파일에 정의하고 기존 restart 시나리오와 어떻게 구분할까?
- [ ] OrderApiPodRestarting 기준을 CrashLoopBackOff 지속(15분)으로 바꿀까, 현재 10m increase를 유지하고 라벨만 warning으로 둘까?
- [ ] 재시작 알럿을 낮추면 짧은 재시작 10회 시나리오의 알럿 발화 기대는 어떻게 보장할까?
- [ ] 심각도 라벨 이름과 값(예: severity=warning)과 알림 정책 분기를 정의할까?
- [ ] get_annotations 하한 예외는 에이전트 규칙 변경이므로 sero-agent에서 결정할지, 테스트베드는 창 절단 조회를 유지할지?
- [ ] kube_pod_owner를 켜는 구성 위치(kube-state-metrics 설정)와 허용 라벨(owner_kind, owner_name)은 무엇인가?
- [ ] 알럿 규칙 변경 후 eval/mvp/answers.yaml 정답 갱신 책임은 누가 지는가?

## 근거(SSOT) <!-- basis -->

- `raw/sero-testbed/specs/k8s__server` — 식별자 `/healthz`, 식별자 `OrderApiPodRestarting`, 식별자 `loki`
- `raw/sero-agent/specs/docs__runbooks` — 식별자 `CrashLoopBackOff`, 식별자 `OrderApiPodRestarting`, 식별자 `kube_pod_container_status_restarts_total`
- `raw/sero-testbed/specs/k8s__base` — 식별자 `/healthz`, 식별자 `order-api`, 별칭·의도 'order-api 배포'
- `raw/sero-testbed/specs/k8s__tools` — 식별자 `OrderApiPodRestarting`, 별칭·의도 '알럿 규칙', 별칭·의도 '알럿 웹훅 수신 내용을 확인하려면'
- `raw/sero-order-api/specs/app` — 식별자 `/healthz`, 식별자 `CREATED`, 식별자 `status`
- `raw/sero-payment-mock/specs/app` — 식별자 `/healthz`, 식별자 `reason`, 식별자 `status`
- 모델 claude-sonnet-5-5 · 토큰 in 21,711 / out 3,475
