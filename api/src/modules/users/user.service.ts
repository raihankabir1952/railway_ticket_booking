import { userCollection, type User } from "./user.model.ts";

const loadAllUsers = async (): Promise<User[]> => {
  const users = await userCollection.find().toArray();

  return users;
};

export default {
  loadAllUsers,
};