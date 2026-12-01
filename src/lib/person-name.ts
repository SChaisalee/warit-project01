// First / last name rules shared by sign-up, /complete-profile and the
// profile page. The database enforces the same limits (profiles_*_name_check).

export const NAME_MAX = 60;
export const PASSWORD_MIN = 8;

export type NameParts = { first_name: string; last_name: string };
export type NameErrors = Partial<Record<keyof NameParts, string>>;

const CONTROL = /[\u0000-\u001f\u007f]/g;

export function cleanNamePart(value: string): string {
  return value.replace(CONTROL, "").replace(/\s+/g, " ").trim();
}

export function validateNameParts(input: NameParts):
  | { ok: true; value: NameParts }
  | { ok: false; errors: NameErrors } {
  const value = {
    first_name: cleanNamePart(input.first_name),
    last_name: cleanNamePart(input.last_name),
  };
  const errors: NameErrors = {};
  if (!value.first_name) errors.first_name = "กรุณากรอกชื่อ";
  else if (value.first_name.length > NAME_MAX) errors.first_name = `ชื่อยาวได้ไม่เกิน ${NAME_MAX} ตัวอักษร`;
  if (!value.last_name) errors.last_name = "กรุณากรอกนามสกุล";
  else if (value.last_name.length > NAME_MAX) errors.last_name = `นามสกุลยาวได้ไม่เกิน ${NAME_MAX} ตัวอักษร`;
  return Object.keys(errors).length ? { ok: false, errors } : { ok: true, value };
}

export function hasNameParts(p: { first_name?: string | null; last_name?: string | null } | null | undefined): boolean {
  return Boolean(p?.first_name?.trim() && p?.last_name?.trim());
}

const THAI = /[฀-๿]/;

// Pre-fill for /complete-profile: only a Thai full name the student typed
// themselves is worth splitting. Google names are usually English or a
// nickname, so those start empty and the student types their real name.
export function splitThaiFullName(fullName: string | null | undefined): NameParts {
  const clean = cleanNamePart(fullName ?? "");
  if (!clean || !THAI.test(clean)) return { first_name: "", last_name: "" };
  const i = clean.indexOf(" ");
  if (i === -1) return { first_name: clean, last_name: "" };
  return { first_name: clean.slice(0, i), last_name: clean.slice(i + 1) };
}
