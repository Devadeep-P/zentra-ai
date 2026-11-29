import { ensureSeeded } from "../src/lib/seed-data";
import { prisma } from "../src/lib/prisma";

async function main() {
  const result = await ensureSeeded(true);
  console.log("Seed completed:", result);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
