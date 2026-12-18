/**
 * Numbers for display through `Intl` in the browser's locale (D-068): "1.5" or "1,5", "88%" or "88 %".
 * Words around them stay English until the app is translated (Launch).
 */
const formatters = new Map<string, Intl.NumberFormat>()

function formatter(options: Intl.NumberFormatOptions): Intl.NumberFormat {
  const key = JSON.stringify(options)
  let cached = formatters.get(key)
  if (!cached) {
    cached = new Intl.NumberFormat(undefined, options)
    formatters.set(key, cached)
  }
  return cached
}

/** 4 → "4", 4.5 → "4.5", 1.25 → "1.3", 10000 → "10,000": at most `maxDecimals` decimals (default 1). */
export function formatNumber(value: number, maxDecimals = 1): string {
  return formatter({ maximumFractionDigits: maxDecimals }).format(value)
}

/** 3.076 → "3.1": always one decimal (file sizes). */
export function formatOneDecimal(value: number): string {
  return formatter({ minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(value)
}

/** 88 → "88%" (a whole percentage, given as 0–100). */
export function formatPercent(percent: number): string {
  return formatter({ style: 'percent', maximumFractionDigits: 0 }).format(percent / 100)
}
