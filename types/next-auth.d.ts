import "next-auth";
import type { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface User {
    role?: "OWNER" | "ADMIN" | "STAFF";
  }
  interface Session {
    user: {
      id: string;
      role: "OWNER" | "ADMIN" | "STAFF";
      isActive?: boolean;
    } & DefaultSession["user"];
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    userId?: string;
    role?: "OWNER" | "ADMIN" | "STAFF";
    isActive?: boolean;
  }
}
