import assert from "node:assert/strict";
import { test } from "node:test";
import { Long, ObjectId, type Filter } from "mongodb";
import type { FindCursor } from "mongodb";
import { paymentsCollection, type Payment } from "../payment/payment.model.ts";
import { trainCollection, type Train } from "../train/train.model.ts";
import { userCollection, type User } from "../users/user.model.ts";
import bookingService from "./booking.service.ts";
import { bookingCollection, type Booking } from "./booking.model.ts";

const passengerId = "691f1c2a4f8e5b00123456c0";
const operatorId = "operator-user-id";

// Records the cursor chaining performed by the service so tests can assert
// the exact sort/skip/limit applied to the MongoDB query.
interface CursorRecord {
    sort?: unknown;
    skip?: number;
    limit?: number;
}

interface FakeCursor<T> {
    sort(value: unknown): FakeCursor<T>;
    skip(value: number): FakeCursor<T>;
    limit(value: number): FakeCursor<T>;
    toArray(): Promise<T[]>;
}

function fakeCursor<T>(record: CursorRecord, docs: T[]): FindCursor<T> {
    const cursor: FakeCursor<T> = {
        sort(value) {
            record.sort = value;
            return cursor;
        },
        skip(value) {
            record.skip = value;
            return cursor;
        },
        limit(value) {
            record.limit = value;
            return cursor;
        },
        toArray: async () => docs,
    };

    return cursor as unknown as FindCursor<T>;
}

function makeBooking(overrides: Partial<Booking> = {}): Booking {
    return {
        _id: new ObjectId("691f1c2a4f8e5b00123456aa"),
        passengerId,
        trainId: "691f1c2a4f8e5b0012345678",
        fromStationId: new ObjectId("691f1c2a4f8e5b0012345601"),
        fromStationName: "Dhaka",
        fromStopIndex: 0,
        toStationId: new ObjectId("691f1c2a4f8e5b0012345602"),
        toStationName: "Dinajpur",
        toStopIndex: 2,
        journeyDate: "2026-12-15",
        quantity: 2,
        farePerTicketMinor: 12500,
        totalFareMinor: 25000,
        status: "CONFIRMED",
        expiresAt: new Date("2026-12-10T10:30:00.000Z"),
        createdAt: new Date("2026-12-01T10:00:00.000Z"),
        updatedAt: new Date("2026-12-01T10:00:00.000Z"),
        ...overrides,
    };
}

function makeTrain(overrides: Partial<Train> = {}): Train {
    return {
        _id: "691f1c2a4f8e5b0012345678",
        name: "Subarna Express",
        number: "701",
        origin: "Dhaka",
        destination: "Dinajpur",
        departureTime: "07:00",
        arrivalTime: "13:00",
        timezone: "Asia/Dhaka",
        fare: { amountMinor: 50000, currency: "BDT" },
        status: "ACTIVE",
        operatorId,
        capacity: 100,
        confirmedCount: 4,
        createdAt: "2026-12-01T10:00:00.000Z",
        updatedAt: "2026-12-01T10:00:00.000Z",
        ...overrides,
    };
}

function makePayment(overrides: Partial<Payment> = {}): Payment {
    return {
        _id: new ObjectId("691f1c2a4f8e5b00123456b1"),
        bookingId: new ObjectId("691f1c2a4f8e5b00123456aa"),
        provider: "SSLCOMMERZ",
        providerTransactionId: "TXN-1",
        status: "SUCCEEDED",
        amount: { amountMinor: Long.fromNumber(25000), currency: "BDT" },
        createdAt: new Date("2026-12-01T10:05:00.000Z"),
        updatedAt: new Date("2026-12-01T10:05:00.000Z"),
        ...overrides,
    };
}

test("pages a passenger's bookings with a status filter and a matching total", async (t) => {
    const pageBookings = [
        makeBooking(),
        makeBooking({
            _id: new ObjectId("691f1c2a4f8e5b00123456ab"),
            journeyDate: "2026-12-16",
        }),
    ];

    const countFilters: unknown[] = [];
    const bookingFindCalls: Array<{ filter: unknown; record: CursorRecord }> = [];

    t.mock.method(
        bookingCollection,
        "countDocuments",
        async (filter: Filter<Booking>) => {
            countFilters.push(filter);
            return 42;
        },
    );
    t.mock.method(bookingCollection, "find", (filter: Filter<Booking>) => {
        const record: CursorRecord = {};
        bookingFindCalls.push({ filter, record });
        return fakeCursor(record, pageBookings);
    });
    t.mock.method(trainCollection, "find", () =>
        fakeCursor({}, [makeTrain()]),
    );
    t.mock.method(paymentsCollection, "find", () =>
        fakeCursor({}, [makePayment()]),
    );

    const result = await bookingService.getMyBookingsPage(passengerId, {
        page: 2,
        limit: 10,
        status: "CONFIRMED",
    });

    assert.deepEqual(countFilters, [{ passengerId, status: "CONFIRMED" }]);
    assert.deepEqual(bookingFindCalls[0]?.filter, {
        passengerId,
        status: "CONFIRMED",
    });
    assert.deepEqual(bookingFindCalls[0]?.record.sort, {
        createdAt: -1,
        _id: -1,
    });
    assert.equal(bookingFindCalls[0]?.record.skip, 10);
    assert.equal(bookingFindCalls[0]?.record.limit, 10);

    assert.equal(result.total, 42);
    assert.equal(result.items.length, 2);
    assert.deepEqual(result.items[0], {
        id: "691f1c2a4f8e5b00123456aa",
        trainName: "Subarna Express",
        trainNumber: "701",
        fromStation: "Dhaka",
        toStation: "Dinajpur",
        journeyDate: "2026-12-15",
        quantity: 2,
        totalFareMinor: 25000,
        bookingStatus: "CONFIRMED",
        paymentStatus: "SUCCEEDED",
        createdAt: new Date("2026-12-01T10:00:00.000Z"),
    });
});

test("narrows my bookings to paid or unpaid by each booking's latest payment", async (t) => {
    const paidBooking = makeBooking({
        _id: new ObjectId("691f1c2a4f8e5b00123456ac"),
    });
    const bookingIds = [
        makeBooking()._id,
        paidBooking._id,
    ];

    const countFilters: unknown[] = [];
    const bookingFindCalls: Array<{
        filter: unknown;
        options?: { projection?: unknown };
        record: CursorRecord;
    }> = [];

    t.mock.method(
        bookingCollection,
        "countDocuments",
        async (filter: Filter<Booking>) => {
            countFilters.push(filter);
            return 1;
        },
    );
    t.mock.method(
        bookingCollection,
        "find",
        (filter: Filter<Booking>, options?: { projection?: unknown }) => {
            const record: CursorRecord = {};
            bookingFindCalls.push({ filter, options, record });

            // Booking-id lookup used to decide which bookings are paid.
            if (options?.projection) {
                return fakeCursor(
                    {},
                    bookingIds.map((_id) => ({ _id })),
                );
            }

            return fakeCursor(record, [makeBooking(), paidBooking]);
        },
    );
    t.mock.method(trainCollection, "find", () =>
        fakeCursor({}, [makeTrain()]),
    );

    // Newest first: the failed attempt supersedes the older success for the
    // first booking, so only the second booking counts as paid.
    t.mock.method(paymentsCollection, "find", () =>
        fakeCursor({}, [
            makePayment({
                _id: new ObjectId("691f1c2a4f8e5b00123456b2"),
                bookingId: paidBooking._id,
                status: "SUCCEEDED",
                createdAt: new Date("2026-12-01T12:00:00.000Z"),
            }),
            makePayment({
                _id: new ObjectId("691f1c2a4f8e5b00123456b3"),
                status: "FAILED",
                createdAt: new Date("2026-12-01T11:00:00.000Z"),
            }),
            makePayment({
                _id: new ObjectId("691f1c2a4f8e5b00123456b4"),
                status: "SUCCEEDED",
                createdAt: new Date("2026-12-01T10:00:00.000Z"),
            }),
        ]),
    );

    await bookingService.getMyBookingsPage(passengerId, {
        page: 1,
        limit: 10,
        paymentStatus: "PAID",
    });
    await bookingService.getMyBookingsPage(passengerId, {
        paymentStatus: "UNPAID",
    });

    assert.deepEqual(countFilters[0], {
        passengerId,
        _id: { $in: [paidBooking._id] },
    });
    assert.deepEqual(countFilters[1], {
        passengerId,
        _id: { $nin: [paidBooking._id] },
    });

    // [0] = PAID id lookup, [1] = PAID page query, [2] = UNPAID id lookup,
    // [3] = UNPAID query: no page/limit, so the cursor stays unpaged.
    assert.deepEqual(bookingFindCalls[1]?.filter, countFilters[0]);
    assert.deepEqual(bookingFindCalls[3]?.filter, countFilters[1]);
    assert.equal(bookingFindCalls[1]?.record.skip, 0);
    assert.equal(bookingFindCalls[1]?.record.limit, 10);
    assert.equal(bookingFindCalls[3]?.options, undefined);
});

test("filters an operator's bookings by search and status while paginating", async (t) => {
    const matchingTrainId = "691f1c2a4f8e5b00123456a1";
    const trains = [
        makeTrain({ _id: matchingTrainId, name: "Subarna Express" }),
        makeTrain({
            _id: "691f1c2a4f8e5b00123456a2",
            name: "Padma Express",
            number: "702",
        }),
    ];
    const passengerObjectId = new ObjectId("691f1c2a4f8e5b00123456c1");

    let trainFilter: unknown;
    const userCalls: Array<{ filter: unknown; options?: unknown }> = [];
    const bookingFindCalls: Array<{ filter: unknown; record: CursorRecord }> = [];

    t.mock.method(trainCollection, "find", (filter: Filter<Train>) => {
        trainFilter = filter;
        return fakeCursor({}, trains);
    });
    t.mock.method(
        userCollection,
        "find",
        (filter: Filter<User>, options?: { projection?: unknown }) => {
            userCalls.push({ filter, options });

            return fakeCursor(
                {},
                options?.projection
                    ? [{ _id: passengerObjectId }]
                    : [{ _id: passengerObjectId, name: "Rahim Hossain" }],
            );
        },
    );
    t.mock.method(bookingCollection, "countDocuments", async () => 7);
    t.mock.method(bookingCollection, "find", (filter: Filter<Booking>) => {
        const record: CursorRecord = {};
        bookingFindCalls.push({ filter, record });
        return fakeCursor(
            record,
            [
                makeBooking({
                    trainId: matchingTrainId,
                    passengerId: passengerObjectId.toString(),
                }),
            ],
        );
    });
    t.mock.method(paymentsCollection, "find", () => fakeCursor({}, []));

    const result = await bookingService.getOperatorBookings(operatorId, {
        page: 3,
        limit: 20,
        search: "subar",
        status: "CONFIRMED",
    });

    assert.deepEqual(trainFilter, { operatorId });
    assert.deepEqual(userCalls[0]?.filter, {
        name: { $regex: "subar", $options: "i" },
    });

    const pattern = { $regex: "subar", $options: "i" };
    assert.deepEqual(bookingFindCalls[0]?.filter, {
        trainId: { $in: trains.map((train) => train._id) },
        status: "CONFIRMED",
        $or: [
            { fromStationName: pattern },
            { toStationName: pattern },
            { trainId: { $in: [matchingTrainId] } },
            {
                passengerId: {
                    $in: [passengerObjectId.toString()],
                },
            },
        ],
    });
    assert.deepEqual(bookingFindCalls[0]?.record.sort, {
        createdAt: -1,
        _id: -1,
    });
    assert.equal(bookingFindCalls[0]?.record.skip, 40);
    assert.equal(bookingFindCalls[0]?.record.limit, 20);

    assert.equal(result.total, 7);
    assert.equal(result.items.length, 1);
    assert.equal(result.items[0]?.passengerName, "Rahim Hossain");
    assert.equal(result.items[0]?.trainName, "Subarna Express");
    assert.equal(result.items[0]?.paymentStatus, "NOT_INITIATED");
});

test("returns an empty page without querying bookings when the operator has no trains", async (t) => {
    t.mock.method(trainCollection, "find", () => fakeCursor({}, []));
    const bookingFind = t.mock.method(
        bookingCollection,
        "find",
        () => fakeCursor({}, []),
    );
    const bookingCount = t.mock.method(
        bookingCollection,
        "countDocuments",
        async () => 0,
    );

    const result = await bookingService.getOperatorBookings(
        "operator-without-trains",
        { page: 1, limit: 10 },
    );

    assert.deepEqual(result, { items: [], total: 0 });
    assert.equal(bookingFind.mock.callCount(), 0);
    assert.equal(bookingCount.mock.callCount(), 0);
});
