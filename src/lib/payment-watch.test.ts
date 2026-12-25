import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { watchPayment } from "./payment-watch";

describe("watchPayment", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  const setup = (random = 0, withStripe = true) => {
    const readOrder = vi.fn(async () => {});
    const askStripe = vi.fn(async () => {});
    const watch = watchPayment({ readOrder, askStripe: withStripe ? askStripe : null, random: () => random });
    return { readOrder, askStripe, watch };
  };

  it("reads our database every 5 s but asks Stripe only every 30 s", async () => {
    const { readOrder, askStripe, watch } = setup();
    await vi.advanceTimersByTimeAsync(14_000);
    expect(readOrder).toHaveBeenCalledTimes(2);
    expect(askStripe).toHaveBeenCalledTimes(0);
    await vi.advanceTimersByTimeAsync(62_000); // 76 s: asked at 15, 45 and 75 s
    expect(askStripe).toHaveBeenCalledTimes(3);
    watch.stop();
  });

  it("spreads the first Stripe check between 15 and 45 s", async () => {
    const { askStripe, watch } = setup(0.999);
    await vi.advanceTimersByTimeAsync(44_000);
    expect(askStripe).toHaveBeenCalledTimes(0);
    await vi.advanceTimersByTimeAsync(1_000);
    expect(askStripe).toHaveBeenCalledTimes(1);
    watch.stop();
  });

  it("asks Stripe at once when the student comes back, but not twice in a row", async () => {
    const { readOrder, askStripe, watch } = setup();
    watch.returned();
    watch.returned(); // focus + visibilitychange fire together
    await vi.advanceTimersByTimeAsync(0);
    expect(askStripe).toHaveBeenCalledTimes(1);
    expect(readOrder).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(11_000);
    watch.returned();
    expect(askStripe).toHaveBeenCalledTimes(2);
    watch.stop();
  });

  it("still reads the order when the Stripe check fails", async () => {
    const readOrder = vi.fn(async () => {});
    const watch = watchPayment({ readOrder, askStripe: () => Promise.reject(new Error("offline")) });
    watch.returned();
    await vi.advanceTimersByTimeAsync(0);
    expect(readOrder).toHaveBeenCalledTimes(1);
    watch.stop();
  });

  it("does nothing after stop, and never asks Stripe for other orders", async () => {
    const a = setup();
    a.watch.stop();
    a.watch.returned();
    const b = setup(0, false);
    b.watch.returned();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(a.readOrder).toHaveBeenCalledTimes(0);
    expect(a.askStripe).toHaveBeenCalledTimes(0);
    expect(b.askStripe).toHaveBeenCalledTimes(0);
    expect(b.readOrder).toHaveBeenCalledTimes(13);
    b.watch.stop();
  });
});
