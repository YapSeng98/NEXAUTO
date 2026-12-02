# Releases: development, UAT and production

NEXAUTO runs as three copies of the same app. A change starts in development,
moves to UAT for the people who will use it to try, and reaches production only
after it is approved.

| | Development | UAT | Production |
|---|---|---|---|
| For | Building and trying things | User testing and sign-off | Real workshops |
| Address | https://yapseng98.github.io/NEXAUTO/dev/ | https://yapseng98.github.io/NEXAUTO/uat/ | https://yapseng98.github.io/NEXAUTO/ |
| Branch | `dev` | `uat` | `main` |
| Published | On every push to `dev` | On every merge into `uat` | On every merge into `main`, **after approval** |
| Badge on screen | DEV, purple | UAT, amber | None |
| Data in the browser | Its own | Its own | Its own |
| Database (once connected) | Supabase project for development | Supabase project for UAT | Supabase project **Workshop** |

```mermaid
flowchart LR
  D["dev branch<br/>push freely"] -- "pull request<br/>tests must pass" --> U["uat branch<br/>users test"]
  U -- "pull request<br/>tests must pass" --> M["main branch"]
  M -- "you approve<br/>the deployment" --> P["production<br/>live site"]
  D -. "published at once" .-> DS["/dev/"]
  U -. "published at once" .-> US["/uat/"]
```

## Moving a change along

1. **Development.** Commit to `dev` and push. GitHub runs the 800 tests and, if
   they pass, publishes the development copy. Nothing else changes.
2. **To UAT.** On GitHub: **Pull requests → New pull request**, base `uat`,
   compare `dev`. The tests run on the pull request; when they pass, merge it.
   The UAT copy updates in about two minutes. Users test there.
3. **To production.** When UAT is signed off: a pull request with base `main`,
   compare `uat`. Merge it once the tests pass. The deployment then **waits**:
   open **Actions → Deploy → Review deployments**, tick *production*, approve.
   Only then does the live site change.
4. **Rejecting.** If a production deployment is rejected, the live site stays on
   the last approved version, even while development and UAT keep publishing.

How the live site is protected: each approval moves a tag, `live-production`, to
the approved commit, and every deployment, whichever branch started it, builds
production from that tag. An unapproved commit on `main` can never reach the live
site through a later development or UAT deployment.

Fixing something urgent in production still goes `dev → uat → main`; the steps
take minutes, and the fix is tested and reviewed like everything else.

## Each copy keeps to itself

All three copies share one web address, so they share one browser storage. The
app works out which copy it is from its address (`/dev/`, `/uat/`, or neither)
and keeps its demo data, its sign-in and its sign-in lockouts under its own
names: `nexauto_demo_v8_dev`, `nexauto_demo_v8_uat` and `nexauto_demo_v8` for
production. Testing in UAT never touches production, and signing in to one copy
does not sign you in to another. Only the light or dark theme is shared, because
it is the person's choice, not the copy's.

## One-time settings on GitHub

These are switched on once, by the repository owner, in the order below. The
`production` environment must exist with its reviewer **before** anything is
merged into `main` through the new workflow: an environment a workflow names
but nobody created is made automatically, without any approval step.

1. **Production approval.** Settings → Environments → **New environment** →
   name it `production` → tick **Required reviewers** → add yourself (and anyone
   else who may approve a release) → **Save protection rules**. Leave *Prevent
   self-review* off if you are the only reviewer.
2. **Publishing from Actions.** Settings → Pages → *Build and deployment* →
   Source: **GitHub Actions**.
3. **Let dev and UAT publish.** Settings → Environments → `github-pages` →
   *Deployment branches and tags* → add `dev` and `uat` beside `main`.
4. **Branch rules.** Settings → Rules → Rulesets → **New branch ruleset** →
   name `release branches`, enforcement *Active*, target branches `main` and
   `uat` → tick **Restrict deletions**, **Require a pull request before
   merging** (0 approvals while you work alone; the deployment approval is the
   sign-off), **Require status checks to pass** → add `Tests`, and **Block force
   pushes** → Create.

## The database for each copy

The app does not use the database yet (see [SUPABASE_PLAN.md](SUPABASE_PLAN.md)).
When it does, each copy gets its own Supabase project, so test data and real
customers never meet:

| Copy | Supabase project | Holds |
|---|---|---|
| Production | **Workshop** (`husxhiselngcqjyaxdzm`), already built | Real workshops only |
| UAT | to create: *Workshop UAT* | Test companies for user testing |
| Development | to create: *Workshop Dev* | Anything; can be wiped |

The same migrations in `supabase/migrations/` build all three, so they never
drift: apply to development first, then UAT, then production, with
`SUPABASE_PROJECT_REF=<ref> node supabase/run.js apply` and the isolation suite
(`node supabase/run.js isolation`) after each. Production on Supabase's paid
plan gets backups to the minute ([SCALE.md](SCALE.md)); the free plan covers
development and UAT.

The app reads which Supabase project to use from the copy it is
(`APP_ENV` in `index.html`), with each project's public address and
publishable key in the app. Those two are safe to publish: the database's row
rules, not the key, decide what anyone can read.
