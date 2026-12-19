# Warit Biology

> เว็บเรียนชีววิทยา ม.ปลาย ออนไลน์ — ซื้อคอร์สด้วย PromptPay, เรียนผ่านแผนที่การผจญภัย, ทำแบบฝึกหัดจากหนังสือแล้วตรวจคะแนนทันที, สั่งหนังสือพร้อมติดตามพัสดุ และมีหลังบ้านครบสำหรับครู

**Live:** [waritbiology.com](https://www.waritbiology.com)

An online biology course platform for Thai high-school students, built and run
as a real product: students pay with PromptPay, learn on a pixel-art journey map,
check their answers to the book's exercises, and track their book delivery;
the teacher runs everything from an admin area.

![Home page](docs/screenshots/home.jpg)

| Course page | Course map |
| --- | --- |
| ![Course sales page](docs/screenshots/course-page.jpg) | ![Course journey map](docs/screenshots/course-map.jpg) |

![Admin charts (sample data)](docs/screenshots/admin-charts.jpg)
<sub>Admin charts, shown with sample data.</sub>

## Features

**For students**
- **PromptPay checkout** through Stripe: QR on screen (or saved to the phone), the order unlocks the moment the payment webhook lands. Pre-orders and an optional printed book set are part of the same order.
- **Journey map:** each chapter is a stop on a pixel-art map; stars show progress, and video lessons resume where you left off. Videos stream from Cloudflare R2 through short-lived signed URLs.
- **Exercises:** students work through the multiple-choice questions in the printed book and enter their answers online. The server grades them, then reveals the answer key, explanations and an answer video. Unlimited retakes, best score kept.
- **Book delivery:** a "My books" tab with the delivery steps, the Flash Express tracking number, and a photo upload to confirm receipt.
- **Course LINE group:** buyers get the course's Open Chat link and QR, and only buyers.

**For the teacher (admin)**
- Create courses, chapters and lessons; upload videos with resumable multipart uploads straight to R2.
- Build exercise sets: paste an answer key in one go, write explanations, upload answer clips, see every student's scores.
- Orders, students, shipping (bulk status, Flash export and import of tracking numbers) and book details.
- Overview numbers and charts: revenue and new students over time, sales per course with or without the book.
- Every sensitive admin action is written to an audit log.

## Security notes

- **Row Level Security on every table.** Tables that hold answer keys, community links and admin data have *no* client policies at all; only server routes using the service role can read them, after checking the caller.
- **The answer key never reaches the browser before a submission.** Grading happens on the server; the client only gets the number of choices per question.
- **Payments are confirmed by the provider, not the browser.** The Stripe webhook verifies its signature, and a single SQL function marks the order paid and grants the course in one transaction.
- **Admin rights can't be self-granted:** a database trigger blocks users from changing their own `is_admin`, and every admin API checks it again on the server.
- Rate limits on the endpoints that can be abused (checkout, exercise submits, video links, delivery photos); delivery photos have their GPS data stripped.
- No secrets in the repository: everything comes from environment variables (see below).

## Tech stack

| | |
| --- | --- |
| Framework | Next.js 16 (App Router, Turbopack), React 19, TypeScript |
| UI | Tailwind CSS v4, shadcn/ui on Base UI, lucide-react, Motion |
| Data & auth | Supabase (Postgres, Auth with email and Google, Storage, Realtime) |
| Payments | Stripe PromptPay (Omise kept as a fallback provider) |
| Video | Cloudflare R2 (S3 API, multipart upload, signed URLs) |
| Email | Resend + React Email receipts |
| Hosting | Vercel |
| Tests | Vitest |

## Project layout

```
src/
  app/(main)/        pages: home, courses, learn, checkout, my-courses, admin…
  app/api/           route handlers: checkout, webhooks, exercises, admin/*
  components/        UI, grouped by feature (course, exercises, checkout, admin…)
  lib/               domain logic: payments, grading, shipping, R2, auth helpers
supabase/migrations/ SQL schema, RLS policies and functions
```

## Running locally

```bash
npm install
cp .env.example .env.local   # then fill in your own keys
npm run dev                  # http://localhost:3000
npm test                     # unit tests
npm run build                # production build
```

You need your own Supabase project (apply `supabase/migrations/` in order), a
Stripe account with PromptPay, a Cloudflare R2 bucket and a Resend key. The
variable names are listed in [`.env.example`](.env.example).

## License

© Warit Biology. All rights reserved. The code is public to show how the
platform is built; it is not licensed for reuse. Course content, artwork and
the "Warit Biology" name belong to their owner.
