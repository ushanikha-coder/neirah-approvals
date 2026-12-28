
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL!,
});

const prisma = new PrismaClient({ adapter });

async function main() {
  const roles = ["REQUESTER", "APPROVER", "ADMIN"] as const;

  const roleRecords = await Promise.all(
    roles.map((name) =>
      prisma.role.upsert({
        where: { name },
        update: {},
        create: { name },
      })
    )
  );

  const roleMap = Object.fromEntries(
    roleRecords.map((role) => [role.name, role.id])
  );

  const users = [
    {
      fullName: "Maya Requester",
      email: "maya@neirah.test",
      role: "REQUESTER",
    },
    {
      fullName: "David Approver",
      email: "david@neirah.test",
      role: "APPROVER",
    },
    {
      fullName: "Sarah Approver",
      email: "sarah@neirah.test",
      role: "APPROVER",
    },
    {
      fullName: "Admin User",
      email: "admin@neirah.test",
      role: "ADMIN",
    },
  ] as const;

  for (const user of users) {
    await prisma.user.upsert({
      where: { email: user.email },
      update: {
        fullName: user.fullName,
        roleId: roleMap[user.role],
        isActive: true,
      },
      create: {
        fullName: user.fullName,
        email: user.email,
        roleId: roleMap[user.role],
        passwordHash: "NOT_A_REAL_PASSWORD_HASH",
      },
    });
  }

  console.log("Database seed completed successfully.");
  console.log("Created or verified 3 roles and 4 demo users.");
  console.log("Demo records do not have working password credentials.");
}

main()
  .catch((error) => {
    console.error("Database seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
