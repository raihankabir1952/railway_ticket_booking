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

/** Own-account profile as returned by `PATCH /api/v1/users/me`. */
export interface Profile {
  name: string
  email: string
  phoneNumber: string
  city: string
  address: string
  role: UserRole
  createdAt: string | null
}

export interface ProfileUpdateInput {
  name: string
  phoneNumber: string
  city: string
  address: string
}

