import type { Metadata } from 'next';
import { cache } from 'react';
import { createClient } from '@supabase/supabase-js';
import { PublicProfile } from '@/components/public-profile/public-profile';
import { APP_URL } from '@/configs';
import { resolvePrompt } from '@/lib/prompts';

type Props = {
  params: Promise<{ username: string; promptId?: string }>;
};

export const revalidate = 60;

export function generateStaticParams() {
  return [];
}

const fetchProfileData = cache(async (username: string) => {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );

  try {
    const { data, error } = await supabase
      .from('profiles')
      .select(`
        username,
        display_name,
        avatar_url,
        bio,
        user_id,
        total_whisprs,
        display_social_links,
        allow_anonymous,
        show_question_types,
        selected_theme,
        selected_background,
        is_indexable
      `)
      .eq('username', username)
      .single();
    
    if (error || !data) {
      return null;
    }
    
    let socialLinks = [];
    if (data.display_social_links) {
      const { data: links, error: linksError } = await supabase
        .from('social_links')
        .select('*')
        .eq('user_id', data.user_id)
        .order('display_order', { ascending: true });
      
      if (!linksError && links) {
        socialLinks = links;
      }
    }
    
    return {
      username: data.username,
      displayName: data.display_name,
      avatarUrl: data.avatar_url,
      bio: data.bio,
      totalWhisprs: data.total_whisprs || 0,
      displaySocialLinks: data.display_social_links,
      socialLinks,
      allowAnonymous: data.allow_anonymous,
      showQuestionTypes: data.show_question_types,
      selectedTheme: data.selected_theme,
      selectedBackground: data.selected_background,
      isIndexable: data.is_indexable ?? true,
    };
  } catch (error) {
    console.error('Error fetching profile data:', error);
    return null;
  }
});

type ProfileData = NonNullable<Awaited<ReturnType<typeof fetchProfileData>>>;

function isIndexableProfile(profile: ProfileData, username: string): boolean {
  const hasContent =
    Boolean(profile.bio?.trim()) ||
    Boolean(profile.displayName && profile.displayName.trim().toLowerCase() !== username.toLowerCase()) ||
    Boolean(profile.displaySocialLinks && profile.socialLinks?.length);
  return (profile.isIndexable ?? true) && hasContent;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { username } = await params;
  const profile = await fetchProfileData(username);

  if (!profile) {
    return {
      title: 'Profile Not Found',
      description: 'The requested profile does not exist on Whispr',
      robots: {
        index: false,
        follow: false,
      },
    };
  }

  const displayName = profile.displayName || username;
  const description = profile.bio 
    ? `${profile.bio} | Send ${displayName} anonymous messages, questions, and honest feedback on Whispr.`
    : `Send ${displayName} anonymous messages and honest feedback. Ask questions, share confessions, and get real with ${displayName} on Whispr.`;
  
  const title = `${displayName} (@${username}) - Send Anonymous Messages | Whispr`;

  const isIndexable = isIndexableProfile(profile, username);

  return {
    title,
    description,
    robots: { index: isIndexable, follow: true },
    keywords: [
      `${username}`,
      `${displayName}`,
      'anonymous messages',
      'send message',
      'anonymous feedback',
      'ask me anything',
      'confessions',
      'honest feedback',
    ],
    openGraph: {
      title,
      description,
      type: 'profile',
      url: `/${username}`,
      siteName: 'Whispr',
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
    },
    alternates: {
      canonical: `/${username}`,
    },
    other: {
      'profile:username': username,
      'profile:first_name': displayName,
    },
  };
}

export default async function Page({ params }: Props) {
  const { username, promptId } = await params;
  const prompt = resolvePrompt(promptId);
  const profile = await fetchProfileData(username);

  const jsonLd =
    profile && isIndexableProfile(profile, username)
      ? {
          '@context': 'https://schema.org',
          '@type': 'ProfilePage',
          mainEntity: {
            '@type': 'Person',
            name: profile.displayName || username,
            alternateName: username,
            ...(profile.bio ? { description: profile.bio } : {}),
            ...(profile.avatarUrl ? { image: profile.avatarUrl } : {}),
            url: `${APP_URL}/${username}`,
          },
        }
      : null;

  return (
    <>
      {jsonLd && (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />
      )}
      <PublicProfile initialProfile={profile} username={username} prompt={prompt} />
    </>
  );
}
