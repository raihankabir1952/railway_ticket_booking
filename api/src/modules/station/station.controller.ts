
import type { Request, Response } from "express";
import { parsePagination, buildPaginationMeta } from "../../lib/pagination.ts";
import stationService from "./station.service.ts";

const getAllStations = async (_req: Request, res: Response) => {
  const stations = await stationService.loadActiveStations();

  res.send({
    data: stations,
  });
};

const getAllStationsForAdmin = async (req: Request, res: Response) => {
  const pagination = parsePagination(req.query);

  if (pagination.status === "invalid") {
    return res.status(400).send({ message: pagination.message });
  }

  const { stations, total } = await stationService.loadStationsPage(
    pagination.params,
  );

  res.send({
    data: stations,
    pagination: buildPaginationMeta(
      pagination.params.page,
      pagination.params.limit,
      total,
    ),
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
  const stationId = Array.isArray(req.params.id)
    ? (req.params.id[0] ?? "")
    : req.params.id;
  const result = await stationService.updateStation(stationId, req.body);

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
    Array.isArray(req.params.id) ? (req.params.id[0] ?? "") : req.params.id,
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
