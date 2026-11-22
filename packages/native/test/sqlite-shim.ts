import { createRequire } from "node:module";

// Vite 5 does not recognise the newer `node:sqlite` builtin and tries to
// resolve it as a package. Load it through createRequire so Node handles it.
const require = createRequire(import.meta.url);
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const DatabaseSync = (require("node:sqlite") as any).DatabaseSync as typeof import("node:sqlite").DatabaseSync;
