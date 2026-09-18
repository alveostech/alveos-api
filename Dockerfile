# syntax=docker/dockerfile:1

FROM node:24-alpine AS base
WORKDIR /app

# argon2 is a native module and musl has no guaranteed prebuilt binary,
# so the toolchain has to be here when npm ci runs. It stays out of the
# final stage, which only copies the resulting node_modules.
FROM base AS deps
RUN apk add --no-cache python3 make g++
COPY package.json package-lock.json ./
RUN npm ci

FROM base AS dev
ENV NODE_ENV=development
COPY --from=deps /app/node_modules ./node_modules
COPY . .

EXPOSE 8000

# -L is nodemon's legacy (polling) watch: inotify events don't cross a
# bind mount from a Windows host, so without it nothing ever restarts.
CMD [ "npm", "run", "dev", "--", "-L" ]
