# Account deletion operations

Both deletion routes use the same database transaction. A failure rolls it back. A successful response means the account and its sessions have been removed from the live database. Some effects finish asynchronously. Avoid running a direct user row delete, which bypasses file cleanup, match settlement and count reconciliation.

## Release checks

Apply the Prisma migrations in order and deploy the corresponding server and web client. Before retrying blocked deletions, verify with disposable accounts that the remaining player keeps their solves and earned badges. With a local test database, run `DELETION_DB_TESTS=1 pnpm test -- server/resources/delete_account.integration.test.ts server/services/sitemap.test.ts`.

| Surface | What to check |
| --- | --- |
| Database | The user, logins, integration grants, owned records and private messages are gone. Other users keep their matches, awards and sanctions. Cancelled matches award no Elo. |
| Historical records | The startup and daily job strips logged email payloads, legacy ad identifiers and guest solve details in batches of 1,000. Guest activity uses a daily session digest, cleared on the first successful sweep after 90 days. Review the minimized row counts and any job failures. |
| Files | The production worker checks up to 50 due rows in `upload_cleanup` every minute. It rechecks file references, removes unreferenced objects and submits a CDN invalidation. Failed jobs become eligible again after five minutes. In-progress uploads have an hour to finish. Check for repeated attempts and verify invalidation completion. |
| Public data | Leaderboards switch cache keys after commit. Old entries expire after a minute. Match cache entries expire within an hour. The sitemap job checks for deletions every five minutes and retries failed publication. Admin totals refresh every six hours. |
| Linked accounts | Check for revocation errors by provider. Each token gets up to three attempts in memory. A restart or persistent failure can leave provider access in place. No token is kept for manual replay. Verify with disposable linked accounts and use the provider's authorized applications page to remove any remaining grant. |
| Browsers | Check the active tab, another tab and a device returning online. A disconnected device needs to reconnect and discover the expired session. Previously cached images can outlive CDN invalidation. New uploads request five minutes of browser caching. |

### Historical uploads

Use a trusted administrative checkout with the matching live database, storage credentials and production environment. Verify the database identity first. A stale copy can make live uploads look unreferenced. Never point a development server or restore at production storage.

Run `pnpm exec ts-node scripts/reconcile-uploads.ts` to count candidates. It checks generated JPEG, PNG and GIF names under the two upload prefixes, skips the last 24 hours and excludes referenced files. Investigate an unexpected count or unfamiliar key formats before any removal. With authorization, repeat with `--queue` to enqueue those keys. Verify the queue drains, known live objects remain available and removed URLs stop resolving. The worker needs bucket listing, object deletion and CDN invalidation permissions.

## Backups and recovery

The [privacy notice](../client/components/docs/pages/Privacy.tsx) allows delays in backups and provider logs without specifying a numeric window. Record the active restore window, manual snapshots, replicas, storage versions, log expiration, delivery destinations and error-reporting retention at each review. Treat an unlimited or unknown window as an open finding. Application deletion cannot purge historical backups, recipient inboxes or provider logs.

1. Isolate the restore from traffic, production Redis, scheduled jobs and all external services. Keep production credentials out of the restore environment.
2. Identify post-snapshot deletions using a trusted later account inventory or confirmed deletion requests. Match immutable account IDs. Email addresses can be reused. The anonymous deletion counter cannot identify accounts. If the evidence is incomplete, keep the restore isolated.
3. Run the current migrations and replay confirmed removals through the database deletion transaction. Run historical minimization. Compare surviving solves, games and badges against the trusted inventory. Review any pending file work against the live database before enabling workers.
4. Start with empty caches and republish public data before reopening traffic. Verify that old sessions fail, deleted profiles are absent and unrelated accounts still work.

Previously cascaded games and awards require a copy from before the loss. Recover only the surviving users' verified records and dependencies with the deleted creator detached. If no such copy exists, the new foreign keys cannot reconstruct the lost history.
