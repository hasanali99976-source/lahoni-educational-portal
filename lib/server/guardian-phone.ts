export function guardianPhoneOf(data: Record<string, unknown>) {
  const raw = String(data.guardianPhone || data.parentPhone || data.guardianPhone2 || data.parentPhone2 || data.emergencyPhone || "").trim()
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d))).replace(/\D/g, "");
  return raw.startsWith("966") ? raw : raw.startsWith("0") ? "966" + raw.slice(1) : raw.length === 9 ? "966" + raw : raw;
}
