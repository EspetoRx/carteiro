import type {
  ConsoleEntry,
  GitLogLevel,
  GitOutputEntry,
} from "../../../types/developer-tools/developerTools";
import { GIT_LOG_LEVELS } from "./presets";

export function filterConsoleEntries(entries: ConsoleEntry[], filter: string) {
  const query = filter.trim().toLocaleLowerCase();
  if (!query) return entries;
  return entries.filter(entry =>
    `${entry.requestName} ${entry.message}`.toLocaleLowerCase().includes(query),
  );
}

export function filterGitEntries(
  entries: GitOutputEntry[],
  filter: string,
  level: GitLogLevel,
) {
  if (level === "off") return [];
  const terms = filter.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
  const minimumLevel = GIT_LOG_LEVELS.indexOf(level);
  return entries.filter(entry => {
    if (GIT_LOG_LEVELS.indexOf(entry.level) < minimumLevel) return false;
    const searchable = `${entry.level} ${entry.command} ${entry.message}`.toLocaleLowerCase();
    return terms.every(term => searchable.includes(term));
  });
}

export function formatRuntime(totalSeconds: number): string {
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return [
    days > 0 ? `${days}d` : "",
    hours > 0 || days > 0 ? `${hours}h` : "",
    minutes > 0 || hours > 0 || days > 0 ? `${minutes}m` : "",
    `${seconds}s`,
  ].filter(Boolean).join(" ");
}
