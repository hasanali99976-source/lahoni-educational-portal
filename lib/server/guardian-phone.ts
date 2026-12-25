export function guardianPhoneOf(data: Record<string, unknown>) {
  // An explicitly cleared canonical value must not revive an outdated alias.
  const numbers = [data.guardianPhone ?? data.parentPhone, data.guardianPhone2 ?? data.parentPhone2];
  for (const value of numbers) {
    let raw = String(value ?? "").trim()
      .replace(/[٠-٩]/g, d => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
      .replace(/[۰-۹]/g, d => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d))).replace(/\D/g, "");
    if (raw.startsWith("00")) raw = raw.slice(2);
    if (/^05\d{8}$/.test(raw)) raw = "966" + raw.slice(1);
    else if (/^5\d{8}$/.test(raw)) raw = "966" + raw;
    if (/^9665\d{8}$/.test(raw) || (!raw.startsWith("966") && /^[1-9]\d{10,14}$/.test(raw))) return raw;
  }
  return "";
}
