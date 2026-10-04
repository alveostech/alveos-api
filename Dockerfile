FROM node:24-alpine

# pnpm at the version pinned in package.json's `packageManager`
RUN corepack enable

WORKDIR /app

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile

COPY . .

EXPOSE 8000

CMD [ "pnpm", "start" ]
