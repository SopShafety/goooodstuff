# Goooodstuff — Bangkok Activity Discovery & Booking POC

> **Go Out. Find Out.** — A mobile-first web POC for discovering, exploring, and booking curated local experiences in Bangkok.

## Overview

Goooodstuff is a fast, high-craft interactive prototype built for Bangkok's independent workshops, supper clubs, rooftop sessions, heritage walks, and outdoor micro-adventures. All bookings, saved activities, and user preferences persist locally via `localStorage` (`goooodstuff_poc_v1`) with zero backend setup required.

## Tech Stack

- **Framework**: React 19 + TypeScript + Vite
- **Styling**: Tailwind CSS v4 (`@tailwindcss/vite`) with custom design tokens (`Instrument Serif`, `DM Sans`, `Caveat`, electric neon green `--brand`)
- **Routing**: `react-router-dom`
- **Icons**: `lucide-react`
- **State & Persistence**: React Context (`AppStoreContext`) + `localStorage`

## Quickstart

```bash
npm install
npm run dev
```

Build for production and preview locally:

```bash
npm run build
npm run preview
```

## Routes

| Route | Screen |
| --- | --- |
| `/` | Welcome screen with brand mascot and Sign Up / Log In CTAs |
| `/onboarding` | Neon-green animated onboarding hero (`Get Started`) |
| `/discover` | Interactive Bangkok vector map + draggable listings sheet & full-bleed Swipe deck |
| `/activity/:slug` | Activity detail with 3-photo carousel, metric cards, *About* sheet, and Reviews tab |
| `/activity/:slug/book` | Step 1 — August 2026 calendar, time slots, and participant selector |
| `/activity/:slug/review` | Step 2 — Adult/Youth ticket breakdown, price summary, and cancellation policy |
| `/activity/:slug/pay` | Step 3 — Payment checkout (`Card`, `Apple Pay`, `PayPal`) |
| `/booking/:id/ticket` | Notched neon-green e-ticket confirmation with deterministic QR code & check-in/cancel actions |
| `/bookings` | My Bookings (`Upcoming`, `Completed`, `Cancelled`) with Check-In & Cancel modals |
| `/profile` | My Profile with persistent interest toggles and Saved Activities list |
| `/host` | Host Studio CRM dashboard — manage published & paused workshops with live guest counts |
| `/host/new` | Create a new Bangkok workshop (cover photos, interactive Bangkok map pin, pricing & slots) |
| `/host/:slug/edit` | Edit an existing host workshop and sync changes live to Discover |
| `/host/:slug/guests` | Host Guest List — check in guests, add walk-ins, cancel/refund, filter, and copy/export CSV |

## Key POC Features

- **6 Curated Bangkok Activities**: Wheel-Throwing Pottery (Ari), Market-to-Table Thai Cooking (Phrom Phong), Natural Wine Social (Thonglor), Rooftop Sunset Yoga (Sathorn), Old Town Heritage Walk (Talad Noi), and Bang Krachao Canal Kayak — each with 3 editorial 4:3 photos, reviews, and August 2026 availability slots.
- **Dual Discover Modes**: Interactive pan/zoom stylized Bangkok vector map with category chips, live search, 7-day date strip, multi-criteria `Filters` bottom sheet, sorting (`Nearest`, `Top rated`, `Price: Low to High`, `Soonest`), plus a full-bleed vertical scroll-snap Swipe deck.
- **End-to-End Booking & E-Ticket**: 3-step checkout with Adult/Youth pricing validation, notched radial-cutout e-ticket card (`.gs-ticket`), SVG QR code pass, and full `Upcoming -> Completed / Cancelled` lifecycle persisted across reloads.
- **Host Studio / CRM**: Create, edit, pause/publish, and delete workshops (with preset/URL/upload cover photos, interactive Bangkok map pin picker, and August 2026 slot builder) that sync live to Discover, plus per-workshop Guest List management with walk-in additions, 1-tap check-in, cancellation, and CSV copy/export.
- **Responsive Mobile Frame**: Edge-to-edge full-screen layout on mobile viewports and centered `448px` (`max-w-md`) mobile frame on desktop.
