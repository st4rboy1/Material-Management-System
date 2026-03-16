export type DateLike = string | number | Date | null | undefined;

function toValidDate(value: DateLike): Date | null {
    if (value == null || value === '') return null;
    const date = value instanceof Date ? value : new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
}

export function formatDate(
    value: DateLike,
    locale?: string | string[],
    options?: Intl.DateTimeFormatOptions,
    fallback = 'Not available'
): string {
    const date = toValidDate(value);
    if (!date) return fallback;
    return date.toLocaleDateString(locale, options);
}

export function formatDateTime(
    value: DateLike,
    locale?: string | string[],
    options?: Intl.DateTimeFormatOptions,
    fallback = 'Not available'
): string {
    const date = toValidDate(value);
    if (!date) return fallback;
    return date.toLocaleString(locale, options);
}
