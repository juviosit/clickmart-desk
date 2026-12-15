# ClickMart Desk

Private finance desk for ClickMart: sales log, expenses, monthly payout PDF for the partner, cash-sale invoices.
Next.js (App Router) + Supabase + Vercel. Product search reads clickmart.lk (WooCommerce Store API).

## Deploy (GitHub -> Vercel)
1. Push this repo to GitHub.
2. In Vercel: **Add New > Project**, import the repo. Framework is detected as Next.js.
3. Vercel > **Integrations > Supabase**: connect the `clickmart-desk` project. This fills
   `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY`.
4. Optional, to create cash sales on the website: add `WC_URL`, `WC_KEY`, `WC_SECRET`
   (WooCommerce > Settings > Advanced > REST API, read/write).
5. Vercel > Domains: add `desk.clickmart.lk` and create the DNS record Vercel shows.
6. Supabase > Authentication: set Site URL to `https://desk.clickmart.lk`, turn off "Allow new users to sign up",
   and add `{{ .Token }}` to the Magic Link email template so the email contains the sign-in code.
7. Invite the owner first, then the partner (Authentication > Users > Invite). The first user becomes the owner.

## Database
`supabase/schema.sql` creates the tables; `supabase/seed.sql` imports the sheet data (already applied).
All data access goes through the server using the service-role key after the user's role is checked.

## Rules
Customer pays = price + gateway fee % + delivery. Revenue = price - cost (gateway fee and delivery are pass-through).
Net = revenue - all expenses. Partner total = partner share % of net + expenses the partner paid (reimbursed).
Live at desk.clickmart.lk (Vercel).
