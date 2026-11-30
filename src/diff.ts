import type { Leaderboard, Member } from "./aoc.ts";

export interface StarEvent {
  memberId: number;
  name: string;
  day: number;
  part: number;
  ts: number;
}

export interface JoinEvent {
  memberId: number;
  name: string;
}

export interface LeaderboardEvents {
  joined: JoinEvent[];
  stars: StarEvent[];
}

export function memberName(m: Member): string {
  return m.name ?? `anonymous user #${m.id}`;
}

export function diffLeaderboards(prev: Leaderboard | null, next: Leaderboard): LeaderboardEvents {
  // First run only records a baseline, so a fresh deploy does not replay the whole board.
  if (!prev) return { joined: [], stars: [] };

  const joined: JoinEvent[] = [];
  const stars: StarEvent[] = [];
  for (const [id, m] of Object.entries(next.members)) {
    const before = prev.members[id];
    if (!before) joined.push({ memberId: m.id, name: memberName(m) });
    for (const [day, parts] of Object.entries(m.completion_day_level)) {
      for (const [part, info] of Object.entries(parts)) {
        if (before?.completion_day_level[day]?.[part]) continue;
        stars.push({ memberId: m.id, name: memberName(m), day: Number(day), part: Number(part), ts: info.get_star_ts });
      }
    }
  }
  stars.sort((a, b) => a.ts - b.ts || a.memberId - b.memberId);
  return { joined, stars };
}
