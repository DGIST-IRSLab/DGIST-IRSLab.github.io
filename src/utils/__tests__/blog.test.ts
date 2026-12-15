import { describe, expect, it } from 'vitest';
import { resolveBlogAuthors } from '../blogAuthors';
import { formatNavigationTarget, parseAppRoute } from '../blogRouting';

describe('resolveBlogAuthors', () => {
  it('matches people.ts members by id, case-insensitive English name, and Korean nameKr while keeping external authors unbolded', () => {
    const resolved = resolveBlogAuthors([
      'seungeun-kang',
      '최재호',
      'jaehyeon kim',
      'External Collaborator',
    ]);

    expect(resolved).toEqual([
      {
        raw: 'seungeun-kang',
        displayName: 'Seungeun Kang',
        isLabMember: true,
        personId: 'seungeun-kang',
      },
      {
        raw: '최재호',
        displayName: 'Jae-Ho Choi',
        isLabMember: true,
        personId: 'jaeho-choi',
      },
      {
        raw: 'jaehyeon kim',
        displayName: 'Jaehyeon Kim',
        isLabMember: true,
        personId: 'jaehyeon-kim',
      },
      {
        raw: 'External Collaborator',
        displayName: 'External Collaborator',
        isLabMember: false,
      },
    ]);
  });
});

describe('blogRouting', () => {
  it('parses hash routes and direct clean /blog/<slug> paths across root and non-root baseUrl', () => {
    expect(parseAppRoute('/', '#blog', '/')).toEqual({
      page: 'blog',
      blogSlug: null,
    });
    expect(parseAppRoute('/', '#blog/mmwave-penetration', '/')).toEqual({
      page: 'blog',
      blogSlug: 'mmwave-penetration',
    });
    expect(parseAppRoute('/blog/mmwave-penetration/', '', '/')).toEqual({
      page: 'blog',
      blogSlug: 'mmwave-penetration',
    });
    expect(parseAppRoute('/blog', '', '/')).toEqual({
      page: 'blog',
      blogSlug: null,
    });
    expect(
      parseAppRoute(
        '/lab-homepage/blog/mmwave-penetration',
        '',
        '/lab-homepage/'
      )
    ).toEqual({
      page: 'blog',
      blogSlug: 'mmwave-penetration',
    });
    // Explicit hash wins when navigating away from a clean /blog/<slug> URL
    expect(
      parseAppRoute('/blog/mmwave-penetration', '#publications', '/')
    ).toEqual({
      page: 'publications',
      blogSlug: null,
    });
  });

  it('normalizes pathname back to baseUrl when navigating away from /blog/<slug>', () => {
    const fromCleanPostToPubs = formatNavigationTarget(
      'publications',
      '/',
      undefined,
      '/blog/mmwave-penetration'
    );
    expect(fromCleanPostToPubs).toEqual({
      page: 'publications',
      blogSlug: null,
      url: '/#publications',
      shouldReplacePathname: true,
    });

    const fromRootToPost = formatNavigationTarget(
      'blog/mmwave-penetration',
      '/',
      undefined,
      '/'
    );
    expect(fromRootToPost).toEqual({
      page: 'blog',
      blogSlug: 'mmwave-penetration',
      url: '/#blog/mmwave-penetration',
      shouldReplacePathname: false,
    });
  });
});
