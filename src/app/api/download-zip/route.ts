import { readFile, stat } from "node:fs/promises";
import path from "node:path";

export const dynamic = "force-dynamic";

export async function GET() {
  const zipPath = path.join(process.cwd(), "public", "downloads", "bulkbridge-source.zip");
  try {
    const info = await stat(zipPath);
    const buffer = await readFile(zipPath);
    return new Response(buffer, {
      status: 200,
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": 'attachment; filename="bulkbridge-source.zip"',
        "Content-Length": String(info.size),
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return Response.json(
      { success: false, error: "Source archive not found. Build the ZIP package first." },
      { status: 404 }
    );
  }
}
