# Supabase Backend with Existing React/Vite SPA

For the production MVP, Goooodstuff keeps the validated React 19 + Vite + TypeScript frontend SPA and adds Supabase (Postgres with Row-Level Security, Auth, Storage, and Edge Functions) as the backend. This avoids a full framework rewrite while providing relational capacity locking, multi-user auth, private storage buckets for transfer slips and PromptPay QRs, and strict Guest/Host data isolation.

## Considered Options

- **Next.js App Router + Postgres/Prisma on Vercel**: Provides server-side rendering and dynamic OpenGraph share previews out of the box, but requires porting the existing Vite router and SPA pages before shipping MVP.
- **Firebase (Firestore + Auth + Storage)**: Fast to prototype, but lacks relational constraints and atomic SQL seat-capacity transactions needed for session booking.

## Consequences

- Security boundaries between Guests, Hosts, and Admins must be enforced strictly via Postgres Row-Level Security (RLS) policies and SQL RPCs/Edge Functions (never trusted from client code).
- Dynamic OpenGraph previews for shared Listing URLs (e.g. on LINE/Instagram) will require a lightweight Edge/Worker meta-tag proxy later if needed.
