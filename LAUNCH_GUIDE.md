# Launching Trackrise: the owner's guide

Everything you have to do yourself, in the order you have to do it, with what
each step costs and how long it takes. Written for someone who has never
launched an app or run a business.

**One warning before you start.** This guide explains how things generally work
in the United States, and in Michigan where the figures are state-specific. It
is not legal or tax advice, and the numbers change every year. Before you file
anything or claim a deduction, confirm it with a CPA or the official page. Every
figure here has its source at the bottom, with the date it was checked.

---

## Part 0: the shape of the whole thing

You are doing three separate things, and people get stuck because they mix them
up:

| | What it is | What it costs |
|---|---|---|
| **The business** | Who legally sells the app, and who pays the tax | $0 to $50 to start |
| **The stores** | Apple and Google's permission to sell to their customers | $99 a year + $25 once |
| **The app** | The thing you already have, which is built and tested | $0 so far |

The app is the part that is nearly finished. The business and the stores are the
part that is not started. That is normal, and it is the right order: you cannot
finish the store listing until you know who the seller is.

**Roughly what it costs to get live:** $124 to $174 in the first year, plus about
$20 a year for a web address if you want one.

---

## Part 1: the business (about 2 hours, $0 to $50)

### Step 1 — Decide: sole proprietor or LLC

This is the first real decision, and it changes the steps after it.

**Sole proprietor** means you sell as yourself. It costs nothing and takes no
paperwork: if you sell something today, you are one already. The catch is that
there is no line between you and the business. If someone sues over the app,
your own savings and car are in reach.

**An LLC (Limited Liability Company)** is a separate legal "person" that owns the
app. If it is sued, what is at risk is what the LLC owns, not your house. In
Michigan it costs **$50** to start and **$25** a year to keep.

**What I would do, and why it is not really about lawsuits.** Get the LLC, but
for a practical reason most guides miss:

> Google Play requires new **personal** developer accounts to run a closed test
> with **at least 12 testers, opted in for 14 straight days**, before you may
> sell to the public. **Organization** accounts are exempt from that rule. An
> organization account needs a legal entity and a free D-U-N-S number.

So the $50 LLC can be what gets your app on Google Play without rounding up 12
people who will stay opted in for two weeks. If you can find 12 testers easily,
the personal account is fine and cheaper. Both ways work. Decide this now,
because everything else is filed in that name.

**If you choose the LLC:**
1. Pick a name no one in Michigan is using. Search LARA's business name database
   first; it is free.
2. File the **Articles of Organization (form CSCL/CD-700)** with LARA's
   Corporations Division, online. **$50, non-refundable.**
3. Put **February 15** in your calendar, every year: Michigan LLCs file an
   **annual statement, $25**. Missing it eventually puts the LLC out of good
   standing, and restoring it costs more.
4. Write an **operating agreement**, even as the only member. Michigan does not
   file it, but banks ask for it and it is what shows the LLC is real.

### Step 2 — Get an EIN (20 minutes, free)

An EIN is a tax ID number for the business, like a social security number for
the company. Get it directly from **irs.gov** — it is free and issued
immediately. Sites that charge $70 for one are reselling a free form.

You want it so you are not typing your social security number into Apple,
Google, Stripe and every form after that.

### Step 3 — A separate bank account (1 hour, usually free)

Open a business checking account in the business's name, and run every app cost
and every dollar of app income through it. Nothing personal.

This is the single highest-value habit in this whole guide. It is what makes tax
time an hour instead of a weekend, it is what makes deductions provable, and for
an LLC it is what keeps the liability protection intact. Mixing the money is how
people lose that protection in court.

---

## Part 2: the stores (about 3 hours of forms, $124, then waiting)

### Step 4 — Apple Developer Program ($99 a year)

Enrol at developer.apple.com. $99 per membership year, and it renews.

- **As an individual:** no D-U-N-S number needed. Your own legal name shows as
  the seller on the App Store.
- **As an organization:** your business name shows as the seller, but you need a
  free **D-U-N-S number** registered to the LLC. Allow **up to 5 business days**
  for Dun & Bradstreet to issue it.

Apple says converting an individual account to an organization account later
requires contacting them, so choose deliberately. If you formed the LLC, enrol
as the organization and start the D-U-N-S request first, since it is the slow
part.

### Step 5 — Google Play Console ($25, once)

Register at play.google.com/console. **$25 one-time**, no renewal.

Choose **organization** if you formed the LLC (needs the D-U-N-S number) to skip
the 12-tester rule. Choose **personal** if you did not, and start lining up your
12 testers now — they must stay opted in for 14 continuous days, and anyone who
drops out early does not count.

### Step 6 — What each store takes

| | Standard cut | Small business cut |
|---|---|---|
| **Apple** | 30% | **15%** if your revenue stays under $1M/year |
| **Google** | 30% | **15%** on your first $1M each year |

Apply to **Apple's App Store Small Business Program**. It is a form, it is free,
and until you are making a million dollars a year it halves Apple's cut. Google
applies its reduced rate on the first $1M automatically.

**The thing to understand about in-app payments:** inside the phone apps, Apple
and Google generally require their own payment systems for digital subscriptions,
and that is where the 15% goes. Stripe on the website does not pay that cut. So
Pro bought on the website costs you Stripe's fee (a few percent), and Pro bought
inside the app costs you 15%. Rules about linking out to the web have been
changing; check the current App Review Guidelines before you build any link.

---

## Part 3: the legal pages (about 1 hour, $0)

### Step 7 — Fill in the blanks on the pages the app already has

The app already ships a privacy policy, terms, a refund policy and a
delete-account page. They have blanks in them. Both stores check these, and
Apple rejects apps whose privacy policy link is dead or generic.

You need to fill in:
- **Who you are:** your name, or the LLC's name once it exists.
- **Where you are:** city and country is enough. A full street address is not
  required for a one-person app, and publishing your home address is a real
  privacy cost. A PO box or a registered agent's address is the usual answer if
  a form demands a street address.
- **A contact email.** Use a separate one, like `support@`, not your personal
  Gmail. It goes on a public page and it will get spam.
- **The Pro price**, once you have decided it.

**Understand that these pages are public and permanent.** They are the one place
in this launch where your personal details get published, so decide deliberately
what goes on them.

### Step 8 — The privacy answers both stores ask for

Both stores make you declare what data the app collects. The answers are already
written out in `store/LISTING.md`. The short version, which happens to be the
honest version: no ads, no tracking, and data only leaves the phone if someone
chooses to make a cloud account.

That is a genuine selling point, and it is worth putting in the store
description, because almost nothing else in this category can say it.

### Step 9 — Rules you should know exist

- **Children.** Do not aim the app at under-13s, and do not pick a kids
  category. That pulls in a federal law (COPPA) with real penalties and a much
  harder review. Rate it for teens and up.
- **People outside the US.** If anyone in Europe or California uses it, their
  privacy laws apply to you. What those laws mainly demand — tell people what
  you collect, let them get a copy, let them delete it — the app already does.
- **Health claims.** A habit and gym tracker is fine. The moment the listing
  says it diagnoses, treats or prevents anything, it becomes a regulated medical
  product. Never write "treats" in a store listing.
- **Your own content.** Do not use a song, a photo or a brand you do not own in
  screenshots or videos. This is the most common reason a small app's video gets
  pulled.

---

## Part 4: the store listing and the video (a weekend, $0)

### Step 10 — Screenshots

Already done. There are six for each store in `store/ios` and `store/android`,
in the exact sizes Apple and Google require, plus the wide banner Google asks
for. If you change how the app looks, run `npm run store:assets` and they
regenerate.

### Step 11 — The video

This is the part you asked about, and it is worth doing: a listing with a video
converts better than one without.

**What Apple accepts (the "app preview"):**
- **15 seconds minimum, 30 seconds maximum.** This is strict.
- Up to 500 MB, H.264 or ProRes 422 (HQ).
- It has to be the app itself on a real device, not a slideshow of marketing
  graphics.

**What Google accepts (the "promo video"):**
- You give Play Console a **YouTube link**, not a file.
- It must be a normal video, not a Short, not a playlist, not a live stream.
- **Monetization off**, embeddable, and you must own everything in it.
- Google's own cap is 30 minutes, but nobody watches more than 30 seconds. Make
  one 20-30 second video and use it for both stores.

**How to actually make it, free, on the phone you have:**
1. Put the app on a phone and fill it with believable data. Not empty, not
   absurd. The same sample data the screenshots use is the right level.
2. Screen-record it: iPhone records from Control Centre, Android from Quick
   Settings. Record several short takes of single actions, not one long wander.
3. The 30 seconds that work, in order: the day ring filling in, ticking a habit,
   logging a gym set, the score going up, then the name and "free".
4. Trim and join the clips in CapCut or iMovie, both free. Add short on-screen
   words, because most people watch with the sound off.
5. **No music you did not pay for or make.** This is what gets videos removed.
   Either silence, or a track from a library that explicitly licenses it.

**Where to post it besides the stores:** the same 30-second clip is what you post
as a TikTok, a Reel and a YouTube Short. Vertical, under a minute, the app
on-screen in the first second. For a fitness-and-habit app, the posts that work
are not ads for the app; they are your own progress, with the app visible in it.
You already have a real story for that, which is worth more than any ad budget
you could buy.

### Step 12 — The name

"ReBorn" is taken on the App Store, and two apps cannot share a name. The app has
since been renamed **Trackrise**, so check that one is clear on both stores
before you file anything, and reserve it as soon as you have an account. Also
check that the matching web address and the social handles are free, on the same
day, so they match.

---

## Part 5: launch day and after

### Step 13 — Submit

1. **Google first.** Review is usually faster, and if you are on a personal
   account the 14-day test has to finish anyway. Start that clock early.
2. **Then Apple.** First reviews commonly take a few days and first-time
   rejections are normal, not a verdict. The usual reasons are a broken privacy
   link, a reviewer who could not get into the app, or a listing that promises
   something the app does not do. The note telling Apple's reviewer how to get
   in is already written in `store/LISTING.md`.
3. **Do not announce a launch date** until Apple has approved it.

### Step 14 — What to watch in the first month

- **Crashes**, in both consoles. Fix a crash before you add a feature.
- **Reviews**, and reply to them. Early reviews shape everything after.
- **Where people stop.** The app's own first-run flow tells you if people get
  past the welcome screen.
- **Refunds.** Both stores let customers refund, and you eat it. A sudden run of
  refunds means the listing is promising something the app is not delivering.

---

## Part 6: tax, and how to pay less of it legally

You said you want to learn this, so this part explains how it works, not just
what to click. The legal ways to pay less tax are mostly boring and mostly
bookkeeping. Anyone selling you something more exciting than this is selling you
an audit.

### How the money is taxed in the first place

A one-person business is not taxed like a job. Nobody withholds anything, and
the business's profit lands on your personal return.

> **Profit = what came in − what you spent on the business.** You are taxed on
> the profit, not on what came in.

That one sentence is the whole game. Every legal way to pay less tax is either
making the "what you spent" side complete and provable, or changing which taxes
apply to the profit.

On that profit you pay two separate things:

1. **Income tax**, at your normal rate.
2. **Self-employment tax, 15.3%**, which is Social Security and Medicare. At a
   job your employer pays half of this and you never see it. Working for
   yourself, you pay both halves. This is the tax that surprises people.

The 12.4% Social Security part only applies up to a yearly wage base, **$184,500
for 2026**. The 2.9% Medicare part has no ceiling.

You must file a Schedule C once net self-employment income is **$400 or more**
for the year. That is a very low bar: it is not "once it's a real business".

### Lever 1: deduct everything that is genuinely a business cost

This is where almost all the savings are for a business your size, and it is
unglamorous. A cost is deductible if it is ordinary and necessary for the
business. For this app, that already includes:

| Cost | Roughly |
|---|---|
| Apple Developer Program | $99 a year |
| Google Play registration | $25 once |
| Vercel hosting | $0-$20 a month |
| Supabase | $0, or $25 a month on Pro |
| Web address | ~$20 a year |
| LLC filing and annual statement | $50, then $25 a year |
| Design or stock assets | varies |
| Accounting software, CPA fees | varies |
| The share of your phone and internet used for the business | a percentage |

Two more worth knowing by name:

- **Start-up costs.** Money spent getting the business going before it opened is
  treated specially: a chunk is deductible in the first year and the rest spread
  over years. Keep every receipt from before you launch, including ones from
  before the LLC existed.
- **The home office.** If a specific part of your home is used regularly and
  **only** for the business, a share of rent, heat and power is deductible, and
  there is a simplified flat-rate method per square foot. "Only" is strict: the
  kitchen table does not count. Confirm the current rate in IRS Publication 587.

**What makes a deduction survive:** a record, written at the time, of what it was
and why it was for the business. A bank statement line is not enough on its own.
Business account plus a receipts folder plus bookkeeping software is the whole
system, and it takes about ten minutes a week.

### Lever 2: the 20% deduction almost everyone misses

**Section 199A, the Qualified Business Income deduction**, lets most small
business owners deduct **20% of business profit** before income tax. Earn
$10,000 of profit and you may only pay income tax on $8,000.

It was due to expire after 2025 and was made **permanent** by the 2025 tax law.
For 2026 the full deduction applies below **$201,750 single / $403,500 joint**,
with phase-outs above that. At your scale: you are below the threshold, so it
simply applies. Your tax software or CPA handles it, but know it exists so you
can check it was taken.

### Lever 3: the S-corp election — later, not now

This is the one people hear about and reach for too early.

Once profit is reliably high, the business can elect to be taxed as an
**S corporation**. Then you pay yourself a **reasonable salary**, which is
subject to the 15.3% payroll tax, and take the rest as a distribution, which is
**not**. The savings are real: on the Social Security part alone, moving $50,000
from salary to distribution saves roughly $6,000.

**Why not now:**
- You need real payroll, with filings every quarter. That costs money and time.
- "Reasonable salary" is not your choice. Pay yourself too little and the IRS
  can recharacterize it, with penalties. It has to match what someone would be
  paid to do your job.
- Salary is excluded from the 20% deduction above, so below the thresholds a
  lower salary shrinks that deduction and eats part of what you saved.
- The accounting cost is a few thousand a year.

**The honest rule of thumb:** it starts being worth running the numbers at around
**$40,000-$50,000 of profit a year**, and below that it usually costs more than
it saves. Until then, a plain LLC taxed as a sole proprietorship is the right
answer. Do not pay anyone to set up an S-corp for an app earning $200 a month.

### Lever 4: retirement accounts, the biggest one nobody mentions

A self-employed person can open a **SEP-IRA or a solo 401(k)** and put away far
more than a regular IRA allows — a large share of profit, with the contribution
reducing taxable income now. For a profitable one-person business this is
usually the single largest legal reduction available, bigger than any gadget you
could buy to "write off". Limits change yearly; ask a CPA what your number is.

### The part that trips everyone: quarterly payments

Nobody is withholding tax for you. The IRS expects it four times a year, and
underpaying brings a penalty even if you pay in full in April.

**The habit that solves it:** every time money arrives, move **25-30%** of it
into a separate savings account the same day, and never touch it. Pay the
quarterly estimates from that account. People who do this find tax season
boring; people who do not find it frightening.

### Sales tax, briefly

Michigan's sales tax is 6%, prewritten software is taxable, and other digital
goods generally are not. Where SaaS and subscriptions land is genuinely murky:
the state's guidance is Revenue Administrative Bulletin 2023-10.

**For the stores, you mostly do not have to care.** Apple and Google act as
marketplace facilitators and handle sales tax on store purchases themselves.
Where it matters is subscriptions sold directly on your website: Stripe Tax can
calculate and collect it. Ask a Michigan CPA about your specific setup before
you sell the first web subscription — not after.

### The three mistakes that cost the most

1. **Mixing personal and business money.** Costs you deductions, and for an LLC
   it can cost you the liability protection you paid for.
2. **No records.** An undocumented deduction is a deduction you lose, with
   interest, two years later.
3. **Deducting things that are not business costs.** Writing off a personal
   vacation because you answered email there is not a strategy; it is the thing
   audits are for. The line is real and defending the wrong side of it is
   expensive.

### When to hire a CPA

Before your first full tax year ends, not in April. A few hundred dollars for a
Michigan CPA who works with small software businesses buys you: the right entity
choice, the right quarterly numbers, the deductions you did not know about, and
someone who signs the return. That fee is itself deductible.

**Questions worth asking them, in this order:**
1. Given my numbers, should I stay a sole proprietorship or elect S-corp, and at
   what profit does that change?
2. What exactly do I owe each quarter, and when?
3. Do I need to collect Michigan sales tax on web subscriptions?
4. Which retirement account fits, and how much can I put in?
5. What records do you want from me, and in what format?

---

## Part 7: the four ways a launched app bites people

These are the real stories, and where Trackrise stands against each. They are
worth knowing before launch, not after.

### 1. The surprise cloud bill

A developer's hobby site was hit with junk traffic and Netlify invoiced about
**$104,500**. A startup called Milkie Way set a **$7** budget on Google Cloud and
woke up to a **$72,000** bill from buggy code. Both were eventually forgiven, but
neither had any right to be. Spending "budgets" on most clouds are alerts, not
caps: they tell you it happened, they do not stop it.

**Trackrise today:** low risk, because almost everything runs on the phone and
there is very little server to abuse. All four server endpoints check a secret
before doing work.

**The one thing to set:** the daily keep-alive endpoint only checks a secret
**if `CRON_SECRET` is set** in Vercel. Set it, in Vercel's environment variables.
It costs nothing, Vercel then sends it automatically on the daily run, and
without it anyone who learns the address can call it over and over.

**Also do this, once:** turn on a spend limit and a billing alert in both Vercel
and Supabase, and check what each does when the limit is hit — pausing the
project is the behaviour you want, not "keep serving and invoice me".

### 2. Vibe-coded apps leaking their whole database

**CVE-2025-48757** is the one everybody cites: apps generated by Lovable shipped
with database rules that looked present but let anyone read or write whole
tables. One scan found hundreds of exposed endpoints across 170 projects, with
emails and payment details in them. Nothing was hacked. The door was simply
unlocked, and no one checked.

**Trackrise today:** this specific hole is closed, and I verified it rather than
assuming. Row-level security is on; a signed-in person can read only their own
rows; **there is no direct write permission at all** — every write goes through
one function that checks who you are first; and the paid-status table can only
be written by the payment webhook. That is a stricter setup than the apps in
that CVE had.

**The gap that is still open:** there is no cap on how much one account can
store, so one person could fill the database. The fix is written and waiting in
an unmerged pull request, and it needs the database file re-run in Supabase
afterwards to take effect.

### 3. Accessibility lawsuits

Thousands of ADA Title III suits over websites are filed in the US every year,
and small businesses are targeted precisely because they settle. The usual
trigger is mechanical: unlabelled buttons, unreadable contrast, things only
reachable by mouse.

**Trackrise today:** it now runs an automatic WCAG 2.1 AA check on all five tabs
on every change (`npm run test:e2e:a11y`). At the time of writing it passes with
zero violations. One real issue was found and fixed doing this: the score pill
was announced as "Your score, 40" while showing "Score 40", so voice control
could not reach it by name.

A clean automated check is not the same as being fully usable by a blind person
— it catches the mechanical failures, which is most of what these suits allege.

### 4. Texting and emailing people

**TCPA** is the US law on automated texts and calls. Damages run per message, so
a single careless marketing blast to a few thousand people is an existential
number. Email has gentler rules (CAN-SPAM) but still requires a working
unsubscribe link and a real postal address.

**Trackrise today:** not exposed. It sends no texts and no marketing email, and
its reminders are local notifications on the person's own phone.

**If that ever changes:** never text anyone who did not clearly ask for texts,
keep the record proving they asked, and put a working unsubscribe in every
marketing email before the first one goes out.

---

## Sources

Checked 26 December 2026. Fees and tax figures change; confirm before filing.

- Apple Developer Program fee, individual vs organization, D-U-N-S —
  [developer.apple.com/programs/enroll](https://developer.apple.com/programs/enroll/),
  [D-U-N-S help](https://developer.apple.com/support/D-U-N-S/)
- App Store Small Business Program —
  [developer.apple.com/app-store/small-business-program](https://developer.apple.com/app-store/small-business-program/)
- App preview specifications (15-30s, 500 MB, H.264/ProRes) —
  [App Store Connect Help](https://developer.apple.com/help/app-store-connect/reference/app-information/app-preview-specifications)
- Google Play $25 fee and the 12-tester / 14-day rule —
  [Play Console Help](https://support.google.com/googleplay/android-developer/answer/14151465?hl=en-GB)
- Google Play promo video rules —
  [Play Console Help](https://support.google.com/googleplay/android-developer/answer/1078870)
- Michigan LLC $50 filing and $25 annual statement due 15 February —
  [LARA Corporations FAQ](https://www.michigan.gov/lara/bureau-list/cscl/corps/frequently-asked-questions),
  [annual statements](https://michigan.gov/lara/bureau-list/cscl/corps/michigan-business-roadmap/annual-reports-and-annual-statements)
- Michigan sales tax on software and digital goods —
  [Revenue Administrative Bulletin 2023-10](https://www.michigan.gov/taxes/rep-legal/rab/2023-revenue-administrative-bulletins/revenue-administrative-bulletin-2023-10)
- Schedule C and self-employment basics —
  [IRS Schedule C instructions](https://www.irs.gov/instructions/i1040sc),
  [IRS Publication 334](https://www.irs.gov/publications/p334)
- Section 199A made permanent, 2026 thresholds, S-corp salary trade-off —
  tax-firm summaries of Public Law 119-21; confirm against the
  [2026 Form 8995 instructions](https://www.irs.gov/instructions/i1040sc)
- Home office rules — IRS Publication 587
- CVE-2025-48757 (Lovable row-level security) —
  [NVD](https://nvd.nist.gov/vuln/detail/CVE-2025-48757),
  [analysis](https://www.superblocks.com/blog/lovable-rls-breach)
- The $104,500 Netlify invoice —
  [Netlify's own forum thread](https://answers.netlify.com/t/i-am-the-op-of-that-104k-bill-post-and-i-have-some-follow-up-questions/113472)
- The $72,000 Google Cloud invoice (Milkie Way) —
  [The Register](https://www.theregister.com/2020/12/10/google_cloud_over_run/)
