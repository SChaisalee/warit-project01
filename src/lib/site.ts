// Site-wide contact details and social links. Anything left empty is hidden
// in the UI (footer, instructor section, legal pages) instead of showing a
// placeholder — fill these in once the real channels exist.
export const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.waritbiology.com";

export const SITE_NAME = "Warit Biology";

// Link-preview image for LINE / Facebook / X (1200x630; made by scripts/share-image).
export const SHARE_IMAGE = {
  url: "/share-bio-atlas.jpg",
  width: 1200,
  height: 630,
  alt: "Warit Biology — BIO Atlas ติวชีววิทยา ม.4–6 ออนไลน์ พร้อมหนังสือ BIO Atlas 4 เล่ม",
};

// The person who sells on this site (must match the Stripe / bank account name).
export const SELLER_NAME = "วริศ ฤทธิ์มานะ";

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
