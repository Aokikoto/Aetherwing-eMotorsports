import calendar from '../data/iracing-special-events-2027.json' with { type: 'json' };
import { slugify } from './schedule-events.mjs';

const dateLabel = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
});

export const iracingSpecialEvents = calendar.map(({ startDate, endDate, name, venue, classes, format }) => {
  const start = dateLabel.format(new Date(startDate));
  const end = startDate.slice(0, 7) === endDate.slice(0, 7)
    ? `–${Number(endDate.slice(-2))}`
    : ` – ${dateLabel.format(new Date(endDate))}`;

  return {
    league: 'iracing',
    leagueName: 'iRacing Events',
    routeId: `iracing-2027-${slugify(name)}`,
    status: 'Special Event',
    title: name,
    track: venue,
    date: startDate,
    endDate,
    displayDate: `${start}${end}`,
    time: 'Event Window',
    classes,
    format,
    organizerUrl: 'https://www.iracing.com/special-events/',
  };
});
