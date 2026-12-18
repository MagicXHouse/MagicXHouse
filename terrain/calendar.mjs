// Read the same unauthenticated contribution graph a visitor sees on GitHub.
// Only the day and count are retained. Never publish a partial calendar.
export function parseCalendar(html) {
  const counts = new Map();
  const activity = html.match(
    /id="js-contribution-activity-description"[^>]*>\s*([\d,]+)\s+contributions?\b/i,
  );
  if (!activity) throw new Error("GitHub's contribution total was not found");

  for (const [, attrs, value] of html.matchAll(
    /<tool-tip\b([^>]*)>\s*(No|[\d,]+)\s+contributions?\b/gi,
  )) {
    const id = attrs.match(/\bfor="([^"]+)"/)?.[1];
    if (id) counts.set(id, value === 'No' ? 0 : Number(value.replaceAll(',', '')));
  }

  const days = [];
  for (const [, attrs] of html.matchAll(/<td\b([^>]*\bdata-date="[^"]+"[^>]*)>/g)) {
    const date = attrs.match(/\bdata-date="(\d{4}-\d\d-\d\d)"/)?.[1];
    const count = counts.get(attrs.match(/\bid="([^"]+)"/)?.[1]);
    if (!date || !Number.isSafeInteger(count) || count < 0) throw new Error('Missing day or count');
    days.push({ date, count });
  }
  days.sort((a, b) => a.date.localeCompare(b.date));
  if (
    days.length < 365 ||
    days.length > 373 ||
    days.some((d, i) => i && Date.parse(d.date) - Date.parse(days[i - 1].date) !== 86400000)
  ) {
    throw new Error('Expected a full consecutive contribution calendar');
  }
  const total = Number(activity[1].replaceAll(',', ''));
  if (!total || days.reduce((n, d) => n + d.count, 0) !== total)
    throw new Error('Daily counts disagree with the GitHub total or no activity was returned');

  // Remove only leading empty weeks. Always keep at least 12 weeks of context.
  const firstActive = days.findIndex((day) => day.count > 0);
  const start = Math.min(firstActive, Math.max(days.length - 84, 0));
  const sunday = start - new Date(days[start].date).getUTCDay();
  return days.slice(Math.max(0, sunday));
}

export async function getCalendar() {
  const url = 'https://github.com/users/MagicXHouse/contributions';
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await fetch(url, {
        headers: { 'Accept-Language': 'en-US', 'User-Agent': 'MagicXHouse-profile' },
        signal: AbortSignal.timeout(20000),
      });
      if (!response.ok) throw new Error('Calendar request returned HTTP ' + response.status);
      return parseCalendar(await response.text());
    } catch (error) {
      if (attempt >= 3) throw error;
      await new Promise((resolve) => setTimeout(resolve, attempt * 4000));
    }
  }
}
