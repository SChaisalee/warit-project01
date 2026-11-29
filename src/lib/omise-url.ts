// The Omise secret key may only ever be sent to Omise's own API host. Any URL
// read back from the database (e.g. orders.qr_image_url) must pass this check
// before we attach credentials to a request for it.
export function isOmiseApiUrl(value: unknown): value is string {
  if (typeof value !== "string") return false;
  try {
    const u = new URL(value);
    return (
      u.protocol === "https:" &&
      u.hostname === "api.omise.co" &&
      !u.username &&
      !u.password &&
      (u.port === "" || u.port === "443")
    );
  } catch {
    return false;
  }
}
