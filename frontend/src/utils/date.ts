const longDate = new Intl.DateTimeFormat('en-IE', { dateStyle: 'long', timeZone: 'UTC' })

// Formats a YYYY-MM-DD date from the API. Both parsing and formatting are in
// UTC, so the day never shifts with the visitor's time zone.
export function formatDate(isoDate: string): string {
  return longDate.format(new Date(isoDate))
}
