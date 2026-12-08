# One image per dashboard:  docker build -f deploy/Dockerfile --build-arg APP=admin .
# Next.js standalone output -> runs as non-root on a read-only root filesystem (k8s chart).
ARG NODE_IMAGE=node:22-alpine

FROM ${NODE_IMAGE} AS build
ARG APP
# NEXT_PUBLIC_* are baked in at build time
ARG NEXT_PUBLIC_USE_MOCKS=0
ARG NEXT_PUBLIC_TRACKING_WS_URL=""
ENV NEXT_TELEMETRY_DISABLED=1 \
    NEXT_PUBLIC_USE_MOCKS=${NEXT_PUBLIC_USE_MOCKS} \
    NEXT_PUBLIC_TRACKING_WS_URL=${NEXT_PUBLIC_TRACKING_WS_URL}
RUN corepack enable
WORKDIR /repo
COPY . .
RUN test -n "$APP" && pnpm install --frozen-lockfile \
 && pnpm turbo run build --filter=@masafa/${APP}

FROM ${NODE_IMAGE}
ARG APP
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0 APP=${APP}
WORKDIR /app
COPY --from=build --chown=1000:1000 /repo/apps/${APP}/.next/standalone ./
COPY --from=build --chown=1000:1000 /repo/apps/${APP}/.next/static ./apps/${APP}/.next/static
USER 1000
EXPOSE 3000
CMD ["sh", "-c", "exec node apps/$APP/server.js"]
