
## 현재 스펙 <!-- spec -->

# k8s/local

로컬 k3d용 묶음. `kubectl apply -k k8s/local`.

* resources: `../base`, `../observability`. observability에 Mimir, Loki, Tempo, Grafana가 들어 있다.
* images: `sero-order-api` → `dev`, `sero-payment-mock` → `dev` (`k3d image import`로 넣은 이미지)
* `k8s/tools`는 포함하지 않는다. 따로 올리고 내린다.

## 변경 이력 <!-- changelog -->

- 2026-11-03 · [push 3f86f7b..668596a](https://github.com/team-sero/sero-testbed/commit/668596a8caa056129cfe17fdf5a0395bf4db43ee) `668596a8caa0` — 묶음 주석에 Tempo를 반영했다. 동작은 observability 리소스를 통해 Tempo가 같이 올라간다. (결정 배경: `raw/sero-testbed/pushes/3f86f7b-668596a`)
- 2026-10-18 · [push bbfaf71..479673f](https://github.com/team-sero/sero-testbed/commit/479673f6b75d46de78619a0e2bd8727bfd286be7) `479673f6b75d` — 로컬 k3d용 kustomization을 추가했다. base와 observability를 묶고 dev 태그 이미지를 쓴다. (결정 배경: `raw/sero-testbed/pushes/bbfaf71-479673f`)
