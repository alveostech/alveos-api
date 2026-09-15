# Development Workflow — alveos-api

Stack reference: `~/.claude/STANDALONE_API_V1.md`. This file only covers workflow specifics for this repo (commands, order of operations, gotchas).

## Local Environment

1. `docker compose up -d` — starts Postgres (`alveos_postgres`, port `POSTGRES_PORT`, default `5432`) and MinIO (`alveos-minio`, API on `MINIO_API_PORT`/9000, console on `MINIO_CONSOLE_PORT`/9001). Data persisted in `./pg-data` and `./s3-data` (bind mount, ignored by git/docker via `.dockerignore`).
2. `.env` copied from `.env.sample` — the defaults match `docker-compose.yml`, no need to edit them for local development.
3. `npm run migrate` — applies existing migrations in `migrations/` (drizzle-kit).
4. `npm run dev` — `nodemon` watching `src/` (extensions `ts,js,json`, see `nodemon.json`) that relaunches `npm start` (`node --import tsx .`) on every change. No intermediate build/dist step.

For a single start without watch: `npm start`.

## Drizzle schema change cycle

Order to follow, always in this sequence:

1. Modify/create the table in `src/schemas/<Name>Table.ts` (pattern: `pgTable(...)` + export of `<Name>Schema`/`New<Name>Schema` via `$inferSelect`/`$inferInsert`).
2. If the table is new, add it to the barrel `src/schemas/index.ts` (`export * from "./<Name>Table"`) and to `relations.ts` (even with empty relations `{}` if it has none).
3. `npm run makemigrations` (drizzle-kit generate) — generates the migration in `migrations/`. **Do not hand-edit** the generated `migration.sql`/`snapshot.json` files.
4. `npm run migrate` — applies the migration to local Postgres.
5. If a CRUD service is needed for the new table, add it to `src/config/services.ts` with `CrudMixin({ target, pk, defaultOrder, ... })`.
6. If the table needs to be exposed via API, create the response schema in `src/schemas/<domain>.ts` with `selectSchema(table)` + `zodToJsonSchema(...)` (see `users.ts` as reference, including the `.pick()`/`.extend()` example).

`npm run studio` opens Drizzle Studio to inspect the current DB — useful to verify state after a migration, not part of the change cycle.

## Adding a route

1. One file per operation inside `src/routes/<domain>/`, named descriptively after the action (e.g. `listUsers.ts`, `getUser.ts`), exporting a function `(server: JsonSchemaFastifyInstance) => { server.route({...}) }`.
2. Path and method follow the POST-only, action-named convention for domain routes (see `~/.claude/STANDALONE_API_V1.md`): `POST /<domain>/<action>`, all input in the body even when it would "naturally" be a path/query param.
3. `schema.tags` (domain name) and `schema.operationId` (unique, camelCase, e.g. `getUser`) **always present** — `operationId` becomes the generated method name in the SDK.
4. If the file is new, import it and register it in `src/routes/<domain>/<domain>Router.ts` inside `server.register(async instance => {...}, { prefix: "/<domain>" })`.
5. If the domain router is new, import it and call it in `src/index.ts` alongside the others (`registerXRoute(server)`), in the `// ROUTES` section.
6. Service invoked once at module level in the route file (`const xxxService = service("slug")`), never inside the handler.

## Regenerating the SDK and aligning tests

The SDK (`sdk/api.ts`) is generated, not to be hand-edited.

1. With the server running via `npm run dev` (so `/schema` is reachable), run `npm run generate:sdk` — regenerates `sdk/api.ts` from the live OpenAPI schema at `http://localhost:8000/schema`.
2. `sdk/client.ts` (not generated, maintained by hand) configures the axios client used by both the SDK and the tests.
3. Tests in `tests/*.ts` use `node:test` + the generated SDK (`import client from "$sdk/client"`), **never direct calls to handlers** — every new route must be accompanied by at least one test that goes through the SDK.
4. Adding a test for a new route therefore requires: route implemented → server restarted (nodemon does this automatically) → `npm run generate:sdk` → write the test in `tests/<domain>.ts` (create it if the domain is new) using the generated method (`client.<domain>.<operationId>(...)`).

## Testing

- `npm test` — runs all files in `tests/*.ts`.
- `npm test --name=<pattern>` — runs only the tests whose name matches `<pattern>` (uses `node:test`'s `--test-name-pattern` under the hood, see the `test` script in `package.json`).
- Tests assume Postgres/MinIO are up (`docker compose up -d`) and the server reachable for the SDK — if the server isn't listening, axios requests fail at the network level, not with a readable application error.

## Static verification before considering a task done

Per global directive (`~/.claude/CLAUDE.md`): never start dev server/docker/browser autonomously. Before marking a task as done:

1. `npm run lint` — lint and typecheck are separate in this repo: ESLint uses `projectService: true` (type-checked), so it catches many type errors too, but it doesn't replace a full typecheck.
2. Typecheck: there's no dedicated script in `package.json` — use `npx tsc --noEmit` (the project is `noEmit: true` by itself, consistent with running via `tsx`).
3. `npm run lint:fix` only if explicitly requested or to fix violations introduced by your own change — don't run a fix-all on files untouched by the current task.

## Object storage: adding a bucket

1. Add the entry to `bucketConfigs` in `src/config/buckets.ts` (`bucketName`, `key: (...) => string` typed on the arguments that identify the object, optional `prefix`) — follow the commented example already present in the file.
2. Access from any route/service via `S3("slug")`, never instantiating `S3BucketClient` directly.
3. MinIO credentials (`MINIO_ROOT_USER`/`MINIO_ROOT_PASSWORD`) are read by the AWS SDK via standard environment variables, not from `src/env/`: if dedicated env vars are needed for buckets, follow the Zod pattern already used in `src/env/db.ts` (new file in `src/env/`, exported from `src/env/index.ts`).

## Known gotchas

- `CrudMixin.ts` has multiple `/* eslint-disable */` at the top for the `any`s at the edges of generic Drizzle calls — this is intentional (see comment at the top of the file), don't remove them or try to "better" type that part without a strong reason.
- `json-schema-to-ts`'s `FromSchema<>` can't infer a precise type from schemas derived via `zodToJsonSchema` (they aren't literal `const`). For a service's return type, use `Awaited<ReturnType<typeof xxxService.get>>` instead of trying to derive it from the response JSON Schema.
- Migrations in `migrations/` have names generated by drizzle-kit (e.g. `20260819135016_deep_darwin`) — don't rename them by hand.
- `pg-data/` and `s3-data/` are data persisted by the containers, never commit or manually clean them without reason (equivalent to an `rm -rf` of the local DB/buckets).
- **Always `return reply.send(...)` in async handlers, never a bare `reply.send(...)`.** Without the `return`, the handler's promise resolves to `undefined` *after* `send` already started Fastify's `onSend` hook chain; if that chain is still pending an async step (e.g. `@fastify/session` persisting the session — it does this on every authenticated request by default via `rolling: true`), Fastify's `wrapThenable` can call `reply.send()` a second time when the handler's promise settles, crashing with `ERR_HTTP_HEADERS_SENT` or, silently, truncating the response to `200` with an empty body. Only reproduces when logged in (anonymous sessions skip the session-save step, so there's no async delay to race). Affected routes have all been fixed to `return reply.send(...)` — keep the pattern for every new handler.
