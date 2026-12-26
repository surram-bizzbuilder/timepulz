# TimePulz

A website for maintaining timesheets, live at https://timepulz.netlify.app. Built with React, TypeScript and Vite, with Supabase for accounts and data.

```bash
npm install
npm run dev
```

## Connecting Supabase

1. Copy `.env.example` to `.env.local` and `supabase/.env.example` to `supabase/.env`, then fill them in.
2. Connect and apply the database and sign-in settings:

```bash
npx supabase login
npx supabase link --project-ref <project-ref>
npx supabase db push --remote
npx supabase config push
```

## Security notes

- Supabase Auth stores passwords as salted hashes. The website never stores them.
- `supabase/migrations` turns on row level security: people can read only their own profile and edit only their own name.
- Roles are enforced by the database on every request (`supabase/migrations/*_roles_and_approvals.sql`), not by the website. Hiding a tile is only a convenience.
- Changes to people, positions and approval settings are recorded in `audit_log`, which nobody can edit through the website. It notes that someone's phone or address changed, never the details themselves.
- Sign-in, registration and reset messages don't reveal whether an email has an account.
- Codes have 6 digits, work once, and expire after 10 minutes. Attempts are rate limited. A password reset signs out every device.
- Secrets live only in `supabase/.env`, which git ignores. Values starting with `VITE_` are visible to every visitor.

Before launch: move from Gmail to a business email sender, add a CAPTCHA, turn on leaked-password checks, publish the Google sign-in app, limit who can register, and remove the `localhost` address from `supabase/config.jsonc`.

## Hosting

Netlify rebuilds the live site on every push to `main`. Build steps and security headers are in `netlify.toml`.

## Pages

Sign-in, registration, password reset, and a home dashboard whose tiles depend on the person's access. A new company goes through a two-step setup first. HR (people, positions and business details) and Approvals (org chart, waiting requests, time off requests and their status) work; the other areas are placeholders. The TimePulz owner sees Companies instead.

## Design

Colours, fonts and shapes live in `src/styles/tokens.css`. See `PRODUCT.md` and `DESIGN.md` for the decisions behind them.
