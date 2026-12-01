import type { Request, Response } from "express"
import stationService from "./station.service.ts"

const getAllStations = async (
    req: Request,
    res: Response
) =>{
    const stations = await stationService.loadAllStations();
    res.send({data: stations})
}

export default {
    getAllStations,
}