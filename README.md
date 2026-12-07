# H M Akshay — 3D portfolio

An interactive portfolio for H M Akshay, a software engineer (backend & full-stack) in Bengaluru. It has a 3D keyboard where every keycap is a skill, plus his experience, projects, résumé and a contact form.

**Live:** [akshay-portfolio-3d.vercel.app](https://akshay-portfolio-3d.vercel.app)

## Credit

This site is built on **[3d-portfolio](https://github.com/Naresh-Khatri/3d-portfolio) by Naresh Khatri**, the code behind [nareshkhatri.dev](https://nareshkhatri.dev), used under the MIT licence. The design, the 3D keyboard, the animations, the menu, the easter eggs and almost all of the code are his work. His full commit history is kept in this repository. Thank you, Naresh.

The footer of every page and the site menu both credit him and link to his repository.

## What changed from the template

- All content is Akshay's: name, skills, internships, projects (PulseGrid, FraudGuard, CareerFlow, BlockSeat), résumé and links.
- The keyboard has 24 keys for Akshay's own stack. The keycap logos come from [Simple Icons](https://simpleicons.org) (CC0).
- The blog was removed, because there are no posts yet.
- The contact form works without a paid service. If `RESEND_API_KEY` is not set, it opens the visitor's email app with the message filled in.
- Live cursors, chat and the multiplayer game need Naresh's private realtime server. They stay off because `NEXT_PUBLIC_WS_URL` is not set.

## Running it

Node 20.9 or newer, and pnpm 11 (`corepack pnpm` works).

```bash
corepack pnpm install
corepack pnpm dev          # http://localhost:3000
corepack pnpm typecheck
corepack pnpm lint
corepack pnpm build
```

No environment variables are needed. See `.env.example` for the optional ones.

## Editing content

| What | Where |
| --- | --- |
| Name, tagline, email, links, site URL | `src/data/config.ts` |
| Keyboard skills and work experience | `src/data/constants.ts` |
| Projects, their write-ups and stacks | `src/data/projects.tsx` |
| Screenshots, résumé PDF, social preview image | `public/` |

## Licence

Code: MIT. See [LICENSE](LICENSE), which keeps Naresh Khatri's copyright notice. Content (Akshay's name, résumé, project write-ups and screenshots): all rights reserved. See [NOTICE](NOTICE).
