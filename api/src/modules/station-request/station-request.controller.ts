
import type { Request, Response } from "express";
import { parsePagination, buildPaginationMeta } from "../../lib/pagination.ts";
import stationRequestService from "./station-request.service.ts";

const createStationRequest = async (req: Request, res: Response) => {
    const operatorId = res.locals.operatorUserId;

    const result = await stationRequestService.createStationRequest(
        req.body,
        operatorId,
    );

    if (result.status === "invalid-input") {
        return res.status(400).send({ message: result.message });
    }

    if (result.status === "duplicate-name") {
        return res.status(409).send({
            message: "Station name already exists or has a pending request.",
        });
    }

    if (result.status === "duplicate-code") {
        return res.status(409).send({
            message: "Station code already exists or has a pending request.",
        });
    }

    if (result.status === "duplicate-request") {
        return res.status(409).send({
            message: "Station request already exists.",
        });
    }

    return res.status(201).send({
        message: "Station request submitted successfully.",
        data: result.request,
    });
};

const getAllStationRequests = async (req: Request, res: Response) => {
    const pagination = parsePagination(req.query);

    if (pagination.status === "invalid") {
        return res.status(400).send({ message: pagination.message });
    }

    const { requests, total } =
        await stationRequestService.loadStationRequestsPage(
            pagination.params,
        );

    return res.send({
        data: requests,
        pagination: buildPaginationMeta(
            pagination.params.page,
            pagination.params.limit,
            total,
        ),
    });
};


const approveStationRequest = async (req: Request, res: Response) => {
    const adminId = res.locals.adminUserId;

    const requestId = req.params.id;

    if (typeof requestId !== "string") {
        return res.status(400).send({
            message: "Invalid station request ID.",
        });
    }

    const result = await stationRequestService.approveStationRequest(
        requestId,
        adminId,
    );

    if (result.status === "invalid-id") {
        return res.status(400).send({ message: "Invalid station request ID." });
    }

    if (result.status === "not-found") {
        return res.status(404).send({ message: "Station request not found." });
    }

    if (result.status === "already-reviewed") {
        return res.status(409).send({
            message: "This station request has already been reviewed.",
        });
    }

    if (result.status === "duplicate-name") {
        return res.status(409).send({
            message: "Station name already exists.",
        });
    }

    if (result.status === "duplicate-code") {
        return res.status(409).send({
            message: "Station code already exists.",
        });
    }

    return res.send({
        message: "Station request approved successfully.",
        data: result.request,
    });
};

const rejectStationRequest = async (req: Request, res: Response) => {
    const adminId = res.locals.adminUserId;

    const requestId = req.params.id;

    if (typeof requestId !== "string") {
        return res.status(400).send({
            message: "Invalid station request ID.",
        });
    }

    const result = await stationRequestService.rejectStationRequest(
        requestId,
        adminId,
    );

    if (result.status === "invalid-id") {
        return res.status(400).send({ message: "Invalid station request ID." });
    }

    if (result.status === "not-found") {
        return res.status(404).send({ message: "Station request not found." });
    }

    if (result.status === "already-reviewed") {
        return res.status(409).send({
            message: "This station request has already been reviewed.",
        });
    }
    if (result.status !== "success") {
        return res.status(500).send({
            message: "Unable to reject station request.",
        });
    }

    return res.send({
        message: "Station request rejected successfully.",
        data: result.request,
    });
};


export default {
    createStationRequest,
    getAllStationRequests,
    approveStationRequest,
    rejectStationRequest,
};
