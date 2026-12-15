import {
  alumni,
  graduateStudents,
  postdocs,
  professor,
  undergraduateResearchers,
} from '../data/people';
import type { Person, ResolvedBlogAuthor } from '../types';

const allMembers: Person[] = [
  professor,
  ...postdocs,
  ...graduateStudents,
  ...undergraduateResearchers,
  ...alumni,
];

const lookupMap = new Map<string, Person>();
for (const member of allMembers) {
  lookupMap.set(member.id.toLowerCase(), member);
  lookupMap.set(member.name.toLowerCase(), member);
  if (member.nameKr) {
    lookupMap.set(member.nameKr.trim().toLowerCase(), member);
  }
}

export function resolveBlogAuthors(authors: string[]): ResolvedBlogAuthor[] {
  return authors
    .map((raw) => raw.trim())
    .filter(Boolean)
    .map((raw) => {
      const matched = lookupMap.get(raw.toLowerCase());
      if (matched) {
        return {
          raw,
          displayName: matched.name,
          isLabMember: true,
          personId: matched.id,
          photo: matched.photo,
          roleTitle: matched.title,
          isPI: matched.id === 'jaeho-choi' || matched.role === 'Professor',
        };
      }
      return {
        raw,
        displayName: raw,
        isLabMember: false,
      };
    });
}
