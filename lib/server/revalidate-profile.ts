'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { ALL_PROMPTS } from '@/lib/prompts'
import { USERNAME_PATTERN } from '@/utils/validation'

const usernamesSchema = z.array(z.string().regex(USERNAME_PATTERN)).min(1).max(2)

export async function revalidateProfilePages(usernames: string[]) {
  const parsed = usernamesSchema.safeParse(usernames)
  if (!parsed.success) return

  for (const username of parsed.data) {
    revalidatePath(`/${username}`)
    for (const prompt of ALL_PROMPTS) revalidatePath(`/${username}/q/${prompt.id}`)
  }
}
