const rupiah = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 });
export const formatRupiah = (value: number): string => `Rp ${rupiah.format(value)}`;
/** Rp 850 jt, Rp 1,2 M: the way prices are written in Indonesia when there is little room. */
export function shortRupiah(value: number): string {
  const [size, unit] = value >= 1e12 ? [1e12, "T"] : value >= 1e9 ? [1e9, "M"] : value >= 1e6 ? [1e6, "jt"] : [1, ""];
  return `Rp ${new Intl.NumberFormat("id-ID", { maximumFractionDigits: size >= 1e9 ? 2 : size === 1 ? 0 : 1 }).format(value / size)}${unit ? ` ${unit}` : ""}`;
}
export const parseRupiah = (text: string): number | null => {
  const digits = text.replace(/\D/g, "").slice(0, 15);
  return digits ? Number(digits) : null;
};
export const plural = (count: number, one: string, many = `${one}s`): string => `${count} ${count === 1 ? one : many}`;
const day = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric" });
const moment = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
export const formatDay = (value: string | number | Date): string => day.format(new Date(value));
export const formatMoment = (value: string | number | Date): string => moment.format(new Date(value));
export const formatPercent = (value: number): string => `${new Intl.NumberFormat("en-GB", { maximumFractionDigits: 2 }).format(value * 100)}%`;
/** 0812..., +62 812... and 62812... as WhatsApp wants them. Null when it can't be an Indonesian or international number. */
export function whatsappNumber(phone: string): string | null {
  const digits = phone.replace(/\D/g, "");
  const full = phone.trim().startsWith("+") ? digits : digits.startsWith("0") ? `62${digits.slice(1)}` : digits;
  return full.length >= 9 && full.length <= 15 ? full : null;
}
