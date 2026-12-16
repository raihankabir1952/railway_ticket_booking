import type { Request, Response } from "express";
import { parsePagination, buildPaginationMeta } from "../../lib/pagination.ts";
import userServices from "./user.service.ts";

const getAllUsers = async (req: Request, res: Response) => {
  const pagination = parsePagination(req.query);

  if (pagination.status === "invalid") {
    res.status(400).json({ error: pagination.message });
    return;
  }

  const { users, total } = await userServices.loadUsersPage(
    pagination.params,
  );

  res.send({
    data: users,
    pagination: buildPaginationMeta(
      pagination.params.page,
      pagination.params.limit,
      total,
    ),
  });
};

const changeUserRole = async (req: Request, res: Response) => {
  const requesterId: unknown = res.locals.adminUserId;

  if (typeof requesterId !== "string") {
    res.status(401).json({ error: "Authentication required" });
    return;
  }

  const requestedRole: unknown = req.body?.role;
  const userId = req.params.id;

  if (typeof userId !== "string") {
    res.status(400).json({ error: "Invalid user ID" });
    return;
  }

  try {
    const result = await userServices.changeUserRole(
      userId,
      requestedRole,
      requesterId,
    );

    switch (result.status) {
      case "success":
        res.status(200).json({ message: "User role updated successfully" });
        return;
      case "invalid-id":
        res.status(400).json({ error: "Invalid user ID" });
        return;
      case "invalid-role":
        res.status(400).json({ error: "Invalid role" });
        return;
      case "self-role-change":
        res.status(403).json({ error: "You cannot change your own role" });
        return;
      case "not-found":
        res.status(404).json({ error: "User not found" });
        return;
      case "database-failure":
        res.status(500).json({ error: "Failed to update user role" });
        return;
    }
  } catch (error: unknown) {
    console.error("Failed to update user role:", error);
    res.status(500).json({ error: "Failed to update user role" });
  }
};

const updateMyProfile = async (req: Request, res: Response) => {
  const userId: unknown = res.locals.sessionUserId;

  if (typeof userId !== "string") {
    res.status(401).json({ error: "Authentication required" });
    return;
  }

  try {
    const result = await userServices.updateOwnProfile(userId, req.body);

    switch (result.status) {
      case "success":
        res.status(200).json({
          message: "Profile updated successfully",
          data: result.profile,
        });
        return;
      case "invalid":
        res.status(400).json({ error: result.message });
        return;
      case "invalid-id":
        res.status(500).json({ error: "Failed to update profile" });
        return;
      case "not-found":
        res.status(404).json({ error: "User not found" });
        return;
      case "database-failure":
        res.status(500).json({ error: "Failed to update profile" });
        return;
    }
  } catch (error: unknown) {
    console.error("Failed to update profile:", error);
    res.status(500).json({ error: "Failed to update profile" });
  }
};

export default {
  getAllUsers,
  changeUserRole,
  updateMyProfile,
};