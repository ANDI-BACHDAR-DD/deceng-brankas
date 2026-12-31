# Deceng Brankas

[![CI](https://github.com/ANDI-BACHDAR-DD/deceng-brankas/actions/workflows/ci.yml/badge.svg)](https://github.com/ANDI-BACHDAR-DD/deceng-brankas/actions/workflows/ci.yml)

A family vault for bank accounts, policies, certificates, debts and letters. Everything is encrypted in the browser, and **any two of three key shares open it** when the owner can't. The server holds ciphertext and one locked share, which it releases only after a long silence.

**Open it: [deceng-brankas.vercel.app](https://deceng-brankas.vercel.app)**

| Room | What it does |
|---|---|
| [Vault](https://deceng-brankas.vercel.app/dashboard) | Four pillars, a readiness score from 0 to 100%, the stored ciphertext beside every entry, and a printable family binder (PDF, Indonesian or English) |
| [Handover](https://deceng-brankas.vercel.app/dashboard/handover) | Three shares, printable certificates, trusted people, and the dead-man's switch |
| [Letters](https://deceng-brankas.vercel.app/dashboard/capsules) | Encrypted letters that open with the vault, or on a date |
| [Medical card](https://deceng-brankas.vercel.app/dashboard/ice-card) | A lock screen (1170 × 2532) and a wallet card whose QR code works without internet |
| [Simulators](https://deceng-brankas.vercel.app/dashboard/simulator) | Inheritance under Islamic (faraid) and civil law (KUHPerdata) side by side, and an emergency fund |
| [For heirs](https://deceng-brankas.vercel.app/emergency-unlock) | Where two shares become the key again |

## Try the whole handover in two minutes

1. Open the [vault](https://deceng-brankas.vercel.app/dashboard) and press **Open the demo vault**. The passphrase `DecengAman2026!` is filled in. The family is invented, and your changes stay in your browser.
2. Turn on **Show what the server sees** to compare each entry with its stored ciphertext.
3. Go to **Handover**, press **Show code** at share 2, and copy the code.
4. Press **Fire the switch**.
5. Open **See what your heirs will see** and paste share 2. Share 3 comes by itself, and the vault opens. The letter for 2038 stays sealed.

## How it is locked

```mermaid
flowchart TB
  subgraph browser[Owner's browser]
    P[Master passphrase] -->|PBKDF2-SHA256<br/>600,000 rounds, 16-byte salt| W[Wrapping key]
    R[32 random bytes] --> K[Vault key]
    W -->|AES-256-GCM| WK[Wrapped vault key]
    K -->|AES-256-GCM<br/>new 12-byte nonce each time| C[Ciphertext of every entry]
    K -->|Shamir 2 of 3<br/>GF 256, 0x11B| S1[Share 1<br/>printed certificate]
    K --> S2[Share 2<br/>trusted heir]
    K --> S3[Share 3]
    K -->|HKDF, then SHA-256| V[Verifier and locator hashes]
  end
  subgraph db[Supabase PostgreSQL]
    T[(Vault tables<br/>row-level security)]
    E[(Escrow<br/>no role can read it)]
    H{{Heartbeat<br/>checked every hour}}
  end
  WK --> T
  C --> T
  V --> T
  S3 -->|encrypted again with a key<br/>from Supabase Vault| E
  H -->|missed check-in and<br/>three reminders| E
  subgraph heir[Heir's browser]
    J[Any two shares] -->|Lagrange at x = 0| K2[Vault key]
    K2 --> O[Open vault, binder PDF]
  end
  S1 -.-> J
  S2 -.-> J
  E -.->|released share| J
  T -->|ciphertext, after proof<br/>that the key was rebuilt| O
```

| Part | Choice |
|---|---|
| Passphrase to key | PBKDF2-HMAC-SHA256, 600,000 rounds, random 16-byte salt, NFKC-normalized. The app refuses a server that asks for fewer rounds |
| Vault key | 32 random bytes, wrapped with AES-256-GCM. The passphrase can change without touching entries or shares |
| Entries | AES-256-GCM with a random 12-byte nonce. Category and id are authenticated, so ciphertext can't be shown under another entry |
| Sharing | Shamir's Secret Sharing over GF(2^8), polynomial `0x11B`, no tables and no branches on secret values. [Under 70 lines](src/lib/crypto/shamir.ts) |
| Share code | 76 characters of Crockford Base32 with a CRC-32: number, locator, share. Every single wrong character is noticed |
| Proof for heirs | HKDF-SHA256 of the vault key. The server stores only its SHA-256, and hands out ciphertext to whoever sends the original |
| In memory | Keys live outside the store of the app, and are forgotten on lock, on reload and after 10 idle minutes |

The code uses Web Crypto for everything except the field arithmetic, which is tested against FIPS 197, and with every pair of shares.

### What the server knows

- **Readable:** email address, the name shown to heirs, times of check-ins and handover events, the category of each entry, and the date of letters that have one.
- **Not readable:** the entries, letters, medical data, and the names and phone numbers of heirs.
- **Never sent:** the passphrase and the vault key.

### What it can't protect against

- A changed app. Whoever controls the site could serve code that sends the passphrase away. The Content-Security-Policy limits where a page can connect, and the source is open, but a web app has to be trusted each time it loads.
- Somebody who reads the screen or the memory of an unlocked device.
- Two people with shares who agree to open the vault early. That is what "two of three" means.
- An heir who opens a released share and keeps it. **Replace all shares** therefore makes a new vault key and encrypts everything again.

## The dead-man's switch

An owner checks in every 15, 30, 60 or 90 days. Opening the vault counts. After a missed check-in, three reminders share a waiting time of 6, 15 or 30 days. Then share 3 becomes available to whoever holds share 1 or 2.

- The rule is a function of the clock inside the database ([`status_now`](supabase/migrations/0003_deceng_brankas_handover.sql)), so it holds even if no job runs. `pg_cron` writes the result down every hour, and Vercel Cron calls the same function once a day.
- The app sends no email. **Remind me** puts the dates into the owner's calendar.
- Letters with a date stay on the server until that date, also for heirs who have opened the vault.

## Inheritance rules

[`src/lib/estate/inheritance.ts`](src/lib/estate/inheritance.ts) calculates with exact fractions for spouse, children, parents and full siblings:

- **Faraid:** fixed shares, residue, *'aul*, *radd* and the two *gharrawain* cases, with a choice between the Kompilasi Hukum Islam and the majority of the schools where they differ.
- **KUHPerdata:** class I (Articles 852, 852a) and class II (854 to 856, 859).
- Half of the jointly earned property goes to the surviving spouse before anything is divided.

Tests check textbook cases, and that all 7,168 family constellations add up to exactly one estate under each system. It is a simulation, not legal advice.

## Run it yourself

Node 22 or newer.

```bash
npm install
npm run dev        # http://localhost:3000, with the demo vault
npm test           # 111 tests, including the migrations in an embedded PostgreSQL
npm run build && npm start
```

For personal vaults, create a Supabase project, run the files in [`supabase/migrations`](supabase/migrations) in order, and set:

| Variable | Needed for |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Accounts and personal vaults |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | The same. The anon or publishable key, which is public by design |

Add `https://your-domain/auth/callback` to the redirect URLs of Supabase Auth. There is no service-role key and no database password: every request runs with the rights of the person who makes it, and row-level security decides.

`npm run demo` encrypts the demo family again after a change to [`content.ts`](src/lib/demo/content.ts), and writes both the bundled copy and the migration.

## Built with

Next.js 15, React 19, TypeScript in strict mode, Tailwind CSS 4, Framer Motion, Radix UI, Recharts, Supabase, jsPDF, node-qrcode, jsQR, Vitest and PGlite. Typefaces: Plus Jakarta Sans, JetBrains Mono, Newsreader and Inter (SIL Open Font License).

Designed and built by [Andi Bachdar Dachlan Daimina](https://andi-bachdar-dd.vercel.app) ([LinkedIn](https://www.linkedin.com/in/andi-bachdar-dd-62084a380)). See also [Deceng PDF](https://deceng-pdf.vercel.app) and [Deceng Media](https://deceng-media.vercel.app).
