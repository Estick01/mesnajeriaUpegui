import "dotenv/config";
import { seedDatabase } from "./seed-core.js";

seedDatabase()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("[seed] failed", error);
    process.exit(1);
  });
