/** Keep only digits: "1.500.000" or "1,500,000" -> "1500000". Rupiah has no decimals. */
export function digitsOnly(value: string): string {
  return value.replace(/\D/g, "");
}

/** Group digits with dots as people write Rupiah: "1500000" -> "1.500.000". */
export function groupDigits(digits: string): string {
  const clean = digitsOnly(digits).replace(/^0+(?=\d)/, "");
  return clean.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}
