import { withMediaUrls } from '@/lib/media';
import { PUBLIC_ORDER } from '@/lib/order';
import prisma from '@/api/prismaClient';
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const bookCovers = await prisma.bookCover.findMany({ orderBy: PUBLIC_ORDER });
    return new Response(JSON.stringify(bookCovers.map(withMediaUrls)), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
      },
    });
  } catch (error) {
    console.error('Failed to fetch arts:', error);
    return new Response(JSON.stringify({ message: 'Failed to fetch book covers' }), {
      status: 500,
      headers: {
        'Content-Type': 'application/json',
      },
    });
  }
}