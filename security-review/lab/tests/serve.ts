// bun tests/serve.ts before|after   Keeps one version running so you can try the attacks by hand.
import { start } from "../emulator/server.ts";
const V = process.argv[2] ?? "before", port = V === "before" ? 54321 : 54331;
const env = await start({ port, modelPort: port + 5, db: `planpebble_${V}`, appDir: new URL(`../demo-app/${V}`, import.meta.url).pathname, jwtSecret: V === "before" ? "demo-signing-secret-before-rotation" : "demo-signing-secret-after-rotation-1" });
console.log(`export URL=${env.base}\nexport ANON=${env.anonKey}`);
