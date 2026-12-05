# Intervix

**Intervix** is an AI-powered mock interview marketplace where engineers practice 1:1 with senior interviewers from top companies. It combines slot-based scheduling, Stream HD video calls, a credit economy, AI-generated questions, and Gemini-powered post-interview feedback — all built on Next.js 16, React 19, Tailwind CSS 4, Prisma 7 (PostgreSQL), and Clerk authentication.

> **Live demo:** https://intervix-nine.vercel.app/
>
> **Built with:** Next.js 16 · React 19 · Tailwind CSS 4 · Prisma 7 · PostgreSQL · Clerk · Stream · Gemini · Arcjet · Resend · bun

---

## What Intervix does

Intervix solves a real problem: preparing for technical interviews is lonely and guesswork-heavy. Candidates don't know what interviewers actually evaluate, and experienced engineers who want to mentor have no easy way to monetize their time.

Intervix connects both sides:

*   **Interviewees** browse expert interviewers by category (Frontend, Backend, System Design, DSA, Behavioral, DevOps, Mobile, Full Stack), book 45-minute sessions using monthly credits, join HD video calls with screen sharing, and receive an AI feedback report after every call.
*   **Interviewers** set their availability and credit rate once, get booked automatically, use a live AI question generator tailored to each candidate's role, earn credits per session, and withdraw earnings on demand.

---

## Architecture diagram

The diagram below shows how data and requests flow through Intervix, from the browser to the database and external services.

```text
┌──────────────────────────────────────────────────────────────────────────────┐
│                              CLIENT LAYER (Next.js 16)                       │
│  App Router (Server Components)  ◄────────────────►  Client Components       │
│  app/(auth)   app/(main)   app/api         use-fetch, Sonner, shadcn/ui      │
└──────────┬────────────────┬──────────────────────────────────────────────────┘
           │                │
           │ HTTP (Next.js API Routes / Server Actions)                      │
           ▼                ▼
┌─────────────────────┐  ┌─────────────────────┐
│   Clerk Auth        │  │   Arcjet Security   │
│  (sign-in / sign-up │  │  (rate limiting,    │
│   /webhooks)        │  │   bot protection)   │
└──────────┬──────────┘  └──────────┬──────────┘
           │                        │
           └───────────┬────────────┘
                       │
                       ▼
         ┌───────────────────────────┐
         │   Prisma ORM (Client 7)   │
         │  connection pooling (pg)  │
         └───────────┬───────────────┘
                     │ SQL over TCP/TLS
                     ▼
         ┌───────────────────────────┐
         │   PostgreSQL Database     │
         │  User, Booking,           │
         │  Availability, Feedback,  │
         │  CreditTransaction,       │
         │  Payout                   │
         └───────────┬───────────────┘
                     │
   ┌─────────────────┼─────────────────┐
   │                 │                 │
   ▼                 ▼                 ▼
┌──────────┐   ┌──────────┐   ┌──────────────┐
│  Gemini  │   │  Stream  │   │   Resend     │
│ (AI      │   │ (video   │   │  (email      │
│  feedback│   │  calls,  │   │   notifications)│
│  reports)│   │  chat)   │   └──────────────┘
└──────────┘   └──────────┘
   ▲
   │
   └── AI Question Generator (live during interviews)
```

### How the layers interact

1. **Authentication** — Clerk verifies the user and issues a session. Every page/layout reads `currentUser()` server-side or `useAuth()` client-side.
2. **Routing** — Next.js App Router splits the app into public routes (`/`, `/explore`, `/interviewers/[id]`) and authenticated routes (`/dashboard`, `/appointments`, `/call/[callid]`, `/onboarding`).
3. **Data access** — Server Actions and API routes talk to Prisma, which uses a `pg` connection pool against PostgreSQL. A module-level singleton (`lib/prisma.js`) prevents duplicate clients in dev.
4. **Security** — Arcjet middleware guards API routes against bots and abuse.
5. **Real-time media** — Stream provides video/chat tokens for the call room (`/call/[callid]`).
6. **AI** — Gemini generates interview questions on demand and writes post-interview feedback reports (summary, technical, communication, problem-solving, strengths, improvements, rating).
7. **Payments / credits** — Credits are the native currency. Users buy credits via plans (Free / Starter / Pro); interviewers earn credits per session and request payouts.

---

## Data model (Entity-Relationship diagram)

```text
                     ┌──────────────┐
                     │     User     │
                     ├──────────────┤
                     │ id (UUID)    │
                     │ clerkUserId  │──┐
                     │ email        │  │
                     │ name         │  │
                     │ role         │──┼── UNASSIGNED / INTERVIEWEE / INTERVIEWER
                     │ credits      │──┤  (interviewee balance)
                     │ currentPlan  │──┤
                     │ bio / title  │──┤  (interviewer profile)
                     │ company      │──┤
                     │ yearsExp     │──┤
                     │ categories   │──┐
                     │ creditRate   │──┘  (credits per session)
                     │ creditBalance│──┘  (interviewer earnings)
                     │ createdAt    │
                     └──────┬───────┘
                            │
        ┌───────────────────┼───────────────────┐
        │                   │                   │
   ┌────┴────┐      ┌───────┴──────┐     ┌──────┴──────┐
   │Booking  │      │Availability  │     │ Payout      │
   ├─────────┤      ├──────────────┤     ├─────────────┤
   │ id      │      │ id           │     │ id          │
   │intervieweeId (M:1)│ interviewerId (M:1)│ interviewerId (M:1)
   │interviewerId      │ startTime  │     │ credits     │
   │startTime          │ endTime    │     │ platformFee │
   │endTime            │ status     │     │ netAmount   │
   │status             └──────┬─────┘     │ status      │
   │creditsCharged           │           └──────┬───────┘
   │streamCallId             │                  │
   │recordingUrl             │                  │
   └──────┬───────┘           │                  │
          │                   │                  │
   ┌──────┴───────┐      ┌────┴─────┐            │
   │ Feedback     │      │Booking   │            │
   ├──────────────┤      │(1:1)     │            │
   │ bookingId(1:1)│     └──────────┘            │
   │ summary      │                               │
   │ technical    │        ┌──────────────┐      │
   │ communication│        │CreditTransaction│   │
   │ problemSolving│       ├───────────────┤    │
   │ recommendation│       │ userId (M:1)  │◄───┘
   │ strengths[]   │       │ type          │
   │ improvements[]│       │ bookingId     │
   │ overallRating │       └───────────────┘
   │ sessionRating │
   └───────────────┘
```

### Entity descriptions

| Model | Purpose |
|-------|---------|
| **User** | Central account. Holds role (`UNASSIGNED`, `INTERVIEWEE`, `INTERVIEWER`), Clerk ID, email, profile fields, credit balances, and plan. |
| **Availability** | Time windows an interviewer is open for bookings. Indexed by interviewer + start time for fast slot lookup. |
| **Booking** | A scheduled mock interview. Links one interviewee and one interviewer, stores time range, status, credits charged, Stream call ID, and recording URL. |
| **Feedback** | One-to-one with a completed booking. AI-generated summary plus per-dimension ratings (technical, communication, problem-solving) and an overall rating. |
| **CreditTransaction** | Ledger entry for every credit movement: purchase, booking deduction, booking earning, or admin adjustment. |
| **Payout** | Interviewer withdrawal requests. Tracks credits, platform fee, net amount, payment method, and processing status. |

---

## Key user flows (step by step)

### 1. Onboarding (role selection)
```
Visitor lands on /
    │
    ▼
Clerk sign-in / sign-up
    │
    ▼
/onboarding  ◄── chooses INTERVIEWEE or INTERVIEWER
    │
    ├─ INTERVIEWEE ────────────────► /explore
    │                                  (browse interviewers)
    │
    └─ INTERVIEWER ────────────────► /dashboard
                                         (title, company,
                                          years exp, categories, bio)
```

### 2. Booking a session (interviewee perspective)
```
1. Browse /explore → filter by category (Frontend, DSA, System Design…)
2. Open /interviewers/[id] → view bio, specialties, credit rate
3. SlotPicker renders the interviewer's availability for the next N days
   └─ generateSlots() splits the daily window into 45-minute blocks
   └─ Past slots are skipped; overlapping bookings are marked isBooked
4. Pick an open slot → confirm booking
5. Prisma creates a Booking (status: SCHEDULED)
   └─ Deducts creditsCharged from interviewee
   └─ Creates CreditTransaction (type: BOOKING_DEDUCTION)
   └─ Creates a Stream call (streamCallId)
6. User receives a confirmation and can join at /call/[callid]
```

### 3. During the call
```
Interviewer opens /call/[callid]
    │
    ▼
Stream video/chat room loads (screen sharing built in)
    │
    ├─ AI Question Generator (Gemini) suggests role-specific questions
    │   (system design, behavioural, DSA — tailored to candidate level)
    │
    └─ Interviewer and interviewee talk for 45 minutes
```

### 4. After the call (feedback & earnings)
```
Booking status → COMPLETED
    │
    ▼
Gemini generates a Feedback report:
    ├─ summary
    ├─ technical / communication / problem-solving text
    ├─ strengths[] / improvements[]
    └─ overallRating (POOR / AVERAGE / GOOD / EXCELLENT)
    │
    ▼
Credits flow:
    ├─ Interviewer earns creditsCharged
    │   └─ CreditTransaction (type: BOOKING_EARNING)
    └─ Interviewee can view recording (Pro plan) and full feedback
```

### 5. Interviewer dashboard & payouts
```
Interviewer visits /dashboard
    ├─ Earnings tab: credit balance + withdrawal history
    ├─ Appointments tab: upcoming & past bookings
    └─ Availability tab: set / edit time windows
    │
    └─ Request payout → Payout record (status: PROCESSING)
        └─ Admin processes → status: PROCESSED, netAmount paid out
```

---

## Real-life usage scenarios

### Scenario A: A frontend engineer preparing for a Meta L5 interview
*   Priya is a frontend engineer targeting an L5 role at Meta. She buys the **Starter plan** ($29/month, 5 credits).
*   On `/explore`, she filters by **Frontend** and **React Performance**, finds an interviewer who worked at Meta, and books a 45-minute slot for Tuesday evening.
*   During the call, the interviewer uses the **AI Question Generator** to ask a live React performance optimization question tailored to L5.
*   After the call, Gemini writes a feedback report rating her **technical** as GOOD and **communication** as EXCELLENT, with concrete improvements.
*   Priya reviews the recording (Pro feature) and re-books next week.

### Scenario B: A senior engineer monetizing mentorship
*   Marcus is a senior backend engineer at Google with 8 years of experience. He signs up as an **INTERVIEWER**.
*   He sets his availability (Mon–Fri, 6–9 PM), sets his rate at **10 credits/session**, and lists **Backend** and **System Design** categories.
*   Candidates book his open slots automatically. Each completed session adds credits to his `creditBalance`.
*   Once he accumulates enough credits, he submits a **Payout** request from his dashboard and withdraws to his bank account.

### Scenario C: A career-changer practicing behavioral interviews
*   Leo is switching from teaching to software engineering. He has no interview experience.
*   On the Free plan (1 credit/month), he books one session with a behavioral specialist.
*   The AI co-pilot generates STAR-method behavioral questions, and the post-call feedback report highlights his communication strengths and where to improve.
*   He uses the feedback to prepare for real interviews and books another session the following month.

---

## Directory structure

```
intervix/
├── app/
│   ├── (auth)/                 # Auth routes (sign-in, sign-up)
│   │   ├── sign-in/
│   │   ├── sign-up/
│   │   └── layout.jsx
│   ├── (main)/                 # Authenticated feature routes
│   │   ├── page.jsx            # Landing shell
│   │   ├── onboarding/         # Role selection + profile setup
│   │   ├── explore/            # Interviewer discovery grid
│   │   ├── interviewers/[id]/  # Interviewer profile + SlotPicker
│   │   ├── appointments/       # My sessions (interviewee view)
│   │   ├── dashboard/          # Interviewer dashboard (earnings, appointments, availability)
│   │   ├── call/[callid]/      # Stream video call room
│   │   └── payout/[id]/        # Payout request flow
│   ├── api/
│   │   └── webhooks/
│   │       └── stream/         # Stream webhook handler
│   ├── layout.js               # Root layout (Clerk, themes, fonts)
│   ├── page.js                 # Marketing landing page
│   └── globals.css
├── components/
│   ├── ui/                     # shadcn/ui primitives (button, badge, input, etc.)
│   ├── animate-ui/             # Background animations (gravity stars)
│   ├── animate-code.jsx        # Hero code-typing demo
│   ├── AppointmentCard.jsx     # Booking card with feedback + call actions
│   ├── BentoCard.jsx           # Feature card (homepage)
│   ├── CreditButton.jsx        # Header credit balance display
│   ├── FeedbackModal.jsx       # Post-interview feedback viewer
│   ├── Header.jsx              # Top navigation + auth + role redirect
│   ├── PricingSection.jsx      # Free / Starter / Pro plans
│   ├── reusables.jsx           # Shared page headers + typography
│   ├── RoleRedirect.jsx        # Post-login route redirection by role
│   ├── theme-provider.jsx      # Dark/system theme
│   └── UpgradeModal.jsx        # Plan upgrade prompt
├── hooks/
│   ├── use-fetch.jsx           # Wrapper around Server Actions (data/loading/error)
│   ├── use-highlighted-code.js # Syntax highlighting for code demos
│   └── use-mobile.js           # Mobile breakpoint detection
├── lib/
│   ├── data.js                 # Static content (LOGOS, AI_TAGS, PLANS, ROLES, CATEGORIES, EXPECT_ITEMS)
│   ├── helpers.js              # Date/time + slot generation utilities
│   ├── prisma.js               # Prisma client singleton with pg connection pool
│   ├── arcjet.js               # Arcjet security config
│   ├── checkUser.js            # Current user resolver
│   ├── highlighter.jsx         # Shiki code highlighter
│   └── utils.js                # cn() class-name merger
├── prisma/
│   ├── schema.prisma           # Data model (PostgreSQL)
│   ├── migrations/             # SQL migration history
│   └── seed.js                 # Database seed script
├── emails/                     # Resend email templates
├── public/                     # Static assets (logos, avatars)
├── actions/                    # Server Actions (onboarding, booking, dashboard, call, etc.)
├── next.config.mjs
├── components.json             # shadcn/ui config
├── prisma7.config.ts
├── proxy.ts
├── .env                        # Environment variables (not committed)
└── package.json                # bun lockfile present (bun.lock)
```

---

## Tech stack

| Layer | Technology | Role |
|-------|-----------|------|
| Framework | Next.js 16 (App Router) | Pages, routing, Server Actions |
| UI | React 19 + Tailwind CSS 4 | Components, styling |
| UI primitives | shadcn/ui + Radix | Accessible components |
| Auth | Clerk | Authentication, user management, plans |
| Database | PostgreSQL + Prisma 7 | Data modeling, queries, migrations |
| Video/Chat | Stream | HD video calls, screen sharing, recording |
| AI | Google Gemini | Question generation, feedback reports |
| Security | Arcjet | Rate limiting, bot protection |
| Email | Resend | Transactional emails |
| Payments/credits | Native credit system | Session currency, payouts |
| Animations | Motion + @animate-ui/react | Page transitions, backgrounds |
| Charts | Recharts | Dashboard analytics |
| Runtime | bun | Package manager, dev server |

---

## Getting started

### Prerequisites
*   [bun](https://bun.sh) (v1.4.4+)
*   A PostgreSQL database (local or hosted)
*   Clerk account (API keys)
*   Stream API keys (video/chat)
*   Gemini API key (AI features)
*   Arcjet keys (security)
*   Resend API key (emails)

### Installation

```bash
# Clone the repo
git clone <your-repo-url>
cd intervix

# Install dependencies
bun install

# Copy environment variables
cp .env.example .env   # create .env if it doesn't exist

# Set up the database
bunx prisma migrate dev
bunx prisma generate

# Seed optional demo data
bun run prisma/seed.js   # or your seed command

# Start the dev server
bun dev
```

Open [http://localhost:3000](http://localhost:3000).

### Required environment variables

Create a `.env` file with at least:

```env
DATABASE_URL="postgresql://user:password@localhost:5432/intervix"

# Clerk
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_...
CLERK_SECRET_KEY=sk_test_...
CLERK_WEBHOOK_SECRET=whsec_...

# Stream
NEXT_PUBLIC_STREAM_API_KEY=...
STREAM_API_SECRET=...

# Gemini (AI questions + feedback)
GEMINI_API_KEY=...

# Arcjet (security)
ARCJET_KEY=...

# Resend (emails)
RESEND_API_KEY=re_...
```

---

## Available scripts

| Script | Description |
|--------|-------------|
| `bun dev` | Start Next.js dev server with Turbopack |
| `bun build` | Production build |
| `bun start` | Start production server |
| `bun lint` | Run ESLint |
| `prisma generate` | Generate Prisma Client (runs on postinstall) |
| `prisma migrate dev` | Create and apply a migration |
| `prisma studio` | Open Prisma Studio to inspect the DB |

---

## Contributing

1. Fork the repository.
2. Create a feature branch (`git checkout -b feature/your-feature`).
3. Commit your changes (`git commit -m "feat: add your feature"`).
4. Push to the branch (`git push origin feature/your-feature`).
5. Open a Pull Request.

Please follow the existing code style (Tailwind classes, Server Components by default, `"use client"` only where interactivity is needed).

---

## License

This project is private and maintained by the Intervix team.

---

Built with <3 for engineers who want to interview with confidence.