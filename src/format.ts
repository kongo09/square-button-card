/** A percentage in the user's language: "50%" in English, "50 %" in German. */
export function formatPercent(percent: number, language: string | undefined): string {
  try {
    return new Intl.NumberFormat(language, { style: "percent", maximumFractionDigits: 0 }).format(
      percent / 100,
    );
  } catch {
    return `${String(percent)} %`;
  }
}
