import "dotenv/config";
import { hash } from "bcryptjs";
import { PrismaClient, UserRole } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const name = process.env.OWNER_NAME?.trim();
  const email = process.env.OWNER_EMAIL?.trim().toLowerCase();
  const password = process.env.OWNER_PASSWORD;
  if (!name || !email || !password || password.length < 12) {
    throw new Error(
      "Set OWNER_NAME, OWNER_EMAIL, and OWNER_PASSWORD (minimum 12 characters) before running the seed.",
    );
  }
  const passwordHash = await hash(password, 12);
  await prisma.user.upsert({
    where: { email },
    update: { name, passwordHash, role: UserRole.OWNER, isActive: true },
    create: { name, email, passwordHash, role: UserRole.OWNER, isActive: true },
  });
  console.log(`Owner account ready: ${email}`);
}

main()
  .catch((error) => {
    console.error("Failed to create owner account:", error);
    process.exitCode = 1;
  })
  .finally(async () => prisma.$disconnect());
