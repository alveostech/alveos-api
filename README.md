# Alveos API

## Required Knowledge

To effectively use this repository, it is recommended that you have a basic understanding of the following:

- [TypeScript](https://www.typescriptlang.org/): a  typed programming language that builds on JavaScript
- [Fastify](https://fastify.io/): a fast web framework for Node.js, ideal for building APIs
- [OpenAPI specification](https://swagger.io/specification/): a industry standard specification for building APIs
- [JSON Schema](https://json-schema.org/): a vocabulary that allows you to validate, annotate, and define the structure of JSON data
- [TS Type inference](https://www.typescriptlang.org/docs/handbook/type-inference.html): a TypeScript feature that allows the compiler to infer types based on the context without explicit type annotations
- [TS Structural typing](https://www.typescriptlang.org/docs/handbook/type-compatibility.html): the TypeScript type system that determines type compatibility based on the structure of the types

## Requirements

- Node.js 24.x or higher
- Docker (for Postgres and MinIO via `docker-compose.yml`)

## Setup

1. Clone the repository

```bash
git clone https://github.com/alveostech/alveos-api.git
cd alveos-api
```

2. Install dependencies

```bash
pnpm install
```

3. Copy `.env.sample` to `.env` and adjust the values if needed (the defaults work with the `docker-compose.yml` services as-is)

```bash
cp .env.sample .env
```

4. Start Postgres and MinIO

```bash
docker compose up -d
```

5. Apply database migrations

```bash
pnpm migrate
```

6. Run the development server

```bash
pnpm dev
```

The server is now listening on `http://localhost:8000`. `pnpm dev` watches `src/` and restarts on changes (via `nodemon`); use `pnpm start` instead for a single run without watching.

## Usage

The API exposes many routes that demonstrate the use of JSON Schema for input validation, OpenAPI documentation, and TypeScript type enforcement.

The following routes are available on `http://localhost:8000`:

- `GET /` - Health check route
- `GET /docs` - OpenAPI web documentation with [Redoc](https://redocly.com/docs/redoc)
- `GET /schema` - OpenAPI schema
- `POST /users/list` - Get all users
- `POST /users/get` - Get a user by id (`id` passed in the request body)

Domain routes (everything under `/users`) follow a POST-only, action-named convention: every operation is a `POST` request with a descriptive path (`/list`, `/get`, ...) and all input — including what would otherwise be a URL param — goes in the request body. Infra routes (health check, docs, schema) stay `GET`, since they're not domain operations.

## SDK Generation

The repository includes a script to generate an SDK based on the OpenAPI schema. To generate the SDK, run the following command:

```bash
pnpm generate:sdk
```

This command generates the sdk file in `sdk/api.ts` that contains all the routes and types defined in the OpenAPI schema.

The client used in the SDK is [axios](https://axios-http.com/) and can be configured in the `sdk/client.ts` file.

## Database

The repository uses [Drizzle ORM](https://orm.drizzle.team/) on Postgres, with a `CrudMixin` service factory (`src/utils/drizzle/CrudMixin.ts`) that generates typed CRUD services from Drizzle table schemas. Services are declared centrally in `src/config/services.ts` and accessed via `service("slug")` (`src/utils/service.ts`).

Response JSON Schemas (used for Fastify validation/serialization and OpenAPI docs) don't need to be hand-written per entity: `tableToJsonSchema` (`src/utils/drizzle/jsonSchema.ts`) derives one from a Drizzle table via `drizzle-zod` + Zod's native `toJSONSchema()` (see `src/schemas/users.ts`). Because the derived schema isn't a `const`-literal, `json-schema-to-ts`'s `FromSchema<>` can't infer a precise TS type from it — for the compile-time type of what a service call returns, rely on the `CrudMixin` service's own inferred return type instead (e.g. `Awaited<ReturnType<typeof usersService.get>>`).

Postgres itself and the initial migration are covered in [Setup](#setup) above. Day-to-day commands:

- After changing a schema in `src/schemas/`, generate a new migration:

```bash
pnpm makemigrations
```

- Inspect the database with Drizzle Studio:

```bash
pnpm studio
```

## Object storage

The repository includes a [MinIO](https://min.io/) service in `docker-compose.yml` (S3-compatible, for local development, started as part of [Setup](#setup)) and an `S3` abstraction (`src/utils/S3/`) that mirrors the `CrudMixin` pattern: buckets are declared in `src/config/buckets.ts` and accessed via `S3("slug")`.

MinIO exposes the S3 API on `MINIO_API_PORT` (default `9000`) and the web console on `MINIO_CONSOLE_PORT` (default `9001`).

`bucketConfigs` is empty by default — add an entry there once you have a real bucket to declare.

## Language model (local, no AWS)

Source review, the assistant, reply drafts and article drafts call the Claude Messages API at `ANTHROPIC_BASE_URL` (`LLM_PROVIDER=anthropic`). Locally that's a small proxy that answers through the Claude Code CLI with your own login, so no API key and no AWS:

```bash
pnpm claude-proxy   # http://localhost:8787, needs `claude` on the PATH and logged in
```

`.env`: `LLM_PROVIDER=anthropic`, `ANTHROPIC_BASE_URL=http://localhost:8787`, `LLM_MODEL=claude-opus-5-5` (any model the CLI accepts). `LLM_PROVIDER=none` turns those features off: their routes answer 503, and article drafts fall back to the template. Embeddings stay `EMBEDDING_PROVIDER=fake` locally.

## Tests

To run the tests, use the following command:

```bash
pnpm test
```

Run them with the API started with `LLM_PROVIDER=none`: the article-draft test checks the template, not a text written by the model.

## Linting

The repository uses [ESLint](https://eslint.org/) with the same rule set as the Polarity v2 monorepo boilerplate (`typescript-eslint` strict type-checked + `@stylistic`), with JSX-specific rules dropped since this repo has no JSX.

```bash
pnpm lint
pnpm lint:fix
```

## Additional Key Resources

These are key resources directly related to the technologies and tools used in this repository.

- [Fastify Type providers](https://fastify.dev/docs/latest/Reference/Type-Providers/)
- [Fastify json-schema-to-ts type provider](https://github.com/fastify/fastify-type-provider-json-schema-to-ts)
- [json-schema-to-ts module](https://github.com/ThomasAribart/json-schema-to-ts)
- [Openapi tools](https://openapi.tools/)
