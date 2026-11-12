import { NextResponse, type NextRequest } from 'next/server';
import { updateSession } from '@/utils/supabase/middleware';
import { resolvePrompt } from '@/lib/prompts';
import { validateUsername } from '@/utils/validation';

export async function proxy(request: NextRequest) {
  const promptPath = getPromptPath(request.nextUrl);
  if (promptPath) return NextResponse.rewrite(new URL(promptPath, request.url));

  return await updateSession(request);
}

function getPromptPath({ pathname, searchParams }: URL) {
  const prompt = resolvePrompt(searchParams.get('q'));
  if (!prompt || !validateUsername(pathname.slice(1)).valid) return null;
  return `${pathname}/q/${prompt.id}`;
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * Feel free to modify this pattern to include more paths.
     */
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};
