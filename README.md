# Goooodstuff — Bangkok Activity Discovery & Booking POC

> **Go Out. Find Out.** — A mobile-first web POC for discovering, exploring, and booking curated local experiences in Bangkok.

## Overview

Goooodstuff is a fast, high-craft interactive prototype built for Bangkok's independent workshops, supper clubs, rooftop sessions, heritage walks, and outdoor micro-adventures. All bookings, saved activities, and user preferences persist locally via `localStorage` (`goooodstuff_poc_v1`) with zero backend setup required.

## Tech Stack

- **Framework**: React 19 + TypeScript + Vite
- **Package manager**: Bun
- **Styling**: Tailwind CSS v4 (`@tailwindcss/vite`) with custom design tokens (`Instrument Serif`, `DM Sans`, `Caveat`, electric neon green `--brand`)
- **Routing**: `react-router-dom`
- **Icons**: `lucide-react`
- **State & Persistence**: React Context (`AppStoreContext`) + `localStorage`

## Quickstart

Prerequisites: [Bun](https://bun.sh) (the version in the `packageManager` field of `package.json`) and Node.js 22. Bun installs packages and runs scripts. `tsc` and `vite` still run on Node.js.

```bash
bun install
bun run dev
```

Build for production and preview locally:

```bash
bun run build
bun run preview
```

## Routes

| Route | Screen |
| --- | --- |
| `/` | Welcome screen with brand mascot and Sign Up / Log In CTAs |
| `/onboarding` | 5-step personalized Sign-Up Onboarding (account basics, Explorer/Host role, interests, Bangkok neighborhoods, and celebratory neon-green splash) |
| `/login` | Quick Log In screen with email/Thai phone mock sign-in and 1-tap Demo Explorer shortcut |
| `/discover` | Personalized Discover feed with `For You` ranking & badges, search, 7-day date strip, category chips, and multi-criteria Filters sheet |
| `/activity/:slug` | Activity detail with 3-photo carousel, metric cards, *About* sheet, and Reviews tab |
| `/activity/:slug/book` | Step 1 — August 2026 calendar, time slots, and participant selector |
| `/activity/:slug/review` | Step 2 — Adult/Youth ticket breakdown, price summary, and cancellation policy |
| `/activity/:slug/pay` | Step 3 — Payment checkout (`Card`, `Apple Pay`, `PayPal`) |
| `/booking/:id/ticket` | Notched neon-green e-ticket confirmation with deterministic QR code & check-in/cancel actions |
| `/bookings` | My Bookings (`Upcoming`, `Completed`, `Cancelled`) with Check-In & Cancel modals |
| `/profile` | My Profile with role badge, contact, persistent Interest & Favorite Neighborhood toggles, Saved Activities, and Sign Out |
| `/host` | Host Studio CRM dashboard — manage published & paused workshops with live guest counts |
| `/host/new` | Create a new Bangkok workshop (cover photos, interactive Bangkok map pin, pricing & slots) |
| `/host/:slug/edit` | Edit an existing host workshop and sync changes live to Discover |
| `/host/:slug/guests` | Host Guest List — check in guests, add walk-ins, cancel/refund, filter, and copy/export CSV |

## Key POC Features

- **6 Curated Bangkok Activities**: Wheel-Throwing Pottery (Ari), Market-to-Table Thai Cooking (Phrom Phong), Natural Wine Social (Thonglor), Rooftop Sunset Yoga (Sathorn), Old Town Heritage Walk (Talad Noi), and Bang Krachao Canal Kayak — each with 3 editorial 4:3 photos, reviews, and August 2026 availability slots.
- **Personalized Onboarding & Quick Log In**: 5-step Sign-Up flow (account basics, Explorer vs. Workshop Host role, vibe/interests, favorite Bangkok neighborhoods, and neon-green celebration splash with role-aware routing to `/discover` or `/host`) plus a dedicated `/login` flow with 1-tap Demo Explorer sign-in.
- **`For You` Discover Personalization**: Category chips, live search, 7-day date strip, multi-criteria `Filters` bottom sheet, and personalized `For You` sorting (`For You`, `Top rated`, `Price: Low to High`, `Soonest`) that boosts workshops matching your interests and favorite Bangkok neighborhoods with `For you` badges.
- **End-to-End Booking & E-Ticket**: 3-step checkout with Adult/Youth pricing validation, notched radial-cutout e-ticket card (`.gs-ticket`), SVG QR code pass, and full `Upcoming -> Completed / Cancelled` lifecycle persisted across reloads.
- **Host Studio / CRM**: Create, edit, pause/publish, and delete workshops (with preset/URL/upload cover photos, interactive Bangkok map pin picker, and August 2026 slot builder) that sync live to Discover, plus per-workshop Guest List management with walk-in additions, 1-tap check-in, cancellation, and CSV copy/export.
- **Responsive Mobile Frame**: Edge-to-edge full-screen layout on mobile viewports and centered `448px` (`max-w-md`) mobile frame on desktop.
