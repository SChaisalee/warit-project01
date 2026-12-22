@AGENTS.md

# Warit Academy — Project Brief for Claude/Agents

Online course platform (Thai). Students sign up → buy with PromptPay → watch
videos. Admins create courses → upload videos. Instructor persona:
"วริศ ฤทธิ์มานะ" (biology tutor).

**Theme: deep green + gold** (tokens in `src/app/globals.css`). Use the
`brand-*` scale (50–950, primary `brand-700` = `#015639`) — never raw
`blue-*`/`emerald-*` for brand UI. `gold-*` is a 10% accent only (badges,
rating stars, highlights); text on gold is `gold-900`/`brand-900`, never white.
**Art theme = `src/lib/theme.ts`** (files in `public/theme/`). Every
decorative picture comes from there so a re-skin only swaps art: page layout,
fonts, text, buttons and glass cards never change with the theme. Current
theme = the pixel-art biology map (same world as the learn-page journey map,
`public/journey/`): home hero has a night sky (painted on the hero section,
cream hero text) with a side-scrolling trail: 6 zones in study order
(forest, cell, plants, bones, mushroom, ruins), each 3 parallax layers
(far/mid/ground, `THEME.trail`), crossfading between zones, explorer walking
on the spot; on desktop the hero is exactly one screen tall; every page sits
on the same night sky (`sky.page`, plus a screen-pinned layer of stars and
drifting clouds that also slide up at 40% of the scroll speed, wrapping round, via `SkyBackdrop`). The trail starts at a random point of its
lap on each visit (`--trail-start` on <html>: inline script in AtlasHero for
full loads, `RandomTrailStart` for in-site visits).
Text set straight on the sky uses the `night-*` colours (`text-night-ink`
headings, `-body` paragraphs, `-muted` small print, `-accent` eyebrows/links;
tokens in globals.css); text inside glass cards keeps its usual dark colours.
Long text (legal pages) goes on a glass card. Navbar is frosted darker night sky
(`#0b0d13/90`, full width, white text; avatar shows one letter); `HillsDivider` is a
repeating forest strip whose bottom band = footer colour `brand-900`; auth
side panel = night sky (stars + clouds) + the forest-entrance scene filling
the space under the copy (top 70% shown) with the explorer walking up its
path; on desktop auth pages are one screen and never scroll; empty states / 404 / payment
success use `ThemeExplorer` poses.
Don't add per-section backgrounds. Cards are glass: `bg-white/90
backdrop-blur-md border-white/80 rounded-3xl`. Course cards = `CourseTicket`
(portrait boarding pass). Home = `AtlasHero` (copy + real BIO Atlas book
covers from `lib/atlas.ts` + trail backdrop) + `PopularCourses`. Animations
are pure CSS/SVG (`.atlas-*`, `.theme-*` in globals.css) and stop under
prefers-reduced-motion.
Opening a course map (`/learn/<id>`) from another page plays `MapClouds`:
clouds cover the page until the map picture and chapters are ready, then part
left/right (long version once a day per device, short after; tap skips; gives up
waiting after 5 s; not played when coming back from a lesson or exercises).
Display font `font-display` (Cormorant Garamond, Latin only).
Course thumbnail gradients come from `COURSE_COLOR_PRESETS`; old blue values
in DB/cart are remapped by `normalizeCourseColor()`. `emerald` = success state,
`amber` = warning state. React-email templates can't see our tokens → use
arbitrary hex (`bg-[#015639]`).

- **Live:** https://www.waritbiology.com
- **Repo:** github.com/SChaisalee/warit-project01 (PUBLIC — never commit secrets here)

## Tech stack

Next.js 16 (App Router + Turbopack) · TypeScript · Tailwind v4 (CSS-first
`@theme`) · **shadcn/ui on base-ui (NOT Radix)** · motion · lucide-react ·
font Prompt · Zustand (cart) + React Context (auth) · Supabase (DB/Auth/Storage)
· Stripe PromptPay · Resend (email) · Cloudflare R2 (video) ·
Vercel (host, region `sin1`, auto-deploy on push to `master`).

## ⚠️ Codebase rules — break these and the build fails

1. **base-ui, not Radix.** A button-that-is-a-link uses
   `<Button render={<Link href="/" />} nativeButton={false}>`. **Never `asChild`.**
   Accordion has no `type="single"` prop.
2. **Supabase never auto-grants.** New table/sequence → `GRANT` to both
   `authenticated` and `service_role`, or inserts fail (`permission denied` /
   sequence errors). Tables also need adding to the `supabase_realtime`
   publication by hand for Realtime to fire.
3. **Ownership checks need an admin bypass** (`profile.is_admin`) — otherwise
   the admin can't preview their own uploaded course.
4. **Static + DB course merge.** Static courses live in `src/lib/data.ts` — today only id 10 = flagship ATLAS (see `src/lib/atlas.ts`); the sample courses 1-9 were removed (code + DB) 2026-12-12.
   Admin-created courses = ids ≥ 100 in the `courses` table. Any lookup must
   cover both via `mergeCourses()` / `loadCourseById()` in `src/lib/courses-db.ts`.
   This blind spot has bitten admin/learn/my-courses/seed pages repeatedly.
5. **Next.js 16:** route `params` is a `Promise` — `await` it. API routes using
   Node libs (AWS SDK, Resend, Stripe) need `export const runtime = "nodejs"`.
6. Always `npm run build` before commit. Commit messages end with
   `Co-Authored-By: Claude ...`. Only push when asked; we push to `master`.

## Database (Supabase project `tlajijzveeztnfbbwaho`, Tokyo region)

`profiles` (has `is_admin`, trigger blocks self-escalation) · `orders` +
`order_items` · `user_courses` (entitlements) · `courses` (admin-made, id≥100) ·
`chapters` · `lessons` (`video_storage_key` → R2) · `course_previews` ·
`lesson_progress` · `exercise_sets` (answer sheets for the book's multiple-choice
questions: `questions` jsonb with the answer key + explanations, answer clip in
R2) + `exercise_attempts` — both RLS with NO policies and no anon/authenticated
grants: only the service-role `/api/exercises/*` and `/api/admin/exercises/*`
routes touch them, so the key stays hidden until a student passes. Each set
has `pass_percent` (default 60) and coin rewards `pass_coins` / `perfect_coins`
(full score pays perfect instead of pass). Below the mark the student sees only
their total and may retake; reaching it (`exercise_attempts.passed`) opens the
key, explanations and answer clip, pays coins once (`apply_coin_transaction`,
key `exercise-pass:<set>:<user>`) and ends the set (admins can still retake). `course_community`
(LINE Open Chat link per course; same no-policy setup, read only by
`/api/community` after a purchase check, pre-orders included). `course_zoom`
(live-class Zoom link per course; same setup and route, set in the admin course
page, shown as "เข้า Zoom" on My courses; host start links are refused). `course_files`
(study PDFs per course, files in R2 under `course-<id>/files/`; same no-policy
setup, served by `/api/course-files` to owners as 5-minute download links).
`order_items.book_only` marks a book bought later for a course the student
already owns (price 0; once per course unless that book order was cancelled).
Duplicate payments: a new checkout cancels the student's older unpaid Stripe
orders for the same course (status `cancelled`, PaymentIntent cancelled), and
an order paid for something already paid elsewhere gets `orders.duplicate_note`
(shown in admin orders + email to admins; refunds are manual in Stripe).
`course_sales` = "sales open" switch for static courses (readable by
everyone, written only by `/api/admin/course-sales/[courseId]`, flipped on
`/admin/courses/<id>`). Closed = the sales page shows `closed_note` instead of
the buy buttons, the cart blocks it and `/api/checkout` refuses it; no row =
open. BIO Atlas (10) starts closed ("เปิดขาย 15 ม.ค. 2570"); the admin opens it
by hand on launch day. Classes start 1 Mar 2570. Owner: never call it
a pre-order ("พรีออเดอร์"/"สั่งจอง") on the site and never state when books
ship; `lib/preorder.ts` only holds lessons back until classes start.
Storage buckets:
`avatars`, `course-thumbnails`. All have RLS + grants + indexes applied.

## Key files

`lib/data.ts` static catalog + Course type · `lib/courses-db.ts` static/DB merge
· `lib/auth-context.tsx` AuthProvider (user/profile/ownedCourseIds; split
`authLoading` vs `entitlementsLoading`) · `lib/use-user.ts` + `lib/use-ownership.ts`
read from context · `lib/auth-server.ts` (`authenticateRequest`, `adminClient`) ·
`lib/admin-server.ts` (`authenticateAdmin`) · `lib/r2-server.ts` (R2 multipart +
signed URLs) · `lib/email-server.ts` (Resend, fail-safe).

## State that lives OUTSIDE the repo (files can't show this)

- **`.env.local`** (gitignored) holds all secrets: Supabase url/publishable/
  service_role, STRIPE_SECRET_KEY + STRIPE_WEBHOOK_SECRET, Resend key,
  R2 account/access/secret/bucket. **The same vars must also be set in
  Vercel** (dashboard) — changing them requires a manual Redeploy.
- **Supabase dashboard:** schema, RLS, data, "Confirm email" toggle.
- **Payments:** Stripe PromptPay only (since 2026-12-02). Production (Vercel
  env) runs Stripe in **live** mode (owner, 2026-12-21); `.env.local` keeps a
  `sk_test` key, so local runs and scripts hit test mode. Stripe webhook →
  `…/api/webhooks/stripe` (signature-checked with STRIPE_WEBHOOK_SECRET).
  Payouts go to the bank from the Stripe Dashboard (Balances; no payout fee).
  Omise was removed from the code 2026-12-19; old orders still carry
  `payment_provider = 'omise'` / `omise_charge_id` in the DB as history.
- **Cloudflare R2:** bucket `warit-videos`; CORS allows waritbiology.com (www + bare), the vercel.app domain and localhost,
  ExposeHeaders incl. ETag/Content-Range, MaxAge 86400.
- **Video CDN Worker** `warit-video` (`workers/video-cdn`, deploy with
  `npx wrangler deploy` there): custom domain `video.waritbiology.com`, R2
  binding `BUCKET`, secret `VIDEO_TOKEN_SECRET` (same value as Vercel's). The
  site signs `?exp=&sig=` links (HMAC of key + expiry, 1 h) after its own access
  check; the Worker checks them and caches each whole file (<=500 MB) at the
  edge, keyed by the R2 key. Lesson, preview and exercise-answer videos use it
  when `VIDEO_CDN_URL` + `VIDEO_TOKEN_SECRET` are set, else plain R2 presigned
  links. Study PDFs always use presigned links. The CSP allows the domain.
- **Domain + email:** `www.waritbiology.com` is canonical (DNS on Cloudflare,
  DNS-only records to Vercel). Resend sends from the verified domain (sender =
  Vercel env `EMAIL_FROM`); Supabase auth mail goes through Resend SMTP.
- SQL migrations under `supabase/migrations/*.sql` are **already applied** to
  the live DB (don't re-apply blindly — check first).

## Status

Done: home/auth/cart/payment/learn/profile, Vercel deploy, Resend receipts,
avatar+thumbnail storage, R2 video upload (multipart + signed URL), admin
authoring (create course + chapters + lessons + preview clips).
Video CDN live since 2026-12-21 (Worker `warit-video`, Vercel has
`VIDEO_CDN_URL` + `VIDEO_TOKEN_SECRET`). Before it, R2 links already came from the Bangkok
edge at 35-50 Mbps; edge-cache hits answer a 1 MB range in ~200-300 ms vs
~320-440 ms uncached. A file is cached only after one full load from byte 0.
Also done: Google sign-in code (button enables itself once the provider is on
in Supabase), buy-now → QR directly, save-QR + polling on checkout, resume
video position (`lesson_progress.last_position_seconds`), progress on My
courses, curriculum + FAQ on sales page, ATLAS redesign. Instructor → `/about`,
FAQ → `/faq`. Contact/social links: `src/lib/site.ts` (empty = hidden).
Link-preview picture: edit `scripts/share-image/share-image.html`, run
`node scripts/share-image/build.mjs`. The teacher is "พี่ปลื้ม" across the site,
except the `/about` page (owner: leave it for now).

Pending / paused:
- Supabase free tier pauses after ~7 idle days (login/data break) — restore via
  MCP `restore_project`. `/api/health` queries the DB, so an uptime monitor
  polling it (UptimeRobot, every 5 min) also keeps the project awake.
- Supabase free-plan headroom (checked for ~250 students): video position goes
  to `lesson_progress` every 60 s while playing (plus pause / leave / lesson
  switch; the device keeps a 10 s copy), and the only Realtime channel is the
  checkout page's order listener (entitlements refresh on paid and on tab
  return instead of an always-open channel; free plan = 200 concurrent).
- Rate limits (`checkRateLimit` in `lib/rate-limit.ts`) share one counter in
  Upstash Redis when `UPSTASH_REDIS_REST_URL`/`_TOKEN` (or `KV_REST_API_*`) are
  set in Vercel; otherwise, or if Redis fails, each instance counts in memory.
- Admin test course "TEST 2" (102) is still published; "TEST" (101) was deleted
  2026-12-22.

## How we work

Claude edits locally → `npm run build` → commit → push → Vercel auto-deploys
(~2 min) → user tests on production. User handles: signing up services,
setting Vercel env vars, testing as a real user. For DB/dashboard changes a
Claude with the Supabase MCP can act directly; a plain file-reading agent
cannot — it can only read code and must ask the user to run DB/env steps.
