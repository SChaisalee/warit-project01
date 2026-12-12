import Image from "next/image";

// The site logo: ครูวริศ's line drawing (cropped from /instructor.png) in a
// white circle. Size it with h-/w- classes.
export function BrandMark({ className = "h-9 w-9" }: { className?: string }) {
  return (
    <span
      className={`relative block shrink-0 overflow-hidden rounded-full bg-white ring-2 ring-white/80 shadow-md shadow-black/20 ${className}`}
    >
      <Image src="/logo-warit.webp" alt="" fill sizes="48px" className="object-cover" />
    </span>
  );
}
