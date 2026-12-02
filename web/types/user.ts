export type UserRole = "PASSENGER" | "OPERATOR" | "ADMIN"

export interface User {
  _id: string
  name: string
  email: string
  emailVerified: boolean
  phoneNumber: string
  role: UserRole
  createdAt: string
  updatedAt: string
}

