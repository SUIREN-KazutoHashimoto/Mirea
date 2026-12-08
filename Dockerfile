FROM node:24.19.0-bookworm-slim AS build
WORKDIR /app
RUN npm install --global pnpm@11.25.0
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
COPY patches ./patches
RUN pnpm install --frozen-lockfile
COPY web ./web
COPY server/video-types.js ./server/video-types.js
COPY server/audio-types.js ./server/audio-types.js
COPY server/playlist-kind.js ./server/playlist-kind.js
COPY server/name-rules.js ./server/name-rules.js
COPY server/error-diagnostic-schema.js ./server/error-diagnostic-schema.js
COPY vite.config.js ./
COPY scripts/pwa-icons.mjs ./scripts/pwa-icons.mjs
COPY scripts/third-party-notices.mjs ./scripts/third-party-notices.mjs
COPY third-party ./third-party
RUN pnpm build

FROM node:24.19.0-bookworm-slim AS dependencies
WORKDIR /app
RUN npm install --global pnpm@11.25.0
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
COPY patches ./patches
RUN pnpm install --prod --frozen-lockfile

FROM node:24.19.0-bookworm-slim AS ai-build
ARG AI_BACKENDS=both
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates git cmake make g++ python3 python3-venv python3-dev libsndfile1 libvulkan-dev glslc spirv-headers && rm -rf /var/lib/apt/lists/*
WORKDIR /build
COPY ai/runtime-versions.json ai/executor.c ./ai/
COPY scripts/build-ai-engines.mjs ./scripts/
RUN node scripts/build-ai-engines.mjs --accept-runtime-licenses --backend=$AI_BACKENDS --destination=/app/ai/bin

FROM node:24.19.0-bookworm-slim AS ai-music-build
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates python3 python3-venv python3-dev build-essential libsndfile1 && rm -rf /var/lib/apt/lists/*
WORKDIR /build
COPY ai/music-requirements.txt ai/collect-notices.py ./ai/
COPY scripts/install-ai-music.mjs ./scripts/
RUN node scripts/install-ai-music.mjs --accept-runtime-licenses --destination=/app/ai/bin

FROM node:24.19.0-bookworm-slim AS sandbox-build
RUN apt-get update && apt-get install -y --no-install-recommends gcc libc6-dev linux-libc-dev && rm -rf /var/lib/apt/lists/*
COPY container/launcher.c /build/launcher.c
RUN gcc -std=c11 -O2 -Wall -Wextra -Werror -D_FORTIFY_SOURCE=2 -fstack-protector-strong -fPIE -pie -Wl,-z,relro,-z,now -o /build/mirea-launch /build/launcher.c

FROM node:24.19.0-bookworm-slim AS runtime
ARG VCS_REF=unknown
ARG VERSION=3.0.0-beta
LABEL org.opencontainers.image.title="Mirea" \
      org.opencontainers.image.description="Shared video, audio and book library" \
      org.opencontainers.image.source="https://github.com/SUIREN-KazutoHashimoto/Mirea" \
      org.opencontainers.image.licenses="Apache-2.0" \
      org.opencontainers.image.revision=$VCS_REF \
      org.opencontainers.image.version=$VERSION
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates fontconfig fonts-noto-cjk ffmpeg python3 libsndfile1 libgomp1 libvulkan1 mesa-vulkan-drivers && apt-get clean && rm -rf /var/lib/apt/lists/*
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3000 DATA_DIR=/data XDG_CACHE_HOME=/tmp/mirea-cache SQLITE_TMPDIR=/tmp
WORKDIR /app
COPY --from=sandbox-build /build/mirea-launch /usr/local/bin/mirea-launch
# Runtime users must not own executable code, including the default UID 1000.
COPY --from=dependencies /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY --from=ai-build /app/ai/bin ./ai/bin
COPY --from=ai-music-build /app/ai/bin/music ./ai/bin/music
COPY --from=ai-music-build /app/ai/bin/notices ./ai/bin/notices
COPY ai/music.py ai/neighborhood.py ai/chorus_refinement.py ./ai/
COPY server ./server
COPY package.json LICENSE ./
COPY third-party ./third-party
COPY scripts/prepare-media-storage.mjs scripts/render-radio-dynamic.py scripts/radio_voicevox_capi.py ./scripts/
RUN chmod -R go-w /app /usr/local/bin/mirea-launch && mkdir -p /data /media && chown node:node /data /media
USER 1000:1000
VOLUME ["/data"]
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD ["node", "server/healthcheck.mjs"]
ENTRYPOINT ["/usr/local/bin/mirea-launch"]
CMD ["/usr/local/bin/node", "/app/server/container-entry.mjs"]
