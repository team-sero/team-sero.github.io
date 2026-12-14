# G-8 사건 묶기 평가 — direct / shared / directional

> 시뮬레이터에서 **실제로 발화한 알럿**으로 사건을 만들어 세 방식으로 묶고, 정답 묶음과 짝 단위로 비교한다(LLM 없음). 정답 묶음은 평가 쪽(`sero/replay/grouping_eval.py`)만 갖고 `sero/agent`·`sero/testbed`·`sero/executor` 는 읽지 않는다.

- 재생성: `python -m sero.replay.grouping_eval --out docs/reports/G-8-grouping.md` (시험이 이 파일이 최신인지 확인한다)
- 설정: 호출 관계 창 300초, 같은 서비스 창 600초(directional 만), 시뮬레이터 seed 42·warmup 1800초
- direct = 직접 이웃(방향 없음)이면 묶는다. shared = direct + 공통 이웃(형제)도 묶는다. directional = 호출 방향을 보고 **둘 다 울린** 직접 호출 관계(call)와 같은 서비스(same_service)만 잇고 형제는 묶지 않는다(현재 기본).

## 요약 (사례 합계)

| 방식 | 사례 정답 | 짝 정밀도 | 짝 재현율 | 과다 묶음률 | 과소 묶음률 |
|---|---|---|---|---|---|
| direct(직접 이웃) | 5/5 | 100% (16/16) | 100% (16/16) | 0% (0/7) | 0% (0/7) |
| shared(공통 이웃) | 3/5 | 89% (16/18) | 100% (16/16) | 40% (2/5) | 0% (0/7) |
| directional(방향, 기본) | 5/5 | 100% (16/16) | 100% (16/16) | 0% (0/7) | 0% (0/7) |

- 짝 정밀도 = 한 묶음에 넣은 사건 쌍 중 정답 쌍의 비율, 짝 재현율 = 정답 쌍 중 한 묶음에 넣은 비율.
- 과다 묶음률 = 서로 다른 정답 묶음을 하나로 합친 예측 묶음 / 예측 묶음 수, 과소 묶음률 = 여러 예측 묶음으로 쪼갠 정답 묶음 / 정답 묶음 수.
- `-` = 분모가 0(그 방식이 쌍을 하나도 만들지 않았다 등).

## 사례 × 방식 (정답 여부)

| 사례 | 정답 묶음 | direct(직접 이웃) | shared(공통 이웃) | directional(방향, 기본) |
|---|---|---|---|---|
| `single` | {product-catalog} | **정답** {product-catalog} | **정답** {product-catalog} | **정답** {product-catalog} |
| `compound-with-checkout` | {checkout, frontend, payment, product-catalog, recommendation} | **정답** {checkout, frontend, payment, product-catalog, recommendation} | **정답** {checkout, frontend, payment, product-catalog, recommendation} | **정답** {checkout, frontend, payment, product-catalog, recommendation} |
| `compound-without-checkout` | {payment} · {product-catalog} | **정답** {payment} · {product-catalog} | **오답** {payment, product-catalog} | **정답** {payment} · {product-catalog} |
| `cascade` | {checkout, frontend, product-catalog, recommendation} | **정답** {checkout, frontend, product-catalog, recommendation} | **정답** {checkout, frontend, product-catalog, recommendation} | **정답** {checkout, frontend, product-catalog, recommendation} |
| `sibling` | {ad} · {product-catalog} | **정답** {ad} · {product-catalog} | **오답** {ad, product-catalog} | **정답** {ad} · {product-catalog} |

## 사례 설명

| 사례 | 시나리오 | 시뮬레이터가 실제로 낸 알럿 | 사건으로 쓴 알럿 | 비고 |
|---|---|---|---|---|
| `single` | `sc.cpu-throttling` | CPUThrottlingHigh/product-catalog | 전부 | 단일 장애 — product-catalog CPU 스로틀링. 사건 하나 — 묶을 것이 없다 |
| `compound-with-checkout` | `sc.compound-flag-catalog` | SeroHigh5xxRate/checkout, SeroHigh5xxRate/frontend, SeroHigh5xxRate/payment, SeroHigh5xxRate/product-catalog, SeroHigh5xxRate/recommendation | 전부 | 복합 장애, checkout 알럿 있음. 시뮬레이터가 낸 알럿 전부 — 두 원인이 checkout 을 거쳐 이어진다 |
| `compound-without-checkout` | `sc.compound-flag-catalog` | SeroHigh5xxRate/checkout, SeroHigh5xxRate/frontend, SeroHigh5xxRate/payment, SeroHigh5xxRate/product-catalog, SeroHigh5xxRate/recommendation | SeroHigh5xxRate/payment, SeroHigh5xxRate/product-catalog | 복합 장애, checkout 알럿 없음. 상위 알럿(checkout·frontend·recommendation)이 아직 없는 상황 — 두 원인은 서로 호출하지 않는 형제 |
| `cascade` | `sc.cascade-node-proxy-downstream` | SeroHigh5xxRate/checkout, SeroHigh5xxRate/frontend, SeroHigh5xxRate/product-catalog, SeroHigh5xxRate/recommendation | 전부 | 연쇄 장애 — 노드 압박 → frontend → product-catalog. 시뮬레이터가 낸 알럿 전부 — 호출 경로로 이어진다 |
| `sibling` | `sc.sibling-ad-catalog-independent` | SeroHigh5xxRate/ad, CPUThrottlingHigh/product-catalog | 전부 | 형제 서비스 동시 독립 장애 — ad 5xx + product-catalog 스로틀링. 둘 다 frontend 하위(공통 호출자), 서로 호출하지 않고 frontend 알럿 없음 |

## direct(직접 이웃) — 사례별

| 사례 | 정답 | 예측 묶음 | 정밀도 | 재현율 | 과다 | 과소 | 이은 관계 |
|---|---|---|---|---|---|---|---|
| `single` | 정답 | {product-catalog} | - | - | 0 | 0 | - |
| `compound-with-checkout` | 정답 | {checkout, frontend, payment, product-catalog, recommendation} | 100% | 100% | 0 | 0 | checkout-frontend:neighbor, checkout-payment:neighbor, checkout-product-catalog:neighbor, frontend-product-catalog:neighbor, frontend-recommendation:neighbor, product-catalog-recommendation:neighbor |
| `compound-without-checkout` | 정답 | {payment} · {product-catalog} | - | - | 0 | 0 | - |
| `cascade` | 정답 | {checkout, frontend, product-catalog, recommendation} | 100% | 100% | 0 | 0 | checkout-frontend:neighbor, checkout-product-catalog:neighbor, frontend-product-catalog:neighbor, frontend-recommendation:neighbor, product-catalog-recommendation:neighbor |
| `sibling` | 정답 | {ad} · {product-catalog} | - | - | 0 | 0 | - |

## shared(공통 이웃) — 사례별

| 사례 | 정답 | 예측 묶음 | 정밀도 | 재현율 | 과다 | 과소 | 이은 관계 |
|---|---|---|---|---|---|---|---|
| `single` | 정답 | {product-catalog} | - | - | 0 | 0 | - |
| `compound-with-checkout` | 정답 | {checkout, frontend, payment, product-catalog, recommendation} | 100% | 100% | 0 | 0 | checkout-frontend:neighbor, checkout-payment:neighbor, checkout-product-catalog:neighbor, checkout-recommendation:shared:frontend, frontend-payment:shared:checkout, frontend-product-catalog:neighbor, frontend-recommendation:neighbor, payment-product-catalog:shared:checkout, product-catalog-recommendation:neighbor |
| `compound-without-checkout` | **오답** | {payment, product-catalog} | 0% | - | 1 | 0 | payment-product-catalog:shared:checkout |
| `cascade` | 정답 | {checkout, frontend, product-catalog, recommendation} | 100% | 100% | 0 | 0 | checkout-frontend:neighbor, checkout-product-catalog:neighbor, checkout-recommendation:shared:frontend, frontend-product-catalog:neighbor, frontend-recommendation:neighbor, product-catalog-recommendation:neighbor |
| `sibling` | **오답** | {ad, product-catalog} | 0% | - | 1 | 0 | ad-product-catalog:shared:frontend |

## directional(방향, 기본) — 사례별

| 사례 | 정답 | 예측 묶음 | 정밀도 | 재현율 | 과다 | 과소 | 이은 관계 |
|---|---|---|---|---|---|---|---|
| `single` | 정답 | {product-catalog} | - | - | 0 | 0 | - |
| `compound-with-checkout` | 정답 | {checkout, frontend, payment, product-catalog, recommendation} | 100% | 100% | 0 | 0 | checkout-frontend:call, checkout-payment:call, checkout-product-catalog:call, frontend-product-catalog:call, frontend-recommendation:call, product-catalog-recommendation:call |
| `compound-without-checkout` | 정답 | {payment} · {product-catalog} | - | - | 0 | 0 | - |
| `cascade` | 정답 | {checkout, frontend, product-catalog, recommendation} | 100% | 100% | 0 | 0 | checkout-frontend:call, checkout-product-catalog:call, frontend-product-catalog:call, frontend-recommendation:call, product-catalog-recommendation:call |
| `sibling` | 정답 | {ad} · {product-catalog} | - | - | 0 | 0 | - |

## 읽는 법·한계

- shared 는 공통 이웃만 같아도 묶어 형제 서비스를 하나로 합친다(과다 묶음 2/5). directional 은 형제를 묶지 않아 과다 묶음이 0/7 이다.
- direct 와 directional 의 차이는 *형제를 묶는가*가 아니라 *방향·창*이다. 이 사례 세트에서는 둘이 같은 묶음을 내지만(시뮬레이터 알럿이 모두 같은 시각), direct 는 방향을 몰라 원인 후보·하위 알럿을 표시하지 못하고 창이 하나(300초)뿐이다 — 이런 차이는 단위 시험(`tests/sero/test_p2_grouping_v2.py`)이 본다.
- 합계 사례 정답: direct 5/5, shared 3/5, directional 5/5.
- 시뮬레이터는 알럿을 같은 시각에 평가하므로 사건 시작 시각이 거의 같다. 이 표는 *누구와 묶는가*(관계 규칙)를 평가하고, 시간 창 경계는 평가하지 않는다.
- `compound-without-checkout` 은 시뮬레이터 알럿에서 상위 알럿을 걸러낸 가정 사례다(실제 시뮬레이터는 상위 알럿을 같은 시각에 모두 울린다). 「checkout 알럿이 없으면 형제 둘이므로 따로」라는 합의가 정답이다.
- 노드 관계(`same_node`)는 이 표에 넣지 않았다: 같은 노드는 묶음 근거가 아니다 — 노드 알럿·압박 조건이 있을 때만 잇고(단위 시험), **테스트베드 k3d 는 노드가 1개라 모든 파드가 같은 노드**이므로 노드 압박 신호 없이 같은 노드로 묶으면 모든 사건이 한 묶음이 된다. 테스트베드에 노드 조건 지표가 확인되기 전까지 같은 노드 묶기는 노드 알럿이 있을 때만 동작한다.
- 사례 5건은 작은 세트다 — 방식의 우열을 일반화하지 말고 *어떤 구조에서 틀리는가*를 보는 용도로 읽는다.
