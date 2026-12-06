
import type { Request, Response } from "express";
import stationService from "./station.service.ts";

const getAllStations = async (_req: Request, res: Response) => {
  const stations = await stationService.loadActiveStations();

  res.send({
    data: stations,
  });
};

const getAllStationsForAdmin = async (_req: Request, res: Response) => {
  const stations = await stationService.loadAllStations();

  res.send({
    data: stations,
  });
};

const createStation = async (req: Request, res: Response) => {
  const result = await stationService.createStation(req.body);

  if (result.status === "invalid-input") {
    return res.status(400).send({ message: result.message });
  }

  if (result.status === "duplicate-name") {
    return res.status(409).send({ message: "Station name already exists." });
  }

  if (result.status === "duplicate-code") {
    return res.status(409).send({ message: "Station code already exists." });
  }

  return res.status(201).send({
    message: "Station created successfully.",
    data: result.station,
  });
};

const updateStation = async (req: Request, res: Response) => {
  const result = await stationService.updateStation(req.params.id, req.body);

  if (result.status === "invalid-id") {
    return res.status(400).send({ message: "Invalid station ID." });
  }

  if (result.status === "not-found") {
    return res.status(404).send({ message: "Station not found." });
  }

  if (result.status === "invalid-input") {
    return res.status(400).send({ message: result.message });
  }

  if (result.status === "duplicate-name") {
    return res.status(409).send({ message: "Station name already exists." });
  }

  if (result.status === "duplicate-code") {
    return res.status(409).send({ message: "Station code already exists." });
  }

  return res.send({
    message: "Station updated successfully.",
    data: result.station,
  });
};

const updateStationStatus = async (req: Request, res: Response) => {
  const { isActive } = req.body;

  if (typeof isActive !== "boolean") {
    return res.status(400).send({
      message: "isActive must be a boolean.",
    });
  }

  const station = await stationService.updateStationStatus(
    req.params.id,
    isActive,
  );

  if (!station) {
    return res.status(404).send({
      message: "Station not found or invalid station ID.",
    });
  }

  return res.send({
    message: `Station ${isActive ? "activated" : "deactivated"} successfully.`,
    data: station,
  });
};

export default {
  getAllStations,
  getAllStationsForAdmin,
  createStation,
  updateStation,
  updateStationStatus,
};
