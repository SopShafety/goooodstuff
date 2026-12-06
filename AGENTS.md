# Goooodstuff

A mobile-first React 19 + Vite proof of concept (POC) for finding and booking activities in Bangkok. It has no backend: all state lives in `localStorage`. Every push to `main` deploys to GitHub Pages at `/goooodstuff/`.

## Project rules

These rules protect the app and the deploy. Follow them on every change.

1. **Pass the quality gate before you say a task is done.** See [Quality gate](#quality-gate).
2. **Treat `main` as production.** Each push to `main` deploys to GitHub Pages. Work on a branch. Merge only after the quality gate passes.
3. **Never hard-code a root path.** The deploy builds with `VITE_BASE_PATH=/goooodstuff/`. Use router links for routes and `import.meta.env.BASE_URL` for assets. Keep `BrowserRouter basename={import.meta.env.BASE_URL}` in `src/App.tsx`.
4. **Do not break saved state.** The `localStorage` key is `goooodstuff_poc_v1` (`src/store/AppStoreContext.tsx`). If the stored state shape changes, read old values safely (see `src/utils/payment.ts`) or change the key to `goooodstuff_poc_v2`.
5. **Use `src/utils/navigation.ts` for back navigation.** Pass `createActivityNavState(...)` when you open an activity, and read it with `getActivityOrigin(...)`. Do not use `navigate(-1)` in the activity or booking flow, because it can loop between the activity and booking steps in the browser history.
6. **No backend, no secrets, no real payments.** The PromptPay QR and Card payments are mock flows. Every `VITE_*` value is public in the bundle.

## Conventions

| Area | Convention |
| --- | --- |
| Pages | One screen per file in `src/pages/`, named `XxxPage.tsx`. |
| Shared UI | Reusable parts go in `src/components/`. `MobileShell` wraps every screen. |
| State | All app state lives in `AppStoreContext`. Pages do not call `localStorage` directly. |
| Data | Mock activities live in `src/data/activities.ts`. Shared types live in `src/types/index.ts`. |
| Styling | Tailwind CSS v4 with the design tokens in `src/index.css` (`--brand`, `--ink`, `--muted`, `--font-display`, `--font-sans`, `--font-logo`). Use tokens, not raw hex values. |
| Icons | `lucide-react` only. |
| Comments | No verbose comments. Write a comment only to explain why: a reason, constraint or workaround that the code cannot show. Keep it to one line. Do not write comments that repeat what the code does, commented-out code, or change history (git keeps it). |
| Layout | Mobile-first. Check each screen at about 390 px wide. |
| Locale | Bangkok context. Prices in THB. Thai phone number formats. |
| Commits | Conventional Commits: `<type>(<optional-scope>): <description>`, first line at most 100 characters. Example: `feat(booking): add time slot picker`. |
| Branches | `<type>/<kebab-case-description>`. Example: `feat/booking-time-slots`. Never commit on `main`. |
| Types | `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`, `revert`, `assets`. The same list applies to commits and branches. |
| Docs | When you add or change a route, update the routes table in `README.md`. |

## Quality gate

A change is done only when all of these pass.

### Automated checks

Run all three commands. All must exit with code 0.

```bash
npm test                                       # unit tests in tests/unit/ (Vitest)
npm run build                                  # type check (strict, no unused locals or parameters) + build
VITE_BASE_PATH=/goooodstuff/ npm run build     # same build as the GitHub Pages deploy
```

The project has no linter yet. `npm test` runs only the unit tests. It does not run the integration tests in `tests/integration/`, because they need a live Supabase. The `Quality gate` workflow (`.github/workflows/quality-gate.yml`) runs the unit tests and both builds on every pull request to `main`.

### Git hooks

`npm install` sets `core.hooksPath` to `.githooks/`, which turns on two hooks:

- **`pre-commit`** rejects commits on `main` and on branches that do not match `<type>/<kebab-case-description>`.
- **`commit-msg`** rejects messages that do not follow Conventional Commits. Messages that start with `Merge`, `Revert "`, `fixup!` or `squash!` are allowed.

If the hooks do not run, run `npm run prepare`. Do not bypass them with `--no-verify`.

### Manual checks

Run `npm run dev` and check the changed screens:

- [ ] The screen works at about 390 px wide, with no horizontal scroll.
- [ ] The browser console shows no errors or React warnings.
- [ ] The back button returns to the correct origin screen, with no loop between activity and booking steps.
- [ ] Data saved before the change (bookings, saved activities, profile) still loads after a page reload.
- [ ] New UI uses the design tokens and `lucide-react` icons.

### Before merge to `main`

Every pull request uses `.github/pull_request_template.md`. Give evidence for each change that a reviewer can check without running the code: a screenshot at about 390 px wide for UI changes, the steps and result for logic changes, and the command output or CI run link for build and config changes. The `PR evidence` workflow (`.github/workflows/pr-evidence.yml`) fails when a change has no evidence, when "How to test" has no steps, or when a box is not ticked. Tick a box only after you have done what it says.

- [ ] The `Quality gate` and `PR evidence` checks pass on the pull request.
- [ ] The branch name and commit messages follow the conventions (the git hooks check both).
- [ ] `README.md` is up to date if routes or setup changed.
- [ ] `git status` shows no stray files (`dist/`, `.env*`, screenshots).

## Agent skills

### Issue tracker

Issues are tracked in GitHub Issues for The-Alpaca-Factory/goooodstuff, using the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

Uses the five default triage labels: needs-triage, needs-info, ready-for-agent, ready-for-human, wontfix. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.
