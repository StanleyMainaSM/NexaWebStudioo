alter table public.quotes
  add column if not exists client_name text,
  add column if not exists client_contact_name text,
  add column if not exists client_email text,
  add column if not exists client_phone text,
  add column if not exists project_timeline text,
  add column if not exists payment_terms text,
  add column if not exists terms_and_conditions text,
  add column if not exists issuer_snapshot jsonb not null default '{}'::jsonb;

comment on column public.quotes.issuer_snapshot is 'Immutable snapshot of Avelixa issuer details and signatory information used on this quotation.';
comment on column public.quotes.client_name is 'Client business or individual name for quotations, including prospective clients without portal accounts.';
