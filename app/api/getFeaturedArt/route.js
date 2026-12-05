import { withMediaUrls } from '@/lib/media';
import { PUBLIC_ORDER } from '@/lib/order';
import prisma from '@/api/prismaClient';
export const dynamic = 'force-dynamic';

// Artworks chosen in the admin for the landing page slideshow and the home page.
//   { landing: Art[] (in landingOrder), home: Art | null }
// Falls back to the first paintings so the pages never end up empty.
export async function GET() {
  try {
    let landing = await prisma.art.findMany({
      where: { landingOrder: { not: null } },
      orderBy: [{ landingOrder: 'asc' }, ...PUBLIC_ORDER],
    });
    if (landing.length === 0) {
      landing = await prisma.art.findMany({ where: { type: 'paintings' }, orderBy: PUBLIC_ORDER, take: 7 });
    }

    const home =
      (await prisma.art.findFirst({ where: { featuredHome: true }, orderBy: { updatedAt: 'desc' } })) ??
      landing[0] ??
      (await prisma.art.findFirst({ orderBy: PUBLIC_ORDER }));

    return Response.json({
      landing: landing.map(withMediaUrls),
      home: home ? withMediaUrls(home) : null,
    });
  } catch (error) {
    console.error('Failed to fetch featured art:', error);
    return Response.json({ message: 'Failed to fetch featured artworks' }, { status: 500 });
  }
}
