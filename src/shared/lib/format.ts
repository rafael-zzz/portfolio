/** Two-digit counter used by the terminal-style labels: 3 -> "03". */
export function padCount(value: number): string {
  return String(value).padStart(2, "0");
}
