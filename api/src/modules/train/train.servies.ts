
import type { Train } from "./train.model.ts";

const fakeTrains: Train[] = [
  {
    _id: "674a1001a1b2c3d4e5f60001",
    name: "Subarna Express",
    number: "701",
    origin: "Dhaka",
    destination: "Chattogram",
    departureTime: "07:00",
    arrivalTime: "12:20",
    timezone: "Asia/Dhaka",
    fare: {
      amountMinor: 47000,
      currency: "BDT",
    },
    capacity: 100,
    confirmedCount: 35,
    createdAt: "2026-11-30T10:00:00.000Z",
    updatedAt: "2026-11-30T10:00:00.000Z",
  },
  {
    _id: "674a1001a1b2c3d4e5f60002",
    name: "Ekota Express",
    number: "705",
    origin: "Dhaka",
    destination: "Dinajpur",
    departureTime: "10:15",
    arrivalTime: "20:30",
    timezone: "Asia/Dhaka",
    fare: {
      amountMinor: 60000,
      currency: "BDT",
    },
    capacity: 100,
    confirmedCount: 48,
    createdAt: "2026-11-30T10:00:00.000Z",
    updatedAt: "2026-11-30T10:00:00.000Z",
  },
  {
    _id: "674a1001a1b2c3d4e5f60003",
    name: "Parabat Express",
    number: "709",
    origin: "Dhaka",
    destination: "Sylhet",
    departureTime: "06:30",
    arrivalTime: "13:00",
    timezone: "Asia/Dhaka",
    fare: {
      amountMinor: 42500,
      currency: "BDT",
    },
    capacity: 100,
    confirmedCount: 62,
    createdAt: "2026-11-30T10:00:00.000Z",
    updatedAt: "2026-11-30T10:00:00.000Z",
  },
];

const loadAllTrains = async (): Promise<Train[]> => {
  return fakeTrains;
};

export default {
  loadAllTrains,
};
