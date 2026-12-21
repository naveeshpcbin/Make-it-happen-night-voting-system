/**
 * Strips PostgREST filter syntax characters (commas and parentheses)
 * before interpolating a search term into `.or(...)` filter expressions.
 */
export function sanitizePostgrestSearch(raw: string | null | undefined): string {
  return (raw ?? "").replace(/[,()]/g, "").trim();
}
