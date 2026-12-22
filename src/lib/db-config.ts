const DEFAULT_PGLITE_DIR = "./.pgdata";

type EnvMap = Record<string, string | undefined>;

/** Returns whether embedded PGlite storage mode is active for the server runtime. */
export function isPgliteEnabled(env: EnvMap = process.env): boolean {
  return env.USE_PGLITE === "true";
}

/** Returns true when running inside `next build`, where build workers must not open `.pgdata` locks. */
export function isPgliteBuildSkip(env: EnvMap = process.env): boolean {
  return env.NEXT_PHASE === "phase-production-build";
}

/** Resolves the sanitized filesystem path (or `memory://`) for PGlite data persistence. */
export function resolvePgliteDataDir(env: EnvMap = process.env): string {
  const configured = (env.PGLITE_DATA_DIR ?? "").replace(/[\r\n\0]/g, "").trim();
  return configured || DEFAULT_PGLITE_DIR;
}
