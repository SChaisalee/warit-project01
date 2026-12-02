-- Stripe PromptPay alongside Omise. Each order records which provider made
-- its QR; the Stripe PaymentIntent id is the link used by the webhook and the
-- status sync to find (and verify) the order.

alter table public.orders
  add column if not exists payment_provider text not null default 'omise',
  add column if not exists stripe_payment_intent_id text;

alter table public.orders
  drop constraint if exists orders_payment_provider_check;
alter table public.orders
  add constraint orders_payment_provider_check check (payment_provider in ('omise', 'stripe'));

create unique index if not exists orders_stripe_payment_intent_id_key
  on public.orders (stripe_payment_intent_id)
  where stripe_payment_intent_id is not null;
