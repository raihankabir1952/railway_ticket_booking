import assert from "node:assert/strict";
import { test } from "node:test";
import {
    buildPaginationMeta,
    DEFAULT_PAGE_LIMIT,
    MAX_PAGE_LIMIT,
    parsePagination,
} from "./pagination.ts";

test("defaults to page 1 and the default limit when parameters are absent", () => {
    assert.deepEqual(parsePagination({}), {
        status: "ok",
        params: { page: 1, limit: DEFAULT_PAGE_LIMIT },
    });
    assert.deepEqual(parsePagination(undefined), {
        status: "ok",
        params: { page: 1, limit: DEFAULT_PAGE_LIMIT },
    });
});

test("accepts valid page and limit values", () => {
    assert.deepEqual(parsePagination({ page: "3", limit: "25" }), {
        status: "ok",
        params: { page: 3, limit: 25 },
    });
    assert.deepEqual(parsePagination({ limit: String(MAX_PAGE_LIMIT) }), {
        status: "ok",
        params: { page: 1, limit: MAX_PAGE_LIMIT },
    });
    assert.deepEqual(parsePagination({ page: "01" }), {
        status: "ok",
        params: { page: 1, limit: DEFAULT_PAGE_LIMIT },
    });
});

test("rejects malformed page values", () => {
    for (const page of ["abc", "1.5", "0", "-2", "", "1e2", ["2"], 3 as never]) {
        const result = parsePagination({ page });
        assert.equal(result.status, "invalid");
        if (result.status === "invalid") {
            assert.equal(result.message, "page must be a positive integer.");
        }
    }
});

test("rejects malformed or out-of-range limit values", () => {
    for (const limit of [
        "abc",
        "1.5",
        "0",
        "-1",
        "",
        String(MAX_PAGE_LIMIT + 1),
        ["10"],
        10 as never,
    ]) {
        const result = parsePagination({ limit });
        assert.equal(result.status, "invalid");
        if (result.status === "invalid") {
            assert.equal(
                result.message,
                `limit must be an integer between 1 and ${MAX_PAGE_LIMIT}.`,
            );
        }
    }
});

test("builds pagination metadata including the zero-total case", () => {
    assert.deepEqual(buildPaginationMeta(2, 10, 57), {
        total: 57,
        totalPages: 6,
        currentPage: 2,
        limit: 10,
    });
    assert.deepEqual(buildPaginationMeta(1, 10, 0), {
        total: 0,
        totalPages: 0,
        currentPage: 1,
        limit: 10,
    });
    assert.deepEqual(buildPaginationMeta(3, 10, 30), {
        total: 30,
        totalPages: 3,
        currentPage: 3,
        limit: 10,
    });
});
