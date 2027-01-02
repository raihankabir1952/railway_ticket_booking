import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import {
    Long,
    ObjectId,
    type ClientSession,
    type Filter,
} from "mongodb";
import type { FindCursor } from "mongodb";
import { client } from "../../config/db.ts";
import { paymentsCollection, type Payment } from "../payment/payment.model.ts";
import { PAID_UNCONFIRMED_NOTICE } from "../payment/payment.constants.ts";
import { trainCollection, type Train } from "../train/train.model.ts";
import { userCollection, type User } from "../users/user.model.ts";
import { stationCollection, type Station } from "../station/station.model.ts";
import {
    coachInventoryCollection,
    type CoachInventoryRecord,
} from "../availability/coach-inventory.model.ts";
import bookingService from "./booking.service.ts";
import {
    bookingCollection,
    bookingLocksCollection,
    type Booking,
} from "./booking.model.ts";

const passengerId = "691f1c2a4f8e5b00123456c0";
const operatorId = "operator-user-id";

function makeCreateBookingInput(journeyDate: string) {
    return {
        passengerId,
        trainId: "691f1c2a4f8e5b0012345678",
        fromStation: "Dhaka",
        toStation: "Dinajpur",
        journeyDate,
        quantity: 1,
    };
}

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
        coachKey: null,
        coachLabel: null,
        totalFareMinor: 25000,
        bookingStatus: "CONFIRMED",
        paymentStatus: "SUCCEEDED",
        notice: null,
        createdAt: new Date("2026-12-01T10:00:00.000Z"),
    });
});

test("includes the refund notice only for PAID_UNCONFIRMED passenger bookings", async (t) => {
    const paidUnconfirmedBooking = makeBooking({
        _id: new ObjectId("691f1c2a4f8e5b00123456ac"),
        status: "PAID_UNCONFIRMED",
    });
    const confirmedBooking = makeBooking({
        _id: new ObjectId("691f1c2a4f8e5b00123456ad"),
        status: "CONFIRMED",
    });

    t.mock.method(bookingCollection, "countDocuments", async () => 2);
    t.mock.method(bookingCollection, "find", () =>
        fakeCursor({}, [paidUnconfirmedBooking, confirmedBooking]),
    );
    t.mock.method(trainCollection, "find", () =>
        fakeCursor({}, [makeTrain()]),
    );
    t.mock.method(paymentsCollection, "find", () =>
        fakeCursor({}, [
            makePayment({
                _id: new ObjectId("691f1c2a4f8e5b00123456b5"),
                bookingId: paidUnconfirmedBooking._id,
                status: "SUCCEEDED",
            }),
            makePayment({
                _id: new ObjectId("691f1c2a4f8e5b00123456b6"),
                bookingId: confirmedBooking._id,
                status: "SUCCEEDED",
            }),
        ]),
    );

    const result = await bookingService.getMyBookingsPage(passengerId, {
        page: 1,
        limit: 10,
    });

    assert.equal(result.items.length, 2);
    assert.equal(
        result.items[0]?.bookingStatus,
        "PAID_UNCONFIRMED",
    );
    assert.equal(
        result.items[0]?.notice,
        PAID_UNCONFIRMED_NOTICE,
    );
    assert.equal(result.items[1]?.bookingStatus, "CONFIRMED");
    assert.equal(result.items[1]?.notice, null);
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

test("admin history maps passenger and booking details with search, filters and pagination", async (t) => {
    const passengerObjectId = new ObjectId("691f1c2a4f8e5b00123456c1");
    const trainId = "691f1c2a4f8e5b00123456a1";
    const bookings = [
        makeBooking({
            _id: new ObjectId("691f1c2a4f8e5b00123456aa"),
            passengerId: passengerObjectId.toString(),
            trainId,
            journeyDate: "2027-01-03",
            createdAt: new Date("2027-01-02T10:01:00.000Z"),
        }),
        makeBooking({
            _id: new ObjectId("691f1c2a4f8e5b00123456ab"),
            passengerId: passengerObjectId.toString(),
            trainId,
            journeyDate: "2027-01-03",
            createdAt: new Date("2027-01-02T10:02:00.000Z"),
        }),
        makeBooking({
            _id: new ObjectId("691f1c2a4f8e5b00123456ac"),
            passengerId: passengerObjectId.toString(),
            trainId,
            journeyDate: "2027-01-03",
            createdAt: new Date("2027-01-02T10:03:00.000Z"),
        }),
    ];
    const paymentDocs = [
        makePayment({ bookingId: bookings[0]!._id, status: "FAILED" }),
        makePayment({ bookingId: bookings[1]!._id, status: "SUCCEEDED" }),
        makePayment({ bookingId: bookings[2]!._id, status: "SUCCEEDED" }),
    ];
    const bookingFindCalls: unknown[] = [];
    const userFindCalls: Array<{ filter: unknown; options?: unknown }> = [];
    const trainFindCalls: Array<{ filter: unknown; options?: unknown }> = [];
    let paymentFindCall = 0;

    t.mock.method(bookingCollection, "find", (filter: Filter<Booking>) => {
        bookingFindCalls.push(filter);
        return fakeCursor({}, bookings);
    });
    t.mock.method(
        userCollection,
        "find",
        (filter: Filter<User>, options?: { projection?: unknown }) => {
            userFindCalls.push({ filter, options });
            return fakeCursor(
                {},
                options?.projection
                    ? [{ _id: passengerObjectId }]
                    : [{
                          _id: passengerObjectId,
                          name: "Rahim Hossain",
                          email: "rahim@example.com",
                      }],
            );
        },
    );
    t.mock.method(
        trainCollection,
        "find",
        (filter: Filter<Train>, options?: { projection?: unknown }) => {
            trainFindCalls.push({ filter, options });
            return fakeCursor(
                {},
                options?.projection
                    ? [makeTrain({ _id: trainId })]
                    : [makeTrain({
                          _id: trainId,
                          name: "Subarna Express",
                          number: "701",
                      })],
            );
        },
    );
    t.mock.method(paymentsCollection, "find", () => {
        paymentFindCall += 1;
        return fakeCursor(
            {},
            paymentFindCall === 1
                ? paymentDocs
                : [paymentDocs[1]!],
        );
    });

    const result = await bookingService.getAdminBookings({
        page: 2,
        limit: 1,
        search: "rahim",
        journeyDate: "2027-01-03",
        train: "subar",
        paymentStatus: "SUCCEEDED",
        status: "CONFIRMED",
    });

    assert.deepEqual(bookingFindCalls[0], {
        journeyDate: "2027-01-03",
        trainId: { $in: [trainId] },
        status: "CONFIRMED",
        $or: [{
            passengerId: { $in: [passengerObjectId.toString()] },
        }],
    });
    assert.deepEqual(userFindCalls[0]?.filter, {
        $or: [
            { name: { $regex: "rahim", $options: "i" } },
            { email: { $regex: "rahim", $options: "i" } },
        ],
    });
    assert.deepEqual(trainFindCalls[0]?.filter, {
        $or: [
            { name: { $regex: "subar", $options: "i" } },
            { number: { $regex: "subar", $options: "i" } },
        ],
    });
    assert.equal(result.total, 2);
    assert.equal(result.items.length, 1);
    assert.equal(result.items[0]?.id, bookings[1]?._id.toString());
    assert.equal(result.items[0]?.passengerName, "Rahim Hossain");
    assert.equal(result.items[0]?.passengerEmail, "rahim@example.com");
    assert.equal(result.items[0]?.trainName, "Subarna Express");
    assert.equal(result.items[0]?.paymentStatus, "SUCCEEDED");
    assert.equal(result.items[0]?.bookingStatus, "CONFIRMED");
    assert.deepEqual(result.items[0]?.seatNumbers, []);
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

test("rejects booking dates outside the 7-day Dhaka window before touching booking data", async (t) => {
    // 2026-12-23 16:00 in Asia/Dhaka.
    const referenceDate = new Date("2026-12-23T10:00:00.000Z");
    const expireBookings = t.mock.method(
        bookingCollection,
        "updateMany",
        async () => {
            throw new Error("Expired bookings should not be updated.");
        },
    );
    const findTrain = t.mock.method(trainCollection, "findOne", async () => {
        throw new Error("Train lookup should not run.");
    });

    assert.deepEqual(
        await bookingService.createBooking(
            makeCreateBookingInput("2026-12-22"),
            referenceDate,
        ),
        {
            status: "invalid-input",
            message: "Journey date cannot be in the past.",
        },
    );

    assert.deepEqual(
        await bookingService.createBooking(
            makeCreateBookingInput("2026-12-30"),
            referenceDate,
        ),
        {
            status: "invalid-input",
            message:
                "Journey date must be within the 7-day booking window " +
                "(2026-12-23 through 2026-12-29).",
        },
    );

    assert.deepEqual(
        await bookingService.createBooking(
            makeCreateBookingInput("2026-02-30"),
            referenceDate,
        ),
        {
            status: "invalid-input",
            message: "Invalid booking information.",
        },
    );

    assert.equal(expireBookings.mock.callCount(), 0);
    assert.equal(findTrain.mock.callCount(), 0);
});

test("accepts today and today + 6 from the Asia/Dhaka booking window", async (t) => {
    // 2026-12-24 00:00 in Asia/Dhaka.
    const referenceDate = new Date("2026-12-23T18:00:00.000Z");
    const expireBookings = t.mock.method(
        bookingCollection,
        "updateMany",
        async () => ({
            acknowledged: true,
            matchedCount: 0,
            modifiedCount: 0,
        }),
    );
    const findTrain = t.mock.method(
        trainCollection,
        "findOne",
        async () => null,
    );

    assert.deepEqual(
        await bookingService.createBooking(
            makeCreateBookingInput("2026-12-24"),
            referenceDate,
        ),
        { status: "train-not-found" },
    );
    assert.deepEqual(
        await bookingService.createBooking(
            makeCreateBookingInput("2026-12-30"),
            referenceDate,
        ),
        { status: "train-not-found" },
    );

    assert.equal(expireBookings.mock.callCount(), 2);
    assert.equal(findTrain.mock.callCount(), 2);
});

const coachJourneyDate = "2026-12-24";
const coachReferenceDate = new Date("2026-12-23T10:00:00.000Z");

const coachFromStation = {
    _id: new ObjectId("691f1c2a4f8e5b0012345601"),
    name: "Dhaka",
    code: "DHK",
    isActive: true,
} as Station;

const coachToStation = {
    _id: new ObjectId("691f1c2a4f8e5b0012345602"),
    name: "Dinajpur",
    code: "DNP",
    isActive: true,
} as Station;

function makeCoachBookingInput(overrides: Partial<{
    coachKey: string;
    quantity: number;
}> = {}) {
    return {
        passengerId,
        trainId: "691f1c2a4f8e5b0012345678",
        fromStation: "Dhaka",
        toStation: "Dinajpur",
        journeyDate: coachJourneyDate,
        quantity: overrides.quantity ?? 1,
        ...(overrides.coachKey !== undefined
            ? { coachKey: overrides.coachKey }
            : {}),
    };
}

function makeCoachInventoryRecord(
    label: string,
    capacity: number,
): CoachInventoryRecord {
    return {
        _id: `691f1c2a4f8e5b0012345678:${coachJourneyDate}:${label}`,
        trainId: "691f1c2a4f8e5b0012345678",
        journeyDate: coachJourneyDate,
        coachLabel: label,
        coachKey: label,
        capacity,
        createdAt: new Date("2026-12-01T10:00:00.000Z"),
        updatedAt: new Date("2026-12-01T10:00:00.000Z"),
    };
}

function setupCoachBookingHarness(
    t: TestContext,
    options: {
        train: Train;
        bookings?: Booking[];
        inventoryRecords?: CoachInventoryRecord[];
        serializedTransactions?: boolean;
    },
) {
    let currentBookings = [...(options.bookings ?? [])];

    t.mock.method(bookingCollection, "updateMany", async () => ({
        acknowledged: true,
        matchedCount: 0,
        modifiedCount: 0,
    }));
    t.mock.method(trainCollection, "findOne", async () => options.train);
    t.mock.method(stationCollection, "find", () => ({
        toArray: async () => [coachFromStation, coachToStation],
    }));
    t.mock.method(bookingCollection, "find", () =>
        fakeCursor({}, [...currentBookings]),
    );
    t.mock.method(coachInventoryCollection, "find", () =>
        fakeCursor({}, options.inventoryRecords ?? []),
    );
    t.mock.method(bookingLocksCollection, "updateOne", async () => ({
        acknowledged: true,
        matchedCount: 1,
        modifiedCount: 0,
        upsertedCount: 0,
        upsertedId: null,
    }));

    let transactionQueue: Promise<unknown> = Promise.resolve();
    const session = {
        withTransaction: async (
            callback: (session: ClientSession) => Promise<unknown>,
        ) => {
            if (!options.serializedTransactions) {
                return callback(session as unknown as ClientSession);
            }

            const run = transactionQueue.then(() =>
                callback(session as unknown as ClientSession),
            );
            transactionQueue = run.then(
                () => undefined,
                () => undefined,
            );
            return run;
        },
        endSession: async () => {},
    } as unknown as ClientSession;

    t.mock.method(client, "startSession", () => session);

    const insertOne = t.mock.method(
        bookingCollection,
        "insertOne",
        async (doc: Booking) => {
            currentBookings = [...currentBookings, doc];
            return {
                acknowledged: true,
                insertedId: doc._id,
            };
        },
    );

    return {
        insertOne,
        getBookings: () => currentBookings,
    };
}

test("creates a booking with the selected coach snapshot", async (t) => {
    const { insertOne } = setupCoachBookingHarness(t, {
        train: makeTrain({
            coaches: [
                { label: "A", seatCapacity: 4 },
                { label: "B", seatCapacity: 40 },
            ],
            capacity: 44,
        }),
    });

    const result = await bookingService.createBooking(
        makeCoachBookingInput({ coachKey: " a ", quantity: 2 }),
        coachReferenceDate,
    );

    assert.equal(result.status, "success");
    if (result.status !== "success") return;
    assert.equal(result.booking.coachKey, "A");
    assert.equal(result.booking.coachLabel, "A");
    assert.equal(insertOne.mock.callCount(), 1);
});

test("rejects missing, invalid, or unknown coach selections", async (t) => {
    const { insertOne } = setupCoachBookingHarness(t, {
        train: makeTrain({
            coaches: [
                { label: "A", seatCapacity: 4 },
                { label: "B", seatCapacity: 40 },
            ],
            capacity: 44,
        }),
    });

    assert.deepEqual(
        await bookingService.createBooking(
            makeCoachBookingInput(),
            coachReferenceDate,
        ),
        { status: "invalid-coach" },
    );
    assert.deepEqual(
        await bookingService.createBooking(
            makeCoachBookingInput({ coachKey: "Z" }),
            coachReferenceDate,
        ),
        { status: "invalid-coach" },
    );
    assert.deepEqual(
        await bookingService.createBooking(
            makeCoachBookingInput({ coachKey: "   " }),
            coachReferenceDate,
        ),
        {
            status: "invalid-input",
            message: "Invalid booking information.",
        },
    );
    assert.equal(insertOne.mock.callCount(), 0);
});

test("preserves legacy train booking compatibility without coach attribution", async (t) => {
    const { insertOne } = setupCoachBookingHarness(t, {
        train: makeTrain({ coaches: undefined, capacity: 50 }),
    });

    const rejected = await bookingService.createBooking(
        makeCoachBookingInput({ coachKey: "A" }),
        coachReferenceDate,
    );
    assert.deepEqual(rejected, { status: "invalid-coach" });

    const allowed = await bookingService.createBooking(
        makeCoachBookingInput(),
        coachReferenceDate,
    );
    assert.equal(allowed.status, "success");
    if (allowed.status !== "success") return;
    assert.equal("coachKey" in allowed.booking, false);
    assert.equal("coachLabel" in allowed.booking, false);
    assert.equal(insertOne.mock.callCount(), 1);
});

test("enforces selected coach capacity even when aggregate capacity remains", async (t) => {
    const { insertOne } = setupCoachBookingHarness(t, {
        train: makeTrain({
            coaches: [
                { label: "A", seatCapacity: 4 },
                { label: "B", seatCapacity: 40 },
            ],
            capacity: 44,
        }),
        bookings: [
            makeBooking({ quantity: 3, coachKey: "A", coachLabel: "A" }),
        ],
    });

    assert.deepEqual(
        await bookingService.createBooking(
            makeCoachBookingInput({ coachKey: "A", quantity: 2 }),
            coachReferenceDate,
        ),
        { status: "not-enough-seats" },
    );
    assert.equal(insertOne.mock.callCount(), 0);

    const otherCoach = await bookingService.createBooking(
        makeCoachBookingInput({ coachKey: "B", quantity: 2 }),
        coachReferenceDate,
    );
    assert.equal(otherCoach.status, "success");
    assert.equal(insertOne.mock.callCount(), 1);
});

test("counts legacy unattributed bookings conservatively against each coach", async (t) => {
    const { insertOne } = setupCoachBookingHarness(t, {
        train: makeTrain({
            coaches: [
                { label: "A", seatCapacity: 4 },
                { label: "B", seatCapacity: 40 },
            ],
            capacity: 44,
        }),
        bookings: [makeBooking({ quantity: 3 })],
    });

    assert.deepEqual(
        await bookingService.createBooking(
            makeCoachBookingInput({ coachKey: "A", quantity: 2 }),
            coachReferenceDate,
        ),
        { status: "not-enough-seats" },
    );
    assert.equal(insertOne.mock.callCount(), 0);

    const allowed = await bookingService.createBooking(
        makeCoachBookingInput({ coachKey: "A", quantity: 1 }),
        coachReferenceDate,
    );
    assert.equal(allowed.status, "success");
    assert.equal(insertOne.mock.callCount(), 1);
});

test("uses date-wise effective coach capacity inside the booking transaction", async (t) => {
    const { insertOne } = setupCoachBookingHarness(t, {
        train: makeTrain({
            coaches: [
                { label: "A", seatCapacity: 20 },
                { label: "B", seatCapacity: 20 },
            ],
            capacity: 40,
        }),
        inventoryRecords: [makeCoachInventoryRecord("A", 2)],
        bookings: [
            makeBooking({
                quantity: 1,
                coachKey: "A",
                coachLabel: "A",
            }),
        ],
    });

    assert.deepEqual(
        await bookingService.createBooking(
            makeCoachBookingInput({ coachKey: "A", quantity: 2 }),
            coachReferenceDate,
        ),
        { status: "not-enough-seats" },
    );

    const allowed = await bookingService.createBooking(
        makeCoachBookingInput({ coachKey: "A", quantity: 1 }),
        coachReferenceDate,
    );
    assert.equal(allowed.status, "success");
    assert.equal(insertOne.mock.callCount(), 1);
});

test("ignores expired payment holds when enforcing coach capacity", async (t) => {
    const { insertOne } = setupCoachBookingHarness(t, {
        train: makeTrain({
            coaches: [
                { label: "A", seatCapacity: 4 },
                { label: "B", seatCapacity: 40 },
            ],
            capacity: 44,
        }),
        bookings: [
            makeBooking({
                quantity: 4,
                coachKey: "A",
                coachLabel: "A",
                status: "PENDING_PAYMENT",
                expiresAt: new Date("2026-12-23T09:55:00.000Z"),
            }),
        ],
    });

    const result = await bookingService.createBooking(
        makeCoachBookingInput({ coachKey: "A", quantity: 4 }),
        coachReferenceDate,
    );

    assert.equal(result.status, "success");
    assert.equal(insertOne.mock.callCount(), 1);
});

test("counts active pending holds when enforcing coach capacity", async (t) => {
    const { insertOne } = setupCoachBookingHarness(t, {
        train: makeTrain({
            coaches: [
                { label: "A", seatCapacity: 4 },
                { label: "B", seatCapacity: 40 },
            ],
            capacity: 44,
        }),
        bookings: [
            makeBooking({
                quantity: 3,
                coachKey: "A",
                coachLabel: "A",
                status: "PENDING_PAYMENT",
                expiresAt: new Date("2026-12-23T10:05:00.000Z"),
            }),
        ],
    });

    assert.deepEqual(
        await bookingService.createBooking(
            makeCoachBookingInput({ coachKey: "A", quantity: 2 }),
            coachReferenceDate,
        ),
        { status: "not-enough-seats" },
    );
    assert.equal(insertOne.mock.callCount(), 0);
});

test("serializes concurrent bookings targeting the same coach without overselling", async (t) => {
    const { insertOne, getBookings } = setupCoachBookingHarness(t, {
        train: makeTrain({
            coaches: [
                { label: "A", seatCapacity: 3 },
                { label: "B", seatCapacity: 40 },
            ],
            capacity: 43,
        }),
        serializedTransactions: true,
    });

    const results = await Promise.all([
        bookingService.createBooking(
            makeCoachBookingInput({ coachKey: "A", quantity: 2 }),
            coachReferenceDate,
        ),
        bookingService.createBooking(
            makeCoachBookingInput({ coachKey: "A", quantity: 2 }),
            coachReferenceDate,
        ),
    ]);

    assert.equal(
        results.filter((result) => result.status === "success").length,
        1,
    );
    assert.equal(
        results.filter((result) => result.status === "not-enough-seats")
            .length,
        1,
    );
    assert.equal(insertOne.mock.callCount(), 1);
    assert.equal(
        getBookings().reduce((total, booking) => total + booking.quantity, 0),
        2,
    );
});

test("includes coach attribution in passenger booking history", async (t) => {
    const booking = makeBooking({
        _id: new ObjectId("691f1c2a4f8e5b00123456ae"),
        coachKey: "A",
        coachLabel: "A",
    });

    t.mock.method(bookingCollection, "countDocuments", async () => 1);
    t.mock.method(bookingCollection, "find", () =>
        fakeCursor({}, [booking]),
    );
    t.mock.method(trainCollection, "find", () =>
        fakeCursor({}, [makeTrain()]),
    );
    t.mock.method(paymentsCollection, "find", () =>
        fakeCursor({}, [makePayment({ bookingId: booking._id })]),
    );

    const result = await bookingService.getMyBookingsPage(passengerId, {
        page: 1,
        limit: 10,
    });

    assert.equal(result.items[0]?.coachKey, "A");
    assert.equal(result.items[0]?.coachLabel, "A");
});
