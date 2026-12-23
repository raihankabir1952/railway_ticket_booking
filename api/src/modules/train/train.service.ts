import { ObjectId, type Filter } from "mongodb";
import {
  DEFAULT_PAGE_LIMIT,
  type PaginationParams,
} from "../../lib/pagination.ts";
import { bookingCollection } from "../booking/booking.model.ts";
import type { Station } from "../station/station.model.ts";
import stationService from "../station/station.service.ts";
import {
  trainCollection,
  type Train,
  type TrainCoach,
  type TrainOffDay,
} from "./train.model.ts";

export interface TrainCreator {
  id: string;
  role: "OPERATOR" | "ADMIN";
}

function validTimeOrNull(value: string | null | undefined): string | null {
  return minutesSinceMidnight(value) === null ? null : value ?? null;
}

export type OperatorTrain = Train & { operatorId: string };

export type MyTrainsFilter =
  | "ALL"
  | "ACTIVE"
  | "INACTIVE"
  | "OPERATING"
  | "OFF";

export interface MyTrainsQuery extends PaginationParams {
  search?: string;
  filter?: MyTrainsFilter;
  day?: TrainOffDay;
}

export interface MyTrainsSummary {
  total: number;
  active: number;
  inactive: number;
  operatingToday: number;
  offToday: number;
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

type EditableTrainFields = Pick<
  Train,
  | "name"
  | "number"
  | "origin"
  | "destination"
  | "departureTime"
  | "arrivalTime"
  | "coaches"
  | "capacity"
  | "fare"
  | "offDays"
>;

type TrainUpdateInput = Partial<EditableTrainFields>;


interface CreateTrainInput {
  name: string;
  number: string;
  origin: string;
  destination: string;
  departureTime: string;
  arrivalTime: string;
  coaches: TrainCoach[];
  capacity: number;
  fare: {
    amountMinor: number;
    currency: "BDT";
  };
  offDays: TrainOffDay[];
}

export type CreateTrainResult =
  | { status: "success"; train: Train }
  | { status: "invalid-input"; message: string };

export type UpdateTrainResult =
  | { status: "success"; train: Train }
  | { status: "invalid-id" }
  | { status: "not-found" }
  | { status: "invalid-input"; message: string }
  | { status: "duplicate-number" }
  | { status: "capacity-conflict" }
  | { status: "booking-conflict" };

export type MyTrainDetailsResult =
  | { status: "success"; train: Train }
  | { status: "invalid-id" }
  | { status: "not-found" };

export type DeleteTrainResult =
  | { status: "deleted" }
  | { status: "invalid-id" }
  | { status: "not-found" }
  | { status: "dependency-conflict" };

export interface TrainSearchRouteStop {
  name: string;
  arrivalTime: string | null;
  departureTime: string | null;
  fareFromPreviousMinor: number;
}

export interface TrainSearchItem {
  id: string;
  name: string;
  number: string;
  origin: string;
  destination: string;
  route?: TrainSearchRouteStop[];
  boardingStation: string;
  destinationStation: string;
  departureTime: string | null;
  arrivalTime: string | null;
  journeyDurationMinutes: number | null;
  fare: {
    amountMinor: number;
    currency: "BDT";
  };
}

export interface TrainSearchStation {
  name: string;
  code?: string;
}

interface SearchStationRecord extends TrainSearchStation {
  stationIds: string[];
}

interface TrainSearchData {
  trains: Train[];
  stations: SearchStationRecord[];
  stationsById: Map<string, Station>;
}

export type TrainSearchResult =
  | { status: "success"; trains: TrainSearchItem[]; total: number }
  | { status: "invalid-input"; message: string }
  | { status: "station-not-found"; field: "from" | "to" };

export type PublicTrainDetailsResult =
  | {
    status: "success";
    train: Train;
    route: TrainSearchRouteStop[];
  }
  | { status: "invalid-id" }
  | { status: "not-found" };

type ValidationResult =
  | { status: "valid"; value: CreateTrainInput }
  | { status: "invalid-input"; message: string };

const createTrainFields = new Set([
  "name",
  "number",
  "origin",
  "destination",
  "departureTime",
  "arrivalTime",
  "coaches",
  "capacity",
  "fare",
  "offDays",
]);

const editableTrainFields = new Set([
  "name",
  "number",
  "origin",
  "destination",
  "departureTime",
  "arrivalTime",
  "coaches",
  "capacity",
  "fare",
  "offDays",
]);

const protectedTrainFields = new Set([
  "_id",
  "operatorId",
  "confirmedCount",
  "createdAt",
  "updatedAt",
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function nonEmptyString(value: unknown): string | null {
  if (typeof value !== "string") return null;

  const trimmedValue = value.trim();
  return trimmedValue.length > 0 ? trimmedValue : null;
}

type CoachValidationResult =
  | { status: "valid"; value: TrainCoach[]; totalCapacity: number }
  | { status: "invalid-input"; message: string };

function validateCoaches(value: unknown): CoachValidationResult {
  if (!Array.isArray(value)) {
    return {
      status: "invalid-input",
      message: "coaches must be an array.",
    };
  }

  if (value.length === 0) {
    return {
      status: "invalid-input",
      message: "At least one coach is required.",
    };
  }

  const coaches: TrainCoach[] = [];
  const seenLabels = new Set<string>();
  let totalCapacity = 0;

  for (const entry of value) {
    if (!isRecord(entry)) {
      return {
        status: "invalid-input",
        message: "Each coach must be an object with label and seatCapacity.",
      };
    }

    const unexpectedField = Object.keys(entry).find(
      (field) => field !== "label" && field !== "seatCapacity",
    );

    if (unexpectedField) {
      return {
        status: "invalid-input",
        message: `Coach field '${unexpectedField}' is not allowed.`,
      };
    }

    const label = nonEmptyString(entry.label);
    if (label === null) {
      return {
        status: "invalid-input",
        message: "Each coach label is required and must be a non-empty string.",
      };
    }

    if (
      typeof entry.seatCapacity !== "number" ||
      !Number.isSafeInteger(entry.seatCapacity) ||
      entry.seatCapacity <= 0
    ) {
      return {
        status: "invalid-input",
        message: "Each coach seatCapacity must be a positive integer.",
      };
    }

    const normalizedLabel = label.toLocaleUpperCase();
    if (seenLabels.has(normalizedLabel)) {
      return {
        status: "invalid-input",
        message: "Coach labels must be unique within a train.",
      };
    }
    seenLabels.add(normalizedLabel);

    totalCapacity += entry.seatCapacity;
    if (!Number.isSafeInteger(totalCapacity)) {
      return {
        status: "invalid-input",
        message: "Total coach seat capacity is too large.",
      };
    }

    coaches.push({ label, seatCapacity: entry.seatCapacity });
  }

  return { status: "valid", value: coaches, totalCapacity };
}

function validateTrainUpdateInput(
  body: unknown,
):
  | { status: "valid"; value: TrainUpdateInput }
  | { status: "invalid-input"; message: string } {
  if (!isRecord(body)) {
    return {
      status: "invalid-input",
      message: "Request body must be an object.",
    };
  }

  const protectedField = Object.keys(body).find((field) =>
    protectedTrainFields.has(field),
  );

  if (protectedField) {
    return {
      status: "invalid-input",
      message: `Field '${protectedField}' cannot be changed.`,
    };
  }

  const unexpectedField = Object.keys(body).find(
    (field) => !editableTrainFields.has(field),
  );

  if (unexpectedField) {
    return {
      status: "invalid-input",
      message: `Field '${unexpectedField}' is not allowed.`,
    };
  }

  if (Object.keys(body).length === 0) {
    return {
      status: "invalid-input",
      message: "At least one editable field is required.",
    };
  }

  const updates: TrainUpdateInput = {};

  for (const field of [
    "name",
    "number",
    "origin",
    "destination",
    "departureTime",
    "arrivalTime",
  ] as const) {
    if (field in body) {
      const value = nonEmptyString(body[field]);

      if (value === null) {
        return {
          status: "invalid-input",
          message: `${field} must be a non-empty string.`,
        };
      }

      updates[field] = value;
    }
  }

  // Validate offDays
  if ("offDays" in body) {
    const validOffDays: TrainOffDay[] = [
      "SATURDAY",
      "SUNDAY",
      "MONDAY",
      "TUESDAY",
      "WEDNESDAY",
      "THURSDAY",
      "FRIDAY",
    ];

    if (!Array.isArray(body.offDays)) {
      return {
        status: "invalid-input",
        message: "offDays must be an array.",
      };
    }

    if (
      !body.offDays.every(
        (day): day is TrainOffDay =>
          typeof day === "string" &&
          validOffDays.includes(day as TrainOffDay),
      )
    ) {
      return {
        status: "invalid-input",
        message: "offDays contains an invalid day.",
      };
    }

    if (new Set(body.offDays).size !== body.offDays.length) {
      return {
        status: "invalid-input",
        message: "Duplicate offDays are not allowed.",
      };
    }

    updates.offDays = body.offDays;
  }

  let coachesTotalCapacity: number | null = null;

  if ("coaches" in body) {
    const coachesValidation = validateCoaches(body.coaches);
    if (coachesValidation.status !== "valid") {
      return coachesValidation;
    }

    updates.coaches = coachesValidation.value;
    coachesTotalCapacity = coachesValidation.totalCapacity;
  }

  if ("capacity" in body) {
    if (
      typeof body.capacity !== "number" ||
      !Number.isSafeInteger(body.capacity) ||
      body.capacity <= 0
    ) {
      return {
        status: "invalid-input",
        message: "capacity must be a positive integer.",
      };
    }

    if (
      coachesTotalCapacity !== null &&
      body.capacity !== coachesTotalCapacity
    ) {
      return {
        status: "invalid-input",
        message:
          "capacity must match the total seat capacity of the coaches.",
      };
    }

    if (coachesTotalCapacity === null) {
      updates.capacity = body.capacity;
    }
  }

  if (coachesTotalCapacity !== null) {
    updates.capacity = coachesTotalCapacity;
  }

  if ("fare" in body) {
    if (!isRecord(body.fare)) {
      return {
        status: "invalid-input",
        message: "fare must include amountMinor and currency.",
      };
    }

    const unexpectedFareField = Object.keys(body.fare).find(
      (field) => field !== "amountMinor" && field !== "currency",
    );

    if (unexpectedFareField) {
      return {
        status: "invalid-input",
        message: `Fare field '${unexpectedFareField}' is not allowed.`,
      };
    }

    if (
      typeof body.fare.amountMinor !== "number" ||
      !Number.isSafeInteger(body.fare.amountMinor) ||
      body.fare.amountMinor <= 0
    ) {
      return {
        status: "invalid-input",
        message: "fare.amountMinor must be a positive integer.",
      };
    }

    if (body.fare.currency !== "BDT") {
      return {
        status: "invalid-input",
        message: "fare.currency must be BDT.",
      };
    }

    updates.fare = {
      amountMinor: body.fare.amountMinor,
      currency: "BDT",
    };
  }

  return { status: "valid", value: updates };
}

function validateCreateTrainInput(body: unknown): ValidationResult {
  if (!isRecord(body)) {
    return {
      status: "invalid-input",
      message: "Request body must be an object.",
    };
  }

  if ("confirmedCount" in body) {
    return {
      status: "invalid-input",
      message: "confirmedCount is a server-owned field.",
    };
  }

  const unexpectedField = Object.keys(body).find(
    (field) => !createTrainFields.has(field),
  );

  if (unexpectedField) {
    return {
      status: "invalid-input",
      message: `Field '${unexpectedField}' is not allowed.`,
    };
  }

  const name = nonEmptyString(body.name);
  if (name === null) {
    return {
      status: "invalid-input",
      message: "name is required and must be a non-empty string.",
    };
  }

  const number = nonEmptyString(body.number);
  if (number === null) {
    return {
      status: "invalid-input",
      message: "number is required and must be a non-empty string.",
    };
  }

  const origin = nonEmptyString(body.origin);
  if (origin === null) {
    return {
      status: "invalid-input",
      message: "origin is required and must be a non-empty string.",
    };
  }

  const destination = nonEmptyString(body.destination);
  if (destination === null) {
    return {
      status: "invalid-input",
      message: "destination is required and must be a non-empty string.",
    };
  }

  const departureTime = nonEmptyString(body.departureTime);
  if (departureTime === null) {
    return {
      status: "invalid-input",
      message: "departureTime is required and must be a non-empty string.",
    };
  }

  const arrivalTime = nonEmptyString(body.arrivalTime);
  if (arrivalTime === null) {
    return {
      status: "invalid-input",
      message: "arrivalTime is required and must be a non-empty string.",
    };
  }

  // Validate offDays
  const validOffDays: TrainOffDay[] = [
    "SATURDAY",
    "SUNDAY",
    "MONDAY",
    "TUESDAY",
    "WEDNESDAY",
    "THURSDAY",
    "FRIDAY",
  ];

  let offDays: TrainOffDay[] = [];

  if ("offDays" in body) {
    if (!Array.isArray(body.offDays)) {
      return {
        status: "invalid-input",
        message: "offDays must be an array.",
      };
    }

    if (
      !body.offDays.every(
        (day): day is TrainOffDay =>
          typeof day === "string" &&
          validOffDays.includes(day as TrainOffDay),
      )
    ) {
      return {
        status: "invalid-input",
        message: "offDays contains an invalid day.",
      };
    }

    if (new Set(body.offDays).size !== body.offDays.length) {
      return {
        status: "invalid-input",
        message: "Duplicate offDays are not allowed.",
      };
    }

    offDays = body.offDays;
  }

  const coachesValidation = validateCoaches(body.coaches);
  if (coachesValidation.status !== "valid") {
    return coachesValidation;
  }

  if ("capacity" in body) {
    if (
      typeof body.capacity !== "number" ||
      !Number.isSafeInteger(body.capacity) ||
      body.capacity <= 0
    ) {
      return {
        status: "invalid-input",
        message: "capacity must be a positive integer.",
      };
    }

    if (body.capacity !== coachesValidation.totalCapacity) {
      return {
        status: "invalid-input",
        message:
          "capacity must match the total seat capacity of the coaches.",
      };
    }
  }

  if (!isRecord(body.fare)) {
    return {
      status: "invalid-input",
      message: "fare must include amountMinor and currency.",
    };
  }

  const unexpectedFareField = Object.keys(body.fare).find(
    (field) => field !== "amountMinor" && field !== "currency",
  );

  if (unexpectedFareField) {
    return {
      status: "invalid-input",
      message: `Fare field '${unexpectedFareField}' is not allowed.`,
    };
  }

  if (
    typeof body.fare.amountMinor !== "number" ||
    !Number.isSafeInteger(body.fare.amountMinor) ||
    body.fare.amountMinor <= 0
  ) {
    return {
      status: "invalid-input",
      message: "fare.amountMinor must be a positive integer.",
    };
  }

  if (body.fare.currency !== "BDT") {
    return {
      status: "invalid-input",
      message: "fare.currency must be BDT.",
    };
  }

  return {
    status: "valid",
    value: {
      name,
      number,
      origin,
      destination,
      departureTime,
      arrivalTime,
      coaches: coachesValidation.value,
      capacity: coachesValidation.totalCapacity,
      fare: {
        amountMinor: body.fare.amountMinor,
        currency: "BDT",
      },
      offDays,
    },
  };
}


export interface PublicTrainsQuery extends PaginationParams {
  origin?: string;
  destination?: string;
}

const loadAllTrains = async (
  params: PublicTrainsQuery,
): Promise<{ trains: Train[]; total: number }> => {
  const { page, limit, origin, destination } = params;

  // Public catalog: only trains that are currently bookable are listed.
  const query: Filter<Train> = { status: "ACTIVE" };

  if (origin) {
    query.origin = new RegExp(`^${escapeRegex(origin)}$`, "i");
  }

  if (destination) {
    query.destination = new RegExp(`^${escapeRegex(destination)}$`, "i");
  }

  const [trains, total] = await Promise.all([
    trainCollection
      .find(query)
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .toArray(),
    trainCollection.countDocuments(query),
  ]);

  return { trains, total };
};

const loadMyTrains = async (
  operatorId: string,
  params: MyTrainsQuery,
): Promise<{
  trains: OperatorTrain[];
  total: number;
  summary?: MyTrainsSummary;
}> => {
  const { page, limit, search, filter = "ALL", day } = params;

  const query: Filter<Train> = { operatorId };

  if (search) {
    const pattern = new RegExp(escapeRegex(search), "i");

    query.$or = [
      { name: pattern },
      { number: pattern },
      { origin: pattern },
      { destination: pattern },
    ];
  }

  if (filter === "ACTIVE" || filter === "INACTIVE") {
    query.status = filter;
  } else if (filter === "OPERATING" && day) {
    query.status = "ACTIVE";
    query.offDays = { $ne: day };
  } else if (filter === "OFF" && day) {
    query.status = "ACTIVE";
    query.offDays = day;
  }

  const [trains, total, summary] = await Promise.all([
    trainCollection
      .find(query)
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .toArray(),
    trainCollection.countDocuments(query),
    loadMyTrainsSummary(operatorId, day),
  ]);

  return {
    trains: trains.filter(
      (train): train is OperatorTrain => train.operatorId === operatorId,
    ),
    total,
    ...(summary ? { summary } : {}),
  };
};

const loadMyTrainsSummary = async (
  operatorId: string,
  day?: TrainOffDay,
): Promise<MyTrainsSummary | undefined> => {
  // The summary only makes sense for a specific operating day.
  if (!day) return undefined;

  const [total, active, offToday] = await Promise.all([
    trainCollection.countDocuments({ operatorId }),
    trainCollection.countDocuments({ operatorId, status: "ACTIVE" }),
    trainCollection.countDocuments({
      operatorId,
      status: "ACTIVE",
      offDays: day,
    }),
  ]);

  return {
    total,
    active,
    inactive: total - active,
    operatingToday: active - offToday,
    offToday,
  };
};

const loadMyTrainDetails = async (
  id: string,
  operatorId: string,
): Promise<MyTrainDetailsResult> => {
  if (!/^[a-f\d]{24}$/i.test(id) || !ObjectId.isValid(id)) {
    return { status: "invalid-id" };
  }

  const train = await trainCollection.findOne({
    _id: id.toLowerCase(),
    operatorId,
  });
  if (!train) {
    return { status: "not-found" };
  }

  return { status: "success", train };
};

function minutesSinceMidnight(value: string | null | undefined): number | null {
  if (!value || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value)) return null;
  const [hours, minutes] = value.split(":").map(Number);
  return hours * 60 + minutes;
}

function getJourneyDurationMinutes(
  departureTime: string | null,
  arrivalTime: string | null,
): number | null {
  const departure = minutesSinceMidnight(departureTime);
  const arrival = minutesSinceMidnight(arrivalTime);
  if (departure === null || arrival === null) return null;
  return (arrival - departure + 24 * 60) % (24 * 60);
}

function findOrderedStationPair(
  route: Train["route"],
  fromStationIds: string[],
  toStationIds: string[],
): { fromIndex: number; toIndex: number } | null {
  if (!route) return null;
  const fromIds = new Set(fromStationIds);
  const toIds = new Set(toStationIds);

  for (let fromIndex = 0; fromIndex < route.length; fromIndex += 1) {
    const fromStop = route[fromIndex];
    if (!fromStop || !fromIds.has(fromStop.stationId.toHexString())) continue;

    for (let toIndex = fromIndex + 1; toIndex < route.length; toIndex += 1) {
      const toStop = route[toIndex];
      if (toStop && toIds.has(toStop.stationId.toHexString())) {
        return { fromIndex, toIndex };
      }
    }
  }

  return null;
}

function normalizeStationValue(value: string): string {
  return value.trim().toLocaleLowerCase();
}

async function loadTrainSearchData(): Promise<TrainSearchData> {
  const [trains, stations] = await Promise.all([
    trainCollection.find({ status: "ACTIVE" }).toArray(),
    stationService.loadAllStations(),
  ]);
  const stationsById = new Map(
    stations
      .filter((station) => station.isActive)
      .map((station) => [station._id.toHexString(), station]),
  );
  const stationsByName = new Map(
    stations.map((station) => [
      normalizeStationValue(station.name),
      station,
    ]),
  );
  const searchStations = new Map<string, SearchStationRecord>();

  const addSearchStation = (name: string, station?: Station) => {
    const normalizedName = normalizeStationValue(name);
    if (!normalizedName) return;

    const existing = searchStations.get(normalizedName);
    const record = existing ?? {
      name: name.trim(),
      stationIds: [],
    };
    if (station?.code && !record.code) record.code = station.code;

    if (station) {
      const stationId = station._id.toHexString();
      if (!record.stationIds.includes(stationId)) {
        record.stationIds.push(stationId);
      }
    }

    searchStations.set(normalizedName, record);
  };

  for (const train of trains) {
    if (train.route?.length) {
      for (const stop of train.route) {
        const station = stationsById.get(stop.stationId.toHexString());
        if (station) addSearchStation(station.name, station);
      }
      continue;
    }

    for (const name of [train.origin, train.destination]) {
      const station = stationsByName.get(normalizeStationValue(name));
      if (station && !station.isActive) continue;
      addSearchStation(name, station);
    }
  }

  return {
    trains,
    stations: Array.from(searchStations.values()).sort((left, right) =>
      left.name.localeCompare(right.name),
    ),
    stationsById,
  };
}

const loadSearchStations = async (): Promise<TrainSearchStation[]> => {
  const { stations } = await loadTrainSearchData();
  return stations.map(({ name, code }) =>
    code ? { name, code } : { name },
  );
};


const loadSearchTrains = async (
  fromValue: string,
  toValue: string,
  journeyDate: string,
  page: number = 1,
  limit: number = DEFAULT_PAGE_LIMIT,
): Promise<TrainSearchResult> => {
  const from = normalizeStationValue(fromValue);
  const to = normalizeStationValue(toValue);

  if (!from || !to) {
    return {
      status: "invalid-input",
      message: "Both from and to stations are required.",
    };
  }

  if (from === to) {
    return {
      status: "invalid-input",
      message: "From and to stations must be different.",
    };
  }

  // Get journey weekday using UTC to avoid server timezone issues
  const weekDays = [
    "SUNDAY",
    "MONDAY",
    "TUESDAY",
    "WEDNESDAY",
    "THURSDAY",
    "FRIDAY",
    "SATURDAY",
  ] as const;

  const [year, month, day] = journeyDate.split("-").map(Number);

  const journeyDayIndex = new Date(
    Date.UTC(year, month - 1, day),
  ).getUTCDay();

  const journeyOffDay = weekDays[journeyDayIndex];

  const { trains, stations, stationsById } = await loadTrainSearchData();

  const resolveStation = (value: string) =>
    stations.find(
      (station) =>
        normalizeStationValue(station.name) === value ||
        (station.code !== undefined &&
          normalizeStationValue(station.code) === value),
    );

  const fromStation = resolveStation(from);

  if (!fromStation) {
    return { status: "station-not-found", field: "from" };
  }

  const toStation = resolveStation(to);

  if (!toStation) {
    return { status: "station-not-found", field: "to" };
  }

  if (
    normalizeStationValue(fromStation.name) ===
    normalizeStationValue(toStation.name)
  ) {
    return {
      status: "invalid-input",
      message: "From and to stations must be different.",
    };
  }

  const results: TrainSearchItem[] = [];

  for (const train of trains) {
    // Skip trains that do not operate on the selected weekday
    if (journeyOffDay && train.offDays?.includes(journeyOffDay)) {
      continue;
    }

    const pair = findOrderedStationPair(
      train.route,
      fromStation.stationIds,
      toStation.stationIds,
    );

    if (pair && train.route) {
      const selectedStops = train.route.slice(
        pair.fromIndex,
        pair.toIndex + 1,
      );

      const routeStops = train.route.map((stop) => {
        const name = stationsById.get(stop.stationId.toHexString())?.name;

        return name
          ? {
              name,
              arrivalTime: validTimeOrNull(stop.arrivalTime),
              departureTime: validTimeOrNull(stop.departureTime),
              fareFromPreviousMinor: stop.fareFromPreviousMinor,
            }
          : null;
      });

      if (routeStops.some((stop) => stop === null)) continue;

      const fareAmountMinor = selectedStops
        .slice(1)
        .reduce(
          (total, stop) => total + stop.fareFromPreviousMinor,
          0,
        );

      if (
        selectedStops
          .slice(1)
          .some(
            (stop) =>
              !Number.isSafeInteger(stop.fareFromPreviousMinor) ||
              stop.fareFromPreviousMinor < 0,
          ) ||
        !Number.isSafeInteger(fareAmountMinor) ||
        fareAmountMinor <= 0
      ) {
        continue;
      }

      const boardingStop = selectedStops[0];
      const destinationStop = selectedStops[selectedStops.length - 1];

      if (!boardingStop || !destinationStop) continue;

      const departureTime = validTimeOrNull(boardingStop.departureTime);
      const arrivalTime = validTimeOrNull(destinationStop.arrivalTime);

      results.push({
        id: train._id,
        name: train.name,
        number: train.number,
        origin: train.origin,
        destination: train.destination,
        route: routeStops.filter(
          (stop): stop is NonNullable<typeof stop> => stop !== null,
        ),
        boardingStation: fromStation.name,
        destinationStation: toStation.name,
        departureTime,
        arrivalTime,
        journeyDurationMinutes: getJourneyDurationMinutes(
          departureTime,
          arrivalTime,
        ),
        fare: {
          amountMinor: fareAmountMinor,
          currency: "BDT",
        },
      });

      continue;
    }

    if (
      train.route?.length ||
      normalizeStationValue(train.origin) !==
        normalizeStationValue(fromStation.name) ||
      normalizeStationValue(train.destination) !==
        normalizeStationValue(toStation.name) ||
      !Number.isSafeInteger(train.fare.amountMinor) ||
      train.fare.amountMinor <= 0
    ) {
      continue;
    }

    results.push({
      id: train._id,
      name: train.name,
      number: train.number,
      origin: train.origin,
      destination: train.destination,
      boardingStation: fromStation.name,
      destinationStation: toStation.name,
      departureTime: validTimeOrNull(train.departureTime),
      arrivalTime: validTimeOrNull(train.arrivalTime),
      journeyDurationMinutes: getJourneyDurationMinutes(
        validTimeOrNull(train.departureTime),
        validTimeOrNull(train.arrivalTime),
      ),
      fare: train.fare,
    });
  }

  // Stable ordering so consecutive pages never repeat or skip a train.
  results.sort((left, right) =>
    left.id < right.id ? -1 : left.id > right.id ? 1 : 0,
  );

  return {
    status: "success",
    trains: results.slice((page - 1) * limit, page * limit),
    total: results.length,
  };
};


const loadPublicTrainDetails = async (
  id: string,
): Promise<PublicTrainDetailsResult> => {
  if (!/^[a-f\d]{24}$/i.test(id) || !ObjectId.isValid(id)) {
    return { status: "invalid-id" };
  }

  const train = await trainCollection.findOne({
    _id: id.toLowerCase(),
    status: "ACTIVE",
  });
  if (!train) return { status: "not-found" };
  const stations = await stationService.loadAllStations();
  const stationNames = new Map(
    stations.map((station) => [station._id.toHexString(), station.name]),
  );
  const route = train.route?.map((stop) => ({
    name: stationNames.get(stop.stationId.toHexString()) ?? "",
    arrivalTime: validTimeOrNull(stop.arrivalTime),
    departureTime: validTimeOrNull(stop.departureTime),
    fareFromPreviousMinor: stop.fareFromPreviousMinor,
  }));
  return {
    status: "success",
    train,
    route:
      route && route.length > 0
        ? route
        : [
          {
            name: train.origin,
            arrivalTime: null,
            departureTime: validTimeOrNull(train.departureTime),
            fareFromPreviousMinor: 0,
          },
          {
            name: train.destination,
            arrivalTime: validTimeOrNull(train.arrivalTime),
            departureTime: null,
            fareFromPreviousMinor: train.fare.amountMinor,
          },
        ],
  };
};

const deleteTrain = async (
  id: string,
  operatorId: string,
): Promise<DeleteTrainResult> => {
  if (!/^[a-f\d]{24}$/i.test(id) || !ObjectId.isValid(id)) {
    return { status: "invalid-id" };
  }

  const trainId = id.toLowerCase();
  const ownedTrain = await trainCollection.findOne(
    { _id: trainId, operatorId },
    { projection: { _id: 1 } },
  );
  if (!ownedTrain) {
    return { status: "not-found" };
  }

  // Legacy bookings may store trainId as an ObjectId instead of a string.
  const legacyTrainIds = [trainId, new ObjectId(trainId)] as unknown as string[];

  const existingBooking = await bookingCollection.findOne(
    {
      trainId: {
        $in: legacyTrainIds,
      },
    },
    { projection: { _id: 1 } },
  );
  if (existingBooking) {
    return { status: "dependency-conflict" };
  }

  // Schedule times are embedded in trains; there is no separate schedules collection.
  const result = await trainCollection.deleteOne({
    _id: trainId,
    operatorId,
  });
  if (!result.acknowledged) {
    throw new Error("Train deletion was not acknowledged by MongoDB.");
  }
  if (result.deletedCount === 0) {
    return { status: "not-found" };
  }

  return { status: "deleted" };
};

const updateTrain = async (
  id: string,
  operatorId: string,
  body: unknown,
): Promise<UpdateTrainResult> => {
  if (!/^[a-f\d]{24}$/i.test(id) || !ObjectId.isValid(id)) {
    return { status: "invalid-id" };
  }

  const trainId = id.toLowerCase();
  const validation = validateTrainUpdateInput(body);
  if (validation.status !== "valid") {
    return validation;
  }

  const existingTrain = await trainCollection.findOne({
    _id: trainId,
    operatorId,
  });
  if (!existingTrain) {
    return { status: "not-found" };
  }

  const updates = validation.value;

  // Legacy trains without coaches may still update capacity directly. Once a
  // train has coach configuration, capacity is derived from the coaches.
  if (
    updates.coaches === undefined &&
    updates.capacity !== undefined &&
    (existingTrain.coaches?.length ?? 0) > 0
  ) {
    return {
      status: "invalid-input",
      message:
        "capacity cannot be changed directly when coaches are configured. Update the coaches instead.",
    };
  }

  if (updates.number !== undefined && updates.number !== existingTrain.number) {
    const trainWithNumber = await trainCollection.findOne({
      number: updates.number,
      _id: { $ne: trainId },
    });
    if (trainWithNumber) {
      return { status: "duplicate-number" };
    }
  }

  if (
    updates.capacity !== undefined &&
    updates.capacity < existingTrain.confirmedCount
  ) {
    return { status: "capacity-conflict" };
  }

  const routeChanged =
    (updates.origin !== undefined &&
      updates.origin !== existingTrain.origin) ||
    (updates.destination !== undefined &&
      updates.destination !== existingTrain.destination);
  const fareChanged =
    updates.fare !== undefined &&
    (updates.fare.amountMinor !== existingTrain.fare.amountMinor ||
      updates.fare.currency !== existingTrain.fare.currency);

  if (routeChanged || fareChanged) {
    const legacyTrainIds = [
      trainId,
      new ObjectId(trainId),
    ] as unknown as string[];

    const existingBooking = await bookingCollection.findOne(
      {
        trainId: {
          $in: legacyTrainIds,
        },
      },
      { projection: { _id: 1 } },
    );

    if (existingBooking) {
      return { status: "booking-conflict" };
    }
  }

  const updateFilter: Filter<Train> = {
    _id: trainId,
    operatorId,
  };
  if (updates.capacity !== undefined) {
    updateFilter.confirmedCount = { $lte: updates.capacity };
  }

  const updateResult = await trainCollection.updateOne(updateFilter, {
    $set: {
      ...updates,
      updatedAt: new Date().toISOString(),
    },
  });

  if (!updateResult.acknowledged) {
    throw new Error("Train update was not acknowledged by MongoDB.");
  }

  if (updateResult.matchedCount === 0) {
    const currentTrain = await trainCollection.findOne({
      _id: trainId,
      operatorId,
    });
    if (!currentTrain) {
      return { status: "not-found" };
    }
    if (
      updates.capacity !== undefined &&
      updates.capacity < currentTrain.confirmedCount
    ) {
      return { status: "capacity-conflict" };
    }
    throw new Error("Train update did not match the owned train.");
  }

  const updatedTrain = await trainCollection.findOne({
    _id: trainId,
    operatorId,
  });
  if (!updatedTrain) {
    return { status: "not-found" };
  }

  return { status: "success", train: updatedTrain };
};

const createTrain = async (
  body: unknown,
  creator: TrainCreator,
): Promise<CreateTrainResult> => {
  const validation = validateCreateTrainInput(body);

  if (validation.status !== "valid") {
    return validation;
  }

  const now = new Date().toISOString();
  const train: Train = {
    _id: new ObjectId().toHexString(),
    ...validation.value,
    timezone: "Asia/Dhaka",
    status: "ACTIVE",
    ...(creator.role === "OPERATOR" ? { operatorId: creator.id } : {}),
    capacity: validation.value.capacity,
    confirmedCount: 0,
    createdAt: now,
    updatedAt: now,
  };

  const result = await trainCollection.insertOne(train);
  if (!result.acknowledged) {
    throw new Error("Train creation was not acknowledged by MongoDB.");
  }

  return { status: "success", train };
};

export default {
  loadAllTrains,
  loadMyTrains,
  loadMyTrainDetails,
  loadSearchStations,
  loadSearchTrains,
  loadPublicTrainDetails,
  deleteTrain,
  updateTrain,
  createTrain,
};
