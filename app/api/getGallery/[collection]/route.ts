import prisma from "@/api/prismaClient";
import { getCollection } from "@/lib/collections";
import { withMediaUrls } from "@/lib/media";
import { PUBLIC_ORDER } from "@/lib/order";

export const dynamic = "force-dynamic";

// Public list of one of the smaller categories (key = the admin collection key), for the contents page.
// The older categories keep their own getAll* routes.
const GALLERY_KEYS = [
  "logos", "master-heads", "calligraphy", "portraits", "crest-designs", "textiles", "photographs", "tahera-arts",
] as const;

export async function GET(_req: Request, { params }: { params: { collection: string } }) {
  const c = (GALLERY_KEYS as readonly string[]).includes(params.collection) ? getCollection(params.collection) : undefined;
  if (!c) return Response.json({ message: "Unknown category" }, { status: 404 });
  try {
    const items = await (prisma as any)[c.model].findMany({ where: c.where ?? {}, orderBy: PUBLIC_ORDER });
    return Response.json(items.map(withMediaUrls));
  } catch (error) {
    console.error(`Failed to fetch ${c.key}:`, error);
    return Response.json({ message: `Failed to fetch ${c.label}` }, { status: 500 });
  }
}
