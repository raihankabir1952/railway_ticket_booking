export const DEFAULT_PAGE_LIMIT = 10;
export const MAX_PAGE_LIMIT = 100;

export interface PaginationParams {
    page: number;
    limit: number;
}

export interface PaginationMeta {
    total: number;
    totalPages: number;
    currentPage: number;
    limit: number;
}

export type ParsePaginationResult =
    | { status: "ok"; params: PaginationParams }
    | { status: "invalid"; message: string };

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseIntegerParam(value: unknown): number | null {
    if (typeof value !== "string" || !/^\d+$/.test(value)) {
        return null;
    }

    const parsed = Number(value);
    return Number.isSafeInteger(parsed) ? parsed : null;
}

// Parses and validates `page` and `limit` query parameters.
// Absent parameters fall back to the defaults; malformed values are rejected.
export function parsePagination(query: unknown): ParsePaginationResult {
    const params: Record<string, unknown> = isRecord(query) ? query : {};

    const rawPage = params.page;
    let page = 1;

    if (rawPage !== undefined) {
        const parsedPage = parseIntegerParam(rawPage);

        if (parsedPage === null || parsedPage < 1) {
            return {
                status: "invalid",
                message: "page must be a positive integer.",
            };
        }

        page = parsedPage;
    }

    const rawLimit = params.limit;
    let limit = DEFAULT_PAGE_LIMIT;

    if (rawLimit !== undefined) {
        const parsedLimit = parseIntegerParam(rawLimit);

        if (
            parsedLimit === null ||
            parsedLimit < 1 ||
            parsedLimit > MAX_PAGE_LIMIT
        ) {
            return {
                status: "invalid",
                message: `limit must be an integer between 1 and ${MAX_PAGE_LIMIT}.`,
            };
        }

        limit = parsedLimit;
    }

    return { status: "ok", params: { page, limit } };
}

export function buildPaginationMeta(
    page: number,
    limit: number,
    total: number,
): PaginationMeta {
    return {
        total,
        totalPages: Math.ceil(total / limit),
        currentPage: page,
        limit,
    };
}
