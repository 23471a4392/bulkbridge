import { readFile, stat } from "node:fs/promises";
import path from "node:path";

export const dynamic = "force-dynamic";

export async function GET() {
  const zipPath = path.resolve(process.cwd(), "public", "downloads", "bulkbridge-source.zip");
  try {
    const info = await stat(zipPath);
    if (!info.isFile()) {
      return Response.json(
        { success: false, error: "Source archive is unavailable." },
        { status: 404 }
      );
    }
    const buffer = await readFile(zipPath);
    return new Response(buffer, {
      status: 200,
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": 'attachment; filename="bulkbridge-source.zip"',
        "Content-Length": String(info.size),
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    const code = error && typeof error === "object" && "code" in error ? error.code : undefined;
    if (code === "ENOENT") {
      return Response.json(
        { success: false, error: "Source archive not found. Build the ZIP package first." },
        { status: 404 }
      );
    }
    console.error("[download-zip-error]", error);
    return Response.json(
      { success: false, error: "Unable to read source archive." },
      { status: 500 }
    );
  }
}
