import { withMediaUrls } from '@/lib/media';
import { PUBLIC_ORDER } from '@/lib/order';
import prisma from '@/api/prismaClient';
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const posters = await prisma.poster.findMany({ orderBy: PUBLIC_ORDER });
    return new Response(JSON.stringify(posters.map(withMediaUrls)), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
      },
    });
  } catch (error) {
    console.error('Failed to fetch arts:', error);
    return new Response(JSON.stringify({ message: 'Failed to fetch posters' }), {
      status: 500,
      headers: {
        'Content-Type': 'application/json',
      },
    });
  }
}