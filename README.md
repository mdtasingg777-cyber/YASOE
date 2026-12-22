# YASOÉ Storefront & Studio

A responsive fashion storefront with a protected operations workspace. The commerce flow creates an **unpaid, unconfirmed order request** and offers an official WhatsApp click-to-chat link; it does not collect payment credentials, send a message for the customer, or reserve stock at checkout.

## Requirements

- Node.js 20.9+ and npm
- Supabase PostgreSQL for commerce data and uploaded image files

## Local setup

```bash
npm ci
cp .env.example .env.local
```

Fill in `.env.local` on your machine; never commit it. Configure:

- `DATABASE_URL`: Supabase **Transaction Pooler** connection URL for the application runtime (`sslmode=require`, normally port `6543`). Use the Supabase Session Pooler or direct connection for migration operations. Persistent storefront/admin data, including the shopping cart, orders, configuration, uploaded media, authentication sessions, and auth throttles, lives in Supabase PostgreSQL; there is no browser storage or local-file database.
- `SESSION_SECRET`: a random secret of at least 32 characters (`openssl rand -base64 48` is one way to generate one).
- `NEXT_PUBLIC_SITE_URL`: the exact canonical URL for the environment. Use `http://localhost:3000` locally and the real HTTPS domain in production; do not use a guessed URL.
- Image uploads use the configured `DATABASE_URL`; no separate image-storage credentials are needed. Large images (up to 12 MB selected) are optimized in the browser to fit the 3.5 MB upload limit, then stored in the `media_assets` table. Only Supabase-Postgres-backed image URLs are accepted and served; there is no Cloudinary or other remote image-storage dependency.

Apply the checked-in migrations. If you prefer, you can provision an owner account from a private shell before the first-time setup:

```bash
npm run db:migrate
OWNER_EMAIL=owner@example.com OWNER_PASSWORD='use-a-unique-password-of-12-characters-or-more' OWNER_NAME='Store Owner' npm run admin:provision
```

The owner command also requires `DATABASE_URL`; its email and password provision the initial admin account but are not used to sign in through the admin page. There is no public admin registration. The initial admin completes one-time authenticator setup without entering an email or password; afterward, admin sign-in uses only a fresh six-digit code from the authenticator. If no owner account exists, first-time setup creates one with an unusable random password; if one already exists, it must be the only active owner. Other team accounts may exist. Setup is a first-claim flow: keep the site private until the owner has enrolled. This is code-only authentication, not two independent factors; securing the authenticator device is therefore essential. Keep `SESSION_SECRET` stable: it encrypts stored authenticator seeds as well as signing sessions, and changing it requires resetting/re-enrolling admin MFA. Migration `0007_admin-two-factor` revokes existing admin sessions so they cannot bypass MFA. Once environment and database setup are complete, start the app:

```bash
npm run dev
```

Visit `/` for the storefront and `/admin` to sign in. Without a configured database, the public shell can render, but checkout and protected data-backed operations intentionally return an unavailable response.

## Database changes

The schema is in `src/db/schema.ts`; migrations are in `drizzle/0000_initial.sql` through `drizzle/0013_neon-pages-seed.sql`. Migrations `0009`–`0011` add PostgreSQL-backed carts, checkout idempotency tied to a cart, and persistent authentication throttling; `0012` seeds the existing hero image and store settings; `0013` seeds editable CMS pages. Generate a new migration after a schema change, inspect the generated SQL and metadata, then apply it to the intended Supabase database:

```bash
npm run db:generate -- --name describe-change
npm run db:migrate
```

Back up production data and review SQL before applying schema changes. Do not edit or re-run already-applied migrations against production. Migrations have **not** been applied by this repository setup; use the deployment's configured database credentials before relying on database-backed behaviour.

## Available scripts

```bash
npm run dev          # Next.js development server
npm run typecheck    # TypeScript validation
npm run lint         # ESLint
npm test             # Vitest unit tests
npm run build        # production build
npm run start        # production server
npm run db:generate  # generate Drizzle migrations
npm run db:migrate   # apply pending migrations
npm run admin:provision # provision initial owner (requires OWNER_* and DATABASE_URL)
```

## Deployment notes

Deploy as a Node.js Next.js application on Vercel. Set the environment variables for each deployment environment, including the Supabase Transaction Pooler `DATABASE_URL`, a stable `SESSION_SECRET`, and the true canonical `NEXT_PUBLIC_SITE_URL`. All data-backed features require the complete reviewed migration set (through `0013_neon-pages-seed`) to be applied to the intended Supabase database before launch. That includes media uploads, guest carts, checkout, and persistent sign-in throttling. Apply migrations to the new/verified Supabase database before deploying, then configure `DATABASE_URL`, `SESSION_SECRET`, and the canonical site URL in Vercel. Provision the owner or complete the first-owner authenticator setup in a controlled release step before opening the admin area. Keep credentials in the deployment provider's encrypted environment-variable store, never in source, client bundles, logs, or chat. Use a separate database/secret for preview and production environments.

The admin workspace supports product and variant editing, category assignment, inventory movements, order status, discounts, site settings, pages, homepage content, and audit activity. Configure and verify the real brand details, contact channels, delivery charges, policies, product facts and legal wording in admin before launch. This project does not include a payment gateway. An order remains unpaid and pending until staff actually confirm it; inventory policy is configurable and no stock is reserved by an unconfirmed request.

## Verification

Run `npm run typecheck`, `npm run lint`, `npm test`, `npm audit`, and `npm run build` before release. Unit tests cover commerce calculation and variant validation; they do not replace testing against a migrated PostgreSQL database. Before launch, exercise authentication/role boundaries, order creation and repeat submissions, coupon scopes and usage limits, confirmation/cancellation inventory movements, admin workflows, mobile layouts, image uploads, and WhatsApp click-to-chat on a configured staging environment.

## Project map

- `src/app/`: storefront, admin and route handlers
- `src/components/`: shared storefront components
- `src/db/schema.ts`: Drizzle PostgreSQL schema
- `src/lib/`: authentication, data access, validation and commerce helpers
- `drizzle/`: ordered SQL migrations and Drizzle metadata
- `scripts/provision-owner.ts`: first-owner provisioning
- `tests/`: unit tests

## Business and safety boundaries

- WhatsApp is opened with an explicit customer action; the customer sends the message themselves.
- The checkout request is unpaid and unconfirmed; no card, mobile-banking PIN, OTP or account password is requested.
- Coupons, prices, variants, stock and roles are validated on the server. Treat database-backed flows as unverified until tested using the real migrated database.
- Do not publish invented product details, reviews, policies, delivery promises or other business claims. Configure accurate, owner-approved information before publishing.
