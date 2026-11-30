import { puzzleUrl, unlockTime, type Leaderboard } from "./aoc.ts";
import { memberName, type LeaderboardEvents } from "./diff.ts";

const MAX_EVENT_LINES = 40;
const STANDINGS_SIZE = 10;

export function escapeSlack(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export function formatDuration(seconds: number): string {
  if (seconds < 60) return `${Math.max(0, Math.floor(seconds))}s`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ${minutes % 60}m`;
  return `${Math.floor(hours / 24)}d ${hours % 24}h`;
}

export function formatLeaderboardEvents(year: number, events: LeaderboardEvents): string | null {
  const lines = [
    ...events.joined.map((j) => `:wave: *${escapeSlack(j.name)}* joined the leaderboard`),
    ...events.stars.map((s) => {
      const elapsed = s.ts - unlockTime(year, s.day).getTime() / 1000;
      const icon = s.part === 2 ? "★" : "☆";
      return `${icon} *${escapeSlack(s.name)}* solved day ${s.day} part ${s.part} (${formatDuration(elapsed)} after unlock)`;
    }),
  ];
  if (lines.length === 0) return null;
  if (lines.length <= MAX_EVENT_LINES) return lines.join("\n");
  return [...lines.slice(0, MAX_EVENT_LINES), `…and ${lines.length - MAX_EVENT_LINES} more`].join("\n");
}

export function formatStandings(board: Leaderboard): string {
  return Object.values(board.members)
    .sort((a, b) => b.local_score - a.local_score || b.stars - a.stars || a.id - b.id)
    .slice(0, STANDINGS_SIZE)
    .map((m, i) => `${i + 1}. *${escapeSlack(memberName(m))}*: ${m.local_score} pts, ${m.stars}★`)
    .join("\n");
}

export function formatUnlock(year: number, day: number, title: string | null, board: Leaderboard | null): string {
  const link = `<${puzzleUrl(year, day)}|${escapeSlack(title ?? `Day ${day}`)}>`;
  const head = `:christmas_tree: *Day ${day} is live:* ${link}`;
  if (!board || Object.keys(board.members).length === 0) return head;
  return `${head}\n\n*Standings*\n${formatStandings(board)}`;
}
