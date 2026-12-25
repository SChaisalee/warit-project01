// How an open QR page finds out it was paid. Stripe's webhook updates the order,
// so the page mostly just re-reads our own database. Asking Stripe directly is
// the safety net for a slow or missed webhook, and is kept rare: Stripe allows
// 25 reads a second for the whole site, and every open QR page shares that.

export const READ_ORDER_MS = 5_000;
export const ASK_STRIPE_MS = 30_000;
// Coming back to the tab (usually from the banking app) asks straight away,
// unless Stripe was asked this recently.
export const ASK_AGAIN_ON_RETURN_MS = 10_000;

/** First Stripe check: 15–45 s in, at random, so a rush of buyers spreads out. */
export function firstAskDelay(random = Math.random()): number {
  return ASK_STRIPE_MS / 2 + random * ASK_STRIPE_MS;
}

export type PaymentWatch = { stop: () => void; returned: () => void };

/**
 * Watch one unpaid order until stop(). `readOrder` re-reads our database;
 * `askStripe` has the server compare the order with Stripe (null = never ask).
 */
export function watchPayment(opts: {
  readOrder: () => Promise<void>;
  askStripe: (() => Promise<void>) | null;
  random?: () => number;
}): PaymentWatch {
  const { readOrder, askStripe, random = Math.random } = opts;
  let stopped = false;
  let lastAsked = -Infinity;
  let askTimer: ReturnType<typeof setTimeout> | undefined;

  const ask = async () => {
    if (!askStripe) return;
    lastAsked = Date.now();
    clearTimeout(askTimer);
    askTimer = setTimeout(ask, ASK_STRIPE_MS);
    try {
      await askStripe();
    } catch {
      // the read below still runs
    }
    if (!stopped) await readOrder();
  };

  const readTimer = setInterval(() => void readOrder(), READ_ORDER_MS);
  if (askStripe) askTimer = setTimeout(ask, firstAskDelay(random()));

  return {
    stop: () => {
      stopped = true;
      clearInterval(readTimer);
      clearTimeout(askTimer);
    },
    returned: () => {
      if (stopped) return;
      if (askStripe && Date.now() - lastAsked >= ASK_AGAIN_ON_RETURN_MS) void ask();
      else void readOrder();
    },
  };
}
