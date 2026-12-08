# H M Akshay — 3D portfolio

An interactive portfolio for H M Akshay, a software engineer (backend & full-stack) in Bengaluru. It has a 3D keyboard where every keycap is a skill, plus his experience, projects, résumé and a contact form.

**Live:** [akshay-portfolio-3d.vercel.app](https://akshay-portfolio-3d.vercel.app). This is Akshay's main portfolio.

The same work also exists as a scrolling page with an infinite-canvas desktop: [akshay-portfolio-steel-phi.vercel.app](https://akshay-portfolio-steel-phi.vercel.app) ([source](https://github.com/akshay-hudev/portfolio)). Each site links to the other.

## Credit

This site is built on **[3d-portfolio](https://github.com/Naresh-Khatri/3d-portfolio) by Naresh Khatri**, the code behind [nareshkhatri.dev](https://nareshkhatri.dev), used under the MIT licence. The design, the 3D keyboard, the animations, the menu, the easter eggs and almost all of the code are his work. His full commit history is kept in this repository. Thank you, Naresh.

The footer of every page and the site menu both credit him and link to his repository.

## What changed from the template

- All content is Akshay's: name, skills, internships, projects (PulseGrid, FraudGuard, CareerFlow, BlockSeat), résumé and links.
- The keyboard has 40 keys for Akshay's own stack, five rows of eight (`KEYBOARD_COLUMNS` in `src/data/constants.ts`). The keycap logos come from [Simple Icons](https://simpleicons.org) (CC0). Skills without a logo (concepts such as RAG, and a few tools) are listed under the keyboard.
- The blog was removed, because there are no posts yet.
- The contact form works without a paid service. If `RESEND_API_KEY` is not set, it opens the visitor's email app with the message filled in.
- Live cursors, chat, shared keyboard wear and the multiplayer Zombie Survival game run on a new realtime server in [`realtime/`](realtime/), written for this repository because Naresh's server isn't open source. It runs on Render's free tier with a free Neon Postgres database. Set `NEXT_PUBLIC_WS_URL` to its URL to turn these features on; without it they stay off.
- `/api/geo` passes the visitor's country (from Vercel's edge) to the realtime server for the flag beside their name.

## Running it

Node 20.9 or newer, and pnpm 11 (`corepack pnpm` works).

```bash
corepack pnpm install
corepack pnpm dev          # http://localhost:3000
corepack pnpm typecheck
corepack pnpm lint
corepack pnpm build
```

No environment variables are needed. See `.env.example` for the optional ones, and [realtime/README.md](realtime/README.md) to run the realtime server.

## Editing content

| What | Where |
| --- | --- |
| Name, tagline, email, links, site URL | `src/data/config.ts` |
| Keyboard skills and work experience | `src/data/constants.ts` |
| Projects, their write-ups and stacks | `src/data/projects.tsx` |
| Screenshots, résumé PDF, social preview image | `public/` |

## Licence

Code: MIT. See [LICENSE](LICENSE), which keeps Naresh Khatri's copyright notice. Content (Akshay's name, résumé, project write-ups and screenshots): all rights reserved. See [NOTICE](NOTICE).
