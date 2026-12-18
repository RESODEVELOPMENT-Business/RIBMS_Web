export const WIDE_REPORT_ROUTE_PREFIXES = [
  '/sales-dashboard',
  '/orders',
  '/feedback-reports',
  '/customers',
  '/store/sales-dashboard',
  '/store/orders',
  '/store/shift-sales',
] as const;

/**
 * Matches scoped Brand & Store report/order routes using segment boundaries so
 * non-report pages (e.g. /products, /vouchers, /pos) keep their standard width.
 */
export function isWideReportRoute(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  const normalized =
    pathname.length > 1 && pathname.endsWith('/') ? pathname.slice(0, -1) : pathname;

  return WIDE_REPORT_ROUTE_PREFIXES.some(
    (prefix) => normalized === prefix || normalized.startsWith(`${prefix}/`),
  );
}
