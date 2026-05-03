import { Jieba } from "@node-rs/jieba";
import { dict } from "@node-rs/jieba/dict";

const jieba = Jieba.withDict(dict);
const ASCII_TOKEN_PATTERN = /[\p{L}\p{N}._%+-@]+/gu;

export function tokenizeMailSearchText(value: string): string[] {
  const candidates = [
    ...jieba.cutForSearch(value, true),
    ...value.matchAll(ASCII_TOKEN_PATTERN).map((match) => match[0]),
  ];
  const seen = new Set<string>();

  return candidates.flatMap((candidate) => {
    const token = candidate.trim().toLowerCase();

    if (!(token && !seen.has(token))) {
      return [];
    }

    seen.add(token);
    return [token];
  });
}

export function buildMailSearchText(parts: string[]): string {
  return tokenizeMailSearchText(parts.join(" ")).join(" ");
}

export function buildMailSearchQuery(query: string): string {
  return tokenizeMailSearchText(query)
    .map((token) => `"${token.replaceAll('"', '""')}"`)
    .join(" OR ");
}
