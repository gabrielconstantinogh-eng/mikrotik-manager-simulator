#!/usr/bin/env bash
set -euo pipefail
# This image must run with --network none. Fail closed if a non-loopback
# interface or a default route exists. The lab IP is private to this namespace.
test "$(ip -o link show | wc -l)" -eq 1
test -z "$(ip route show default)"
ip link set lo up
ip addr add 10.10.0.2/32 dev lo
export SIM_HOST=10.10.0.2
export SIM_COUNT=${SIM_COUNT:-10} SIM_WANS=${SIM_WANS:-2} SIM_PEERS=${SIM_PEERS:-5}
export SIM_BASE_PORT=18443 SIM_PASSWORD=$(openssl rand -hex 24) SIM_ADMIN_TOKEN=$(openssl rand -hex 24)
export EQUIPMENT_ENCRYPTION_KEY=$(openssl rand -base64 32)
export DB_HOST=/lab/socket DB_PORT=5432 DB_NAME=sim_benchmark DB_USER=postgres DB_PASSWORD=
export SIM_TLS_KEY=/lab/server.key SIM_TLS_CERT=/lab/server.crt
install -d -o postgres -g postgres -m 700 /lab/pg /lab/socket
# Reserve extra server slots only when the experimental pool is enlarged.
# Keep the original server limit for baseline runs.
pool_max=${DB_POOL_MAX:-10}
[[ "$pool_max" =~ ^([1-3][0-9]|40)$ ]] || { echo "Invalid DB_POOL_MAX" >&2; exit 1; }
pg_max=30
if (( pool_max + 8 > pg_max )); then pg_max=$((pool_max + 8)); fi
PG_BIN=$(dirname "$(find /usr/lib/postgresql -name initdb -type f | head -1)")
runuser -u postgres -- "$PG_BIN/initdb" -D /lab/pg --auth=trust >/dev/null
runuser -u postgres -- "$PG_BIN/pg_ctl" -D /lab/pg -l /lab/pg/postgres.log -o "-h '' -k /lab/socket -p 5432 -c shared_buffers=64MB -c max_connections=$pg_max" -w start >/dev/null
cleanup() {
  if [[ -n ${sim_pid:-} ]]; then kill "$sim_pid" 2>/dev/null || true; wait "$sim_pid" 2>/dev/null || true; fi
  runuser -u postgres -- "$PG_BIN/pg_ctl" -D /lab/pg -m fast -w stop >/dev/null || true
}
trap cleanup EXIT
# Only synthetic credentials and disposable DB. No host volumes.
chmod 755 /lab/socket
runuser -u postgres -- "$PG_BIN/createdb" -h /lab/socket sim_benchmark
for migration in /opt/api/migrations/*.sql; do
  runuser -u postgres -- "$PG_BIN/psql" -h /lab/socket -d sim_benchmark -X -v ON_ERROR_STOP=1 -q -f "$migration"
done
if [[ ${BENCH_MODE:-benchmark} == integration ]]; then
  # Dedicated, network-isolated cluster created above. No production URL.
  export MONITORING_TEST_DATABASE_URL='postgresql://postgres@localhost/sim_benchmark?host=%2Flab%2Fsocket'
  runuser -u node -- node --test --test-concurrency=1 \
    /opt/simulator/benchmark/lock-integration.test.js \
    /opt/api/tests/monitoring/storage/storageOptimization.test.js
  exit 0
fi
if [[ ${BENCH_MODE:-benchmark} == retention ]]; then
  runuser -u node -- node /opt/simulator/benchmark/retention.js
  exit 0
fi
test "${BENCH_MODE:-benchmark}" = benchmark
openssl req -x509 -newkey rsa:2048 -nodes -days 2 -subj /CN=simulator-lab -addext 'subjectAltName=IP:10.10.0.2,IP:127.0.0.1' -keyout "$SIM_TLS_KEY" -out "$SIM_TLS_CERT" 2>/dev/null
chmod 644 "$SIM_TLS_CERT"
chown node:node "$SIM_TLS_KEY"
chmod 600 "$SIM_TLS_KEY"
cp "$SIM_TLS_CERT" /etc/mikrotik-manager/trust/routeros-ca.crt.pem
chmod 644 /etc/mikrotik-manager/trust/routeros-ca.crt.pem
runuser -u node -- node /opt/simulator/src/server.js &
sim_pid=$!
# Wait for the actual admin endpoint and all listeners to be ready.
for i in $(seq 1 30); do
  if runuser -u node -- node /opt/simulator/benchmark/control.js ready >/dev/null 2>&1; then break; fi
  sleep 1
done
runuser -u node -- node /opt/simulator/benchmark/control.js ready >/dev/null
runuser -u node -- node /opt/simulator/benchmark/run.js
