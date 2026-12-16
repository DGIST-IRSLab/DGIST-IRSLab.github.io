import { describe, expect, it } from 'vitest';
import { trackPageView } from '../analytics';
import { assetUrl } from '../asset';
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
        photo: '/images/teampic/standard/student_KSE2.jpg',
        roleTitle: 'Integrated M.S./Ph.D. Student',
        isPI: false,
      },
      {
        raw: '최재호',
        displayName: 'Jae-Ho Choi',
        isLabMember: true,
        personId: 'jaeho-choi',
        photo: '/images/teampic/standard/member_jaeho.jpg',
        roleTitle: 'Assistant Professor',
        isPI: true,
      },
      {
        raw: 'jaehyeon kim',
        displayName: 'Jaehyeon Kim',
        isLabMember: true,
        personId: 'jaehyeon-kim',
        photo: '/images/teampic/standard/student_jaehyun.jpg',
        roleTitle: 'Integrated M.S./Ph.D. Student',
        isPI: false,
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
  it('parses canonical #notes / /notes/<slug> routes as well as legacy #blog / /blog/<slug> aliases', () => {
    expect(parseAppRoute('/', '#notes', '/')).toEqual({
      page: 'notes',
      blogSlug: null,
    });
    expect(parseAppRoute('/', '#notes/mmwave-penetration', '/')).toEqual({
      page: 'notes',
      blogSlug: 'mmwave-penetration',
    });
    expect(parseAppRoute('/', '#blog/mmwave-penetration', '/')).toEqual({
      page: 'notes',
      blogSlug: 'mmwave-penetration',
    });
    expect(parseAppRoute('/notes/mmwave-penetration/', '', '/')).toEqual({
      page: 'notes',
      blogSlug: 'mmwave-penetration',
    });
    expect(parseAppRoute('/blog', '', '/')).toEqual({
      page: 'notes',
      blogSlug: null,
    });
    expect(
      parseAppRoute(
        '/lab-homepage/notes/mmwave-penetration',
        '',
        '/lab-homepage/'
      )
    ).toEqual({
      page: 'notes',
      blogSlug: 'mmwave-penetration',
    });
    expect(
      parseAppRoute('/notes/mmwave-penetration', '#publications', '/')
    ).toEqual({
      page: 'publications',
      blogSlug: null,
    });
  });

  it('normalizes pathname back to baseUrl when navigating away from /notes/<slug>', () => {
    const fromCleanPostToPubs = formatNavigationTarget(
      'publications',
      '/',
      undefined,
      '/notes/mmwave-penetration'
    );
    expect(fromCleanPostToPubs).toEqual({
      page: 'publications',
      blogSlug: null,
      url: '/#publications',
      shouldReplacePathname: true,
    });

    const fromRootToPost = formatNavigationTarget(
      'notes/mmwave-penetration',
      '/',
      undefined,
      '/'
    );
    expect(fromRootToPost).toEqual({
      page: 'notes',
      blogSlug: 'mmwave-penetration',
      url: '/#notes/mmwave-penetration',
      shouldReplacePathname: false,
    });
  });

  it('does not double-prefix baseUrl in assetUrl when path already begins with baseUrl', () => {
    expect(
      assetUrl('/lab/blog-assets/rf-test/after.svg', '/lab/')
    ).toBe('/lab/blog-assets/rf-test/after.svg');
    expect(assetUrl('/images/logo.png', '/lab/')).toBe('/lab/images/logo.png');
  });

  it('updates document.title for blog index and blog/<slug> routes in trackPageView', () => {
    const prevWindow = globalThis.window;
    const prevDocument = globalThis.document;
    const mockDoc = { title: '' } as Document;
    const mockWin = {
      location: { hostname: 'localhost', search: '', origin: 'http://localhost' },
    } as unknown as Window & typeof globalThis;
    globalThis.window = mockWin;
    globalThis.document = mockDoc;

    try {
      trackPageView('notes');
      expect(mockDoc.title).toBe('IRS Research Notes — IRS Lab @ DGIST');

      trackPageView('notes/unknown-post');
      expect(mockDoc.title).toBe('IRS Research Notes — IRS Lab @ DGIST');
    } finally {
      globalThis.window = prevWindow;
      globalThis.document = prevDocument;
    }
  });
});
