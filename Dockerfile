FROM oven/bun:1.2.18 AS base
WORKDIR /app

FROM base AS deps
RUN apt-get update \
  && apt-get install -y --no-install-recommends python3 make g++ \
  && rm -rf /var/lib/apt/lists/*
ENV PYTHON=/usr/bin/python3
COPY package.json bun.lock ./
RUN --mount=type=cache,target=/root/.bun bun install --frozen-lockfile --ignore-scripts

FROM deps AS dev
COPY . .
EXPOSE 3000
CMD ["bun", "run", "dev", "--host", "0.0.0.0", "--port", "3000"]

FROM deps AS build
COPY . .
RUN bun run postinstall && bun run build

FROM oven/bun:1.2.18-slim AS prod
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/.output ./.output
USER bun
EXPOSE 3000
CMD ["bun", ".output/server/index.mjs"]
