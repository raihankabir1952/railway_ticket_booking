import assert from "node:assert/strict";
import { test } from "node:test";
import { ObjectId, type Filter, type FindCursor } from "mongodb";
import stationService from "./station.service.ts";
import {
    stationCollection,
    type Station,
} from "./station.model.ts";

function fakeCursor<T>(docs: T[]): FindCursor<T> {
    const cursor = {
        sort() {
            return cursor;
        },
        toArray: async () => docs,
    };

    return cursor as unknown as FindCursor<T>;
}

function makeStation(overrides: Partial<Station> = {}): Station {
    return {
        _id: new ObjectId("691f1c2a4f8e5b0012345601"),
        name: "Dhaka",
        code: "DAC",
        division: "Dhaka",
        isActive: true,
        createdAt: "2026-12-01T10:00:00.000Z",
        updatedAt: "2026-12-01T10:00:00.000Z",
        ...overrides,
    };
}

test("station status update changes only active state and updatedAt", async (t) => {
    const station = makeStation({ isActive: false });
    let capturedFilter: unknown;
    let capturedUpdate: unknown;
    let capturedOptions: unknown;

    t.mock.method(
        stationCollection,
        "findOneAndUpdate",
        async (
            filter: unknown,
            update: unknown,
            options: unknown,
        ) => {
            capturedFilter = filter;
            capturedUpdate = update;
            capturedOptions = options;
            return station;
        },
    );

    const result = await stationService.updateStationStatus(
        station._id.toHexString(),
        false,
    );

    assert.equal(result, station);
    assert.deepEqual(capturedFilter, { _id: station._id });
    assert.deepEqual(
        capturedUpdate,
        {
            $set: {
                isActive: false,
                updatedAt: (capturedUpdate as {
                    $set: { updatedAt: string };
                }).$set.updatedAt,
            },
        },
    );
    assert.equal(
        typeof (capturedUpdate as {
            $set: { updatedAt: string };
        }).$set.updatedAt,
        "string",
    );
    assert.deepEqual(capturedOptions, { returnDocument: "after" });
});

test("active station loading queries only active stations", async (t) => {
    let capturedFilter: unknown;
    const activeStation = makeStation();

    t.mock.method(
        stationCollection,
        "find",
        (filter: Filter<Station>) => {
            capturedFilter = filter;
            return fakeCursor([activeStation]);
        },
    );

    const result = await stationService.loadActiveStations();

    assert.deepEqual(capturedFilter, { isActive: true });
    assert.deepEqual(result, [activeStation]);
});
