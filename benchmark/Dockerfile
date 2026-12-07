FROM node:22-bookworm
RUN apt-get update && apt-get install -y --no-install-recommends postgresql iproute2 openssl util-linux && rm -rf /var/lib/apt/lists/*
WORKDIR /opt/api
COPY api/ ./
RUN npm ci --omit=dev
WORKDIR /opt/simulator
COPY simulator/ ./
RUN mkdir -p /etc/mikrotik-manager/trust /lab && chmod 755 /lab
ENTRYPOINT ["bash","/opt/simulator/benchmark/entrypoint.sh"]
