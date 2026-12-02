import type { Request, Response } from "express";
import userServices from "./user.service.ts";

const getAllUsers = async (req: Request, res: Response) => {
  const users = await userServices.loadAllUsers();

  res.send({
    data: users,
  });
};

export default {
  getAllUsers,
};