# Issue tracker: GitHub

Issues and specs for this repo live as GitHub issues. Use the `gh` CLI for all operations.

## Conventions

- **Create an issue**: `gh issue create --title "..." --body "..."`. Use a heredoc for multi-line bodies.
- **Read an issue**: `gh issue view <number> --json number,title,body,labels,comments`.
- **List issues**: `gh issue list --state open --json number,title,body,labels,comments --jq '[.[] | {number, title, body, labels: [.labels[].name], comments: [.comments[].body]}]'` with appropriate `--label` and `--state` filters.
- **Make an issue a sub-issue of a parent**: `gh issue create --parent <parent> ...`, or `gh issue edit <parent> --add-sub-issue <child>` afterwards (`gh` 2.94+). Older `gh`: `gh api --method POST repos/<owner>/<repo>/issues/<parent>/sub_issues -F sub_issue_id=<child-db-id>` (database id, as in **Blocking** below). Without sub-issues, put `Part of #<parent>` at the top of the child body.
- **Comment on an issue**: `gh issue comment <number> --body "..."`
- **Apply / remove labels**: `gh issue edit <number> --add-label "..."` / `--remove-label "..."`
- **Close**: `gh issue close <number> --comment "..."`

Infer the repo from `git remote -v`; `gh` does this automatically when run inside a clone.

## Project board

The project board must be owned by the `SopShafety` account, the same account that owns this repo. GitHub links a project to a repo only when both have the same owner. A board under any other account does not show on the repo's Projects tab, and its auto-add workflow does not work for this repo.

**Current state: temporary board.** The board **Goooodstuff** is at https://github.com/users/apisak-w/projects/3 (owner `apisak-w`, project number `3`). It is under the wrong account, because only `SopShafety` can create a project under `SopShafety`. Until it moves, add each new issue and pull request by hand.

To move the board to `SopShafety`:

1. Log in to GitHub as `SopShafety` and create a project named **Goooodstuff**. GitHub cannot transfer a project between personal accounts.
2. Link it to this repo: `gh project link <number> --owner SopShafety --repo SopShafety/goooodstuff`.
3. Create the fields and Status options in [Fields](#fields), then add the open items from the temporary board.
4. Turn on the auto-add workflow for this repo, and change the board to the Board layout grouped by Status.
5. Close the temporary board, and replace `apisak-w` and `3` in this file with `SopShafety` and the new number.

Commands for the temporary board:

- **Add an item**: `gh project item-add 3 --owner apisak-w --url <issue-or-pr-url>`.
- **List items**: `gh project item-list 3 --owner apisak-w --format json`.
- **Set a field**: get the IDs with `gh project field-list 3 --owner apisak-w --format json`, then `gh project item-edit --project-id <project-id> --id <item-id> --field-id <field-id> --single-select-option-id <option-id>`. Get the project ID with `gh project view 3 --owner apisak-w --format json --jq .id`.

### Fields

| Field | Values |
| --- | --- |
| Status | `Backlog`, `Ready`, `In progress`, `In review`, `Done` |
| Priority | `P0`, `P1`, `P2` |
| Size | `XS`, `S`, `M`, `L`, `XL` |

### Status flow

| Status | When |
| --- | --- |
| `Backlog` | The issue is new or not yet triaged. |
| `Ready` | The issue is specified and has the `ready-for-agent` or `ready-for-human` label. |
| `In progress` | Someone is assigned and work has started. |
| `In review` | A pull request that links the issue is open. |
| `Done` | The pull request is merged or the issue is closed. |

## Pull requests as a triage surface

**PRs as a request surface: no.** _(Set to `yes` if this repo treats external PRs as feature requests; `/triage` reads this flag.)_

When set to `yes`, PRs run through the same labels and states as issues, using the `gh pr` equivalents:

- **Read a PR**: `gh pr view <number> --comments` and `gh pr diff <number>` for the diff.
- **List external PRs for triage**: `gh api --paginate 'repos/{owner}/{repo}/pulls?state=open' --jq '.[] | select(.author_association | IN("OWNER","MEMBER","COLLABORATOR") | not) | {number, title, author: .user.login, author_association, labels: [.labels[].name]}'`.
- **Comment / label / close**: `gh pr comment`, `gh pr edit --add-label`/`--remove-label`, `gh pr close`.

GitHub shares one number space across issues and PRs, so a bare `#42` may be either: resolve with `gh pr view 42` and fall back to `gh issue view 42`.

## When a skill says "publish to the issue tracker"

Create a GitHub issue.

## When a skill says "fetch the relevant ticket"

Read it as in **Read an issue** above.

## Wayfinding operations

Used by `/wayfinder`. The **map** is a single issue with **child** issues as tickets.

- **Map**: a single issue labelled `wayfinder:map`, holding the Notes / Decisions-so-far / Fog body. `gh issue create --label wayfinder:map`.
- **Child ticket**: an issue linked to the map as a GitHub sub-issue (see **Make an issue a sub-issue of a parent**). Where sub-issues aren't enabled, add the child to a task list in the map body and put `Part of #<map>` at the top of the child body. Labels: `wayfinder:<type>` (`research`/`prototype`/`grilling`/`task`). Once claimed, the ticket is assigned to the driving dev.
- **Blocking**: GitHub's **native issue dependencies**, the canonical, UI-visible representation. Add an edge with `gh api --method POST repos/<owner>/<repo>/issues/<child>/dependencies/blocked_by -F issue_id=<blocker-db-id>`, where `<blocker-db-id>` is the blocker's numeric **database id** (`gh api repos/<owner>/<repo>/issues/<n> --jq .id`, _not_ the `#number` or `node_id`). GitHub reports `issue_dependencies_summary.blocked_by` (open blockers only, the live gate). Where dependencies aren't available, fall back to a `Blocked by: #<n>, #<n>` line at the top of the child body. A ticket is unblocked when every blocker is closed.
- **Frontier query**: list the map's open children (`gh issue list --state open`, scoped to the map's sub-issues / task list), drop any with an open blocker (`issue_dependencies_summary.blocked_by > 0`, or an open issue in the `Blocked by` line) or an assignee; first in map order wins.
- **Claim**: `gh issue edit <n> --add-assignee @me`, the session's first write.
- **Resolve**: `gh issue comment <n> --body "<answer>"`, then `gh issue close <n>`, then append a context pointer (gist + link) to the map's Decisions-so-far.
