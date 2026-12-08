import type { CollectionEntry } from 'astro:content';

export const projects = [
  { id: 'moha', name: '모하' },
  { id: 'leaflog', name: '잎로그' },
  { id: 'whereToFit', name: '운동갈지도' },
] as const;

export const typeNames: Record<string, string> = {
  'technical-decision': '의사결정기록',
  troubleshooting: '트러블슈팅',
  improvement: '개선',
  'technical-notes': '기술노트',
  general: '일반',
};

export function projectName(id: string | null): string {
  return projects.find((project) => project.id === id)?.name ?? '자유';
}

export function postDate(post: CollectionEntry<'blog'>): Date | undefined {
  return post.data.publishedDate ?? post.data.discussionEndedAt ?? post.data.draftDate ?? undefined;
}

// publishedDate에 시각이 들어가면서, UTC로 빌드되는 배포 환경에서도 한국 날짜로 표시되도록 시간대를 고정
export function formatDate(date: Date | undefined): string {
  return date ? new Intl.DateTimeFormat('ko-KR', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'Asia/Seoul' }).format(date) : '';
}

export function sortedPosts(posts: CollectionEntry<'blog'>[]): CollectionEntry<'blog'>[] {
  return [...posts].sort((a, b) => (postDate(b)?.getTime() ?? 0) - (postDate(a)?.getTime() ?? 0));
}

export function postUrl(post: CollectionEntry<'blog'>): string {
  return `/blog/${post.id}/`;
}
