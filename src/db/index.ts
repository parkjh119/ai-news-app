import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";

import * as schema from "./schema";

// 서버에서만 import한다.
export const db = drizzle(neon(process.env.DATABASE_URL!), { schema });
