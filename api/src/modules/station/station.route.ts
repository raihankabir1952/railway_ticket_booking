import { Router } from "express";
import stationController from "./station.controller.ts";


export const stationRouter = Router()

stationRouter.get('/', stationController.getAllStations)