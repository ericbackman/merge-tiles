# PLAYBOOK — merge-tiles

> Operations manual. Read the README first for context; this file is procedure. Tier
> rule: Sonnet executes what is written here, Opus may change it (log why in section 8),
> Eric approves anything a player would see. Not covered here: stop and leave a note.

## 1. System map

Merge Tiles. A 2048-family sliding-tile game in React plus Vite. The merge rule is swappable, so one engine teaches different number sets and operations.

| Piece | Where |
|---|---|
| Live URL | https://2048.ericbackman.com (**public**, no Access gate) |
| Hosting | Cloudflare Pages project `merge-tiles` |
| Deploy | on push to `main`, by `.github/workflows/deploy.yml` |
| Build | `wrangler-action` running `pages deploy dist --project-name merge-tiles --branch main` |
| Repo | `ericbackman/merge-tiles` |

No schedule, no database, no secrets on disk. The Cloudflare credentials live in this
repo's GitHub Actions secrets.

It lives under `game-studio/projects/`, so its repo root is not the workspace folder you are probably standing in. Run git commands with an explicit path.

This is a public game, which changes what counts as a problem. For a gated site the
alarm is a `200`; here a `200` is correct and the alarm is a broken build reaching real
players, or a gate appearing in front of a page that is meant to be open.

## 2. Health check, run this first

```bash
curl -s -o /dev/null -w "%{http_code}\n" https://2048.ericbackman.com
```

Expected: `200`. A `302` means something put an Access policy in front of a public game,
which is a section 6 stop condition: players hit a login wall.

```bash
gh run list --repo ericbackman/merge-tiles --limit 3
```

Expected: the most recent run `completed success`. A failed run means the live site is
stale at the last good deploy, and the newest commits are not published.

```bash
git -C "<repo path>" status -sb | head -1
```

Expected: clean and in sync. An unpushed commit is an unpublished commit, because the
push is the deploy.

## 3. Operations

### OP-1: publish a change

- **Trigger:** any gameplay, content or styling change.
- **Pre-flight:** section 2 clean. Play the change locally first; there is no staging
  environment and no review step between a push and real players.
- **Steps:** commit and push to `main`.
- **Verify:** `gh run watch --repo ericbackman/merge-tiles`, then load the site and play one round.
- **If it fails:** read the run log and fix the build. Never hand-deploy around a red
  CI, because the next successful push overwrites it.

### OP-2: force a redeploy without a content change

```bash
gh workflow run deploy.yml --repo ericbackman/merge-tiles --ref main
```

- **Verify:** a fresh successful run in section 2, and the change visible on the site.

### OP-3: roll back a bad release

- **Steps:** revert the commit on `main` and push. The revert is itself the deploy.
- **Verify:** the site serves the previous behaviour, and section 2 is green.
- **If it fails:** Cloudflare Pages keeps previous deployments, and one can be promoted
  from the dashboard. Treat that as the emergency path, not the normal one: the repo and
  the live site disagree until a matching commit lands.

## 4. Failure modes and recovery

| Symptom | Cause | Fix | Verify |
|---|---|---|---|
| Site returns 302 | An Access policy was attached to a public host | Remove it per [CLOUDFLARE_PLAYBOOK.md](../CLOUDFLARE_PLAYBOOK.md) | Section 2 shows 200 |
| A pushed change is not live | The CI run failed | Read the log, fix, then OP-2 | Fresh green run |
| CI fails on the Cloudflare step | The API token in GitHub Actions secrets expired or lost scope | Rotate it per [CLOUDFLARE_PLAYBOOK.md](../CLOUDFLARE_PLAYBOOK.md); never paste a token into the repo | Green run |
| Green CI, stale page | The workflow published a directory other than the built one | Confirm the build publishes `dist` | Change appears |
| Game loads but is unplayable | A build succeeded on broken code. CI checks that it builds, not that it plays | Revert (OP-3), then fix | A full round plays |

## 5. Tuning knobs

| Param | Where | Current | Safe range | Owner |
|---|---|---|---|---|
| Access policy | Cloudflare | none, public | keep public | Eric |
| Published directory | `.github/workflows/deploy.yml` | `dist` | must match the build output | Opus |
| Deploy branch | same file | `main` | `main` | Opus |
| Difficulty and balance | game source | as shipped | Eric owns what players experience | Eric |

## 6. Escalate to Eric (stop conditions)

- The site returns `302`. A public game behind a login is broken for everyone.
- Any difficulty or balance change. That is what the game *is*, and it is his call.
- A CI failure on the Cloudflare step, which is usually a credential problem.
- Anything that would change the public URL.

## 7. Do-not list

- Never gate this host.
- Never commit a Cloudflare API token; it belongs in GitHub Actions secrets.
- Never hand-deploy around a red CI.
- Never push a gameplay change you have not played. There is no staging and no review
  between the push and real players.
- Never treat a green build as a working game. CI proves it compiles, nothing more.

## 8. Maintenance

Update this playbook in the same commit as any operation change. Change log:

- 2026-09-08: written during the `/finalize` pass. The Pages project name, published
  directory and deploy trigger were read from `.github/workflows/deploy.yml`; the host
  was probed live (200, public) and the last CI run confirmed green (2026-08-31).
- 2026-09-08: **finalized to `stable`** by the /finalize audit, 6 checks passed, 0 failed. Host probed (200, public); the engine suite was run and measured at 38 tests, correcting a README that said 28. Caveats travel with the verdict in pulse-state.json.
