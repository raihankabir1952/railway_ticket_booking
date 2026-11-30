
import type { Request, Response } from "express";
import trainServices from "./train.servies.ts";

const getAllTrains = async (
  req: Request,
  res: Response
) => {
  const trains = await trainServices.loadAllTrains();
    res.send({data: trains})
  
};

export default {
  getAllTrains,
};
