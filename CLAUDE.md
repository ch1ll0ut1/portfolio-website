# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Development Commands

### Core Commands
```bash
pnpm dev            # Start development server
pnpm build          # Build production (runs lint first)
pnpm start          # Start production server
pnpm lint           # Run ESLint
pnpm exec tsc --noEmit  # Type-check app and tests (one tsconfig covers both)
pnpm css-types      # Regenerate the *.module.css.d.ts class-name declarations
pnpm knip           # Report unused files, exports and dependencies
```

After adding, renaming or removing a class in a CSS Module, run `pnpm css-types`
and commit the regenerated `.d.ts`; CI fails on drift (`pnpm css-types --check`).
Under `noUncheckedIndexedAccess` these declarations are what make `styles.foo` a
plain `string` — and a misspelt class a type error.

### Testing
```bash
pnpm test           # Run all tests once
pnpm test:watch     # Run tests in watch mode
pnpm test:coverage  # Run tests with coverage report
```

### Visual Check
```bash
pnpm visual-check   # Sweep every route type in both themes, 1440px and 390px,
                    # and with reduced motion, against a running dev server
pnpm a11y-check     # axe-core scan (WCAG 2.2 AA) of every route type in both
                    # themes, against a running dev server
```

Both take `--base http://localhost:<port>` and sample articles from the running
server's `/sitemap.xml`, which lists only published posts. The visual check's
modules live in `scripts/visual-check/`.
Both launch Playwright's own Chromium: run `pnpm exec playwright install chromium` once per machine.

## Architecture Overview

This is a Next.js 16 portfolio website built with TypeScript, React 19.3 and CSS Modules. The architecture follows modular design principles with clear separation of concerns.

### Key Technical Stack
- **Framework**: Next.js 16 with App Router, built with Turbopack (the default for `next dev` and `next build`)
- **Language**: TypeScript with strict configuration
- **Styling**: CSS Modules driven by the design tokens in `app/globals.css`, which also holds the reset and the few global primitives. No CSS framework or PostCSS config
- **UI Components**: No component library. Global primitive classes (`.wrap`, `.btn`, `.tags`, `.sec-head`) in `app/globals.css`, composed per component in a co-located `.module.css`
- **Motion**: `lib/motion` — one shared ticker and scroll store behind hooks (`useReveal`, `useScrub`, `useIntro`), all of it inert under reduced motion. Subscription callbacks go through React's `useEffectEvent`
- **Testing**: Vitest — Node environment by default, jsdom for `.tsx` tests and the DOM-touching `.ts` tests listed in `vitest.config.ts`
- **Code Quality**: ESLint with TypeScript, stylistic, and import rules
- **Fonts**: Bricolage Grotesque, Schibsted Grotesk and Martian Mono via `next/font/google`, loaded in `lib/fonts.ts`
- **Deployment**: Vercel with automatic optimization

### Project Structure

```
app/                    # Next.js app router pages
├── (en)/              # Every English page, under its root layout (<html lang="en">)
│   ├── blog/          # Blog functionality
│   ├── layout.tsx     # English root layout: SiteDocument with 'en'
│   └── page.tsx       # Homepage
├── de/                # German twins under their root layout (<html lang="de">):
│                      #   thin routes over the shared page bodies with 'de',
│                      #   one static German 404 that unknown /de paths are rewritten to
│                      #   (fallback rewrite in next.config.ts, while `german` is on), and the German error page
├── global-not-found.tsx # 404 for unmatched URLs: a whole document, imports only globals.css
├── globals.css        # Global styles
└── ...                # Metadata routes (sitemap, robots, manifest, icons, feed.xml), global-error

assets/fonts/          # Static font cuts (with their OFL licences) for share cards and icons

components/            # React components organized by domain
├── analytics/        # Page view, scroll and time tracking wrappers
├── blog/             # Reading routes: index, article, 404 panel
├── chrome/           # Site-wide overlay: command palette, theme, cursor, progress
├── consent/          # Cookie banner and preferences dialog
├── document/         # SiteDocument: the html/head/body shell both root layouts render
├── contact/          # Contact page body, route and metadata, and the form (client)
├── errors/           # Not-found page and metadata, per language and kind
├── home/             # One directory per homepage section
│   ├── hero/         # ... contact, experience, process, proof,
│   └── ...           #     services, work, writing
├── markdown/         # Markdown renderer, parser and element components
├── nav/              # Site nav, brand mark, nav tools
└── privacy/          # Privacy page body and metadata, per language

config/               # Section data and types, one file per section
├── blog/             # Blog posts (`posts.ts`: `published`, `featured`) and their words per language
├── contact/          # Contact form fields, topics, limits, action codes; page and form copy
├── launch.json       # Launch switches: which parts of the site are live (see Launch switches)
├── launch.ts         # Its TypeScript reader: GERMAN_LIVE, LEGAL_NOTICE_LIVE
├── sections.ts       # Section ids and nav order
└── ...               # career, caseStudies, engagements, proof, processSteps, ...

content/              # Markdown content
└── blog/             # Blog posts in markdown format (German in `blog/de/`)

lib/                  # Utilities and shared logic
├── analytics.ts      # GA4 event helpers
├── contact/          # Server-only contact form: validation, spam checks, Resend call
├── content/          # Server-only file reads: post markdown, image sizes
├── i18n/             # Locales, the EN/DE URL map, LocaleProvider, useCopy, page and layout metadata,
│                     #   and the /de → English redirects while German is off (languageRoutes.ts)
├── motion/           # Ticker, scroll store and the motion hooks
└── og/               # Share cards and icons: layout, fonts, `ogPalette` literals

scripts/              # Tooling
├── a11y-check.mjs    # axe-core accessibility scan
├── launch.mjs        # Reads config/launch.json for the check scripts; stops on a broken file
├── visual-check.mjs  # Playwright visual sweep (entry)
└── visual-check/     # Its modules: options, routes, sitemap sample, page probes
```

### Component Architecture

Components follow a consistent pattern:
- **Domain-organized**: Components grouped by feature/domain (blog, chrome, consent, home, nav)
- **Co-located tests**: Each component has a `.test.tsx` file alongside it
- **TypeScript interfaces**: Props interfaces named simply as `Props`
- **Arrow function components**: Using `FC<Props>` pattern

### Content Management

Blog content is managed through:
- **Markdown files** in `content/blog/` directory
- **Custom parser** in `components/markdown/parser/` — pure: block, inline, list and table parsers over the types in `types.ts`, with `parseMarkdown` in `blockParser.ts` as the entry
- **File reads** in `lib/content/` (server-only): the post markdown and its `cache()`-wrapped lookup, and the image measuring the parser is handed
- **Syntax highlighting** via react-syntax-highlighter
- **Type-safe configuration** in `config/blog/` (facts in `posts.ts`, words in `en.ts` / `de.ts`)

### Language Preference

- **Default** is the browser's language; a language picked on the site (nav
  switch, palette, `L`) is stored as `sk-lang` (`components/chrome/languageStore.ts`)
  and wins in both directions on every load.
- **The boot script** (`lib/bootScript.ts`, first block) forwards to the twin
  page (while `german` is on; see Launch switches): always for a stored
  choice; with none, only EN→DE, only on arrival
  from another site, and only when the first `en`/`de` entry in
  `navigator.languages` is `de`. It embeds `DE_SEGMENTS`, so its mapping is
  `twinPath`'s. A crawler (en-US, nothing stored) is never moved.
- **Other open tabs** do not follow a switch; they pick it up on their next load.
  A page restored from the back/forward cache re-applies a stored choice
  (`pageshow`, in the boot script).

### Languages

- **Dictionaries** are `Record<Locale, X>` in `config/<domain>/index.ts`, over
  `en.ts` / `de.ts`, so a missing German key is a type error.
  `config/i18n.test.ts` checks every pair (keys, empty strings, informal
  „du“, `$`); a new pair goes into its table.
- **Client components never import a dictionary index**: they read
  `useCopy('<name>')` (`lib/i18n/CopyContext.tsx`), filled per language by
  `EnglishSiteCopy` / `GermanSiteCopy` (root layouts), `…HomeCopy` and
  `…ContactCopy` (routes), or take server-built data as props.
  `lib/i18n/clientCopy.test.ts` fails if a client module can reach both
  languages' files.
- **A new page pair** touches: `app/(en)/x/page.tsx`; `app/de/<segment>/page.tsx`;
  `DE_SEGMENTS` (`lib/i18n/paths.ts`); the `pages()` table in `app/sitemap.ts`
  (`pnpm i18n-check` only sees sitemap pages); the share images in both trees
  and `ENGLISH_IMAGE_DIRS` (`lib/og/groupedImageRewrites.ts`); BotID in
  `instrumentation-client.ts` if it has a form; its dictionary pair in
  `config/i18n.test.ts`. Unknown `/de` paths need nothing: a fallback rewrite
  (while `german` is on; see Launch switches) sends them to the German 404
  (`app/de/nicht-gefunden`).

### Launch switches

- **`config/launch.json`** decides which parts of the site are live; TypeScript
  reads it through `config/launch.ts`, and `i18n-check`, `visual-check` and
  `a11y-check` import the same file, so the checks follow without an edit.
- **`german: false`**: every `/de` URL redirects (307) to its English twin; no
  language switch, `L` shortcut, palette command, hreflang, German sitemap
  entries or `workTranslation`. The German pages are still built.
- **`legalNotice: false`**: `/imprint` and `/de/impressum` answer 404; no footer
  link, no sitemap row, and the privacy policy points to the contact form
  instead of the legal notice. Words, facts and share images stay.
- **Turning German on** brings back the boot script's language detection and
  forwarding (and so a new CSP hash, which follows on its own).
- **Turning the legal notice on** re-arms the production guard in
  `next.config.ts`: fill `config/legalNotice/provider.ts` first, or a
  `VERCEL_ENV=production` build stops.

### Contact Form

- **`/contact`** is prerendered like every other page. The form fetches its
  signed token from the `issueContactToken` Server Action on mount and reads
  `?topic=` in the browser; it stays a disabled fieldset with a `<noscript>`
  LinkedIn note until then. The CSP stays one static header.
- **Server Action** in `app/contact/actions.ts`, used through `useActionState`
  in `components/contact/ContactForm.tsx`; JavaScript only. The logic is
  `lib/contact/handleContactSubmission.ts`: honeypot, field validation,
  config, signed minimum fill time, then on Vercel only: no `Next-Action`
  header (a native post) dropped, Firewall rate limit, BotID; then the email.
- **Resend** through a plain `fetch` (`lib/contact/sendWithResend.ts`), not the
  SDK, from Resend's Tokyo region. Sender in `config/site/identity.ts`; the recipient
  only ever from the env.
- **Vercel BotID**: `withBotId` in `next.config.ts` (same-origin proxy, so the
  CSP needs nothing new), `initBotId` in `instrumentation-client.ts` protecting
  `POST /contact` and `POST /de/kontakt`, `checkBotId()` in `lib/contact/botCheck.ts`. Required for
  every submission on Vercel; if BotID throws, the visitor gets an error
  pointing to LinkedIn (fail closed, not silent).
- **Rate limit**: `checkRateLimit('contact-form')` from `@vercel/firewall` in
  `lib/contact/rateLimit.ts`, against a dashboard rule (README has the steps).
  `npx vercel firewall rules list` shows whether it is live.
  A missing rule or a failed check lets the submission on to BotID.
- **On Vercel or not** is `runsOnVercel()` in `lib/contact/contactConfig.ts`:
  `VERCEL=1` from the process env, never from the request.
- **Spam is dropped silently**: the visitor sees "sent", nothing is sent. A
  rate limit or a BotID failure is shown, since a real person can hit them.
- **Env vars** (Vercel only): `RESEND_API_KEY`, `CONTACT_TO_EMAIL`,
  `CONTACT_FORM_SECRET`. Missing any, the build still passes and the form
  answers "not set up" with a server warning.

### Code Style Standards

The project enforces strict coding standards:
- **Single quotes** for strings
- **4-space indentation**
- **Semicolons required**
- **No default exports** (except Next.js pages which require them)
- **One React component per file** with matching filename
- **Strict TypeScript** with type checking
- **Import organization** with typescript resolver

### Testing Strategy

- **Vitest** as test runner: `.ts` tests run in Node, `.tsx` tests (and the `.ts` tests listed in `DOM_TS_TESTS` in `vitest.config.ts`) in jsdom. A new `.ts` test that touches `document`/`window` goes on that list
- **No test globals**: tests import `describe`/`it`/`expect`/`vi` from `vitest`; jest-dom matchers come from `test/setup.ts`. `test/itemAt.ts` indexes into a list in a test without a `!`
- **Launch switches in tests**: a component that reads `@/config/launch` is tested in both states through `test/launchSwitches.ts` (one `vi.hoisted` call, `vi.mock('@/config/launch', () => launch.module)`, `launch.reset()` in `afterEach`)
- **Testing Library** for React component testing  
- **Co-located tests** alongside source files
- **Behavior-focused testing**: Tests focus on component behavior vs implementation details
- **Coverage reporting** with v8 provider
- **Test-specific ESLint rules** that relax strict typing for testing
- **Visual checking** via `pnpm visual-check` (`scripts/visual-check.mjs`), the only visual-regression axis the project has — there is no Storybook and no Chromatic

### Build Configuration

- **Strict ESLint** runs before build
- **TypeScript checking** enforced during build
- **Next.js optimizations**: Compression, React strict mode, no powered-by header
- **Vercel deployment** with automatic image optimization and static generation

### Development Philosophy

Based on the comprehensive DEVELOPMENT_GUIDE.md, this project follows:
- **YAGNI principle**: Only implement what's needed
- **Component-based architecture**: Clear separation of concerns
- **Test-driven development**: Tests co-located with components
- **Modular design**: Self-contained, focused modules
- **Performance-conscious**: Optimized builds and careful dependency management

## Development Guidelines

This project follows the comprehensive development standards outlined in DEVELOPMENT_GUIDE.md. Key guidelines include:

### Component Standards
- **One React component per file** with matching filename (e.g., `UserCard.tsx` contains `UserCard` component)
- **Arrow function components**: Use `FC<Props>` pattern with arrow functions
- **Simple Props interface**: Name component props interface as `Props`
- **Co-located tests**: Each component should have a `.test.tsx` file alongside it
- **Domain organization**: Group components by feature/domain rather than by technical type

### File Organization
- **Keep files under 300 lines** for maintainability
- **Tests co-located** with source code using `.test.tsx` extension
- **Private methods at the end** of each file
- **Export at definition**: Use `export const ComponentName` instead of separate export statements

### TypeScript Standards
- **Let TypeScript infer types** when obvious (e.g., return types)
- **Explicitly type** complex objects and function parameters
- **No default exports** except for Next.js pages that require them
- **Avoid `any`, `as`, `!`** assertions in production code
- **Use interfaces for data models**, classes for behavior

For complete development standards, testing strategies, and architectural patterns, refer to DEVELOPMENT_GUIDE.md.

## Important Notes

- Build process includes linting, so code must pass ESLint to build successfully
- All components should have accompanying tests focused on behavior
- Navigation lives in `components/nav/SiteNav.tsx`, with the global tools it hosts in `components/chrome`
- Markdown content processing uses custom implementation, not external libraries. The parser stays pure; anything that reads a file goes in `lib/content/`, which is marked server-only
- Font loading is handled through `next/font/google` (Bricolage Grotesque, Schibsted Grotesk, Martian Mono)
- The project uses pnpm as package manager, not npm or yarn
- Components use consolidated structure to reduce over-decomposition