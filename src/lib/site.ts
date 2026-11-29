// Site-wide contact details and social links. Anything left empty is hidden
// in the UI (footer, instructor section, legal pages) instead of showing a
// placeholder — fill these in once the real channels exist.
export const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://warit-project01.vercel.app";

export const SITE_NAME = "Warit Biology";

export const CONTACT = {
  email: "forwaritweb@gmail.com",
  phone: "",
  location: "เชียงใหม่, ประเทศไทย",
  lineId: "waritbiology",
};

export const SOCIAL = {
  facebook: "https://www.facebook.com/p/WaritBiology-61591283116175/",
  instagram: "https://www.instagram.com/waritbiology/",
  youtube: "",
  // LINE add-friend link for the LINE ID above.
  line: "https://line.me/ti/p/~waritbiology",
};
