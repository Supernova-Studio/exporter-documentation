// --- --- --- --- --- --- --- --- --- --- --- --- --- --- --- --- --- --- --- --- --- --- --- --- --- ---
// MARK: - Date and time

/*
  The export engine only has UTC time zone data, so the footer's last published date is written in UTC.
  Any other time zone is applied in the browser by the inline script next to the date.
*/

const UTC_TIME_ZONE = 'UTC';
const LOCAL_TIME_ZONE = 'local';

// IANA names such as Europe/Stockholm or America/Argentina/Buenos_Aires. Keeps the value safe in an HTML attribute.
const TIME_ZONE_NAME_PATTERN = /^[A-Za-z][A-Za-z0-9_+\-/]*$/;

/* Pulsar can hand over a Date or a date string */
function toDate(date: Date | string): Date {
  return date instanceof Date ? date : new Date(date);
}

/*
  Time zone for the footer's last published date: `UTC`, `local` for each visitor's own time zone, or the
  custom time zone name. An unset setting counts as the viewer's local time, the setting's default.
  An empty or malformed custom name gives `UTC`. Whether the name exists is only known in the browser.
  An empty custom field arrives as the setting's default, placeholder text that never matches a name.
*/
export function getLastPublishedTimeZone(
  timeZoneSetting?: string,
  customTimeZoneSetting?: string,
): string {
  switch (timeZoneSetting) {
    case 'UTC':
      return UTC_TIME_ZONE;
    case 'Custom': {
      const customTimeZone = (customTimeZoneSetting ?? '').trim();
      return TIME_ZONE_NAME_PATTERN.test(customTimeZone)
        ? customTimeZone
        : UTC_TIME_ZONE;
    }
    default:
      return LOCAL_TIME_ZONE;
  }
}

/* Formats a date in UTC with its label, such as "Dec 5, 2026, 14:30 UTC" */
export function getFormattedDateTime(date: Date | string = new Date()): string {
  return toDate(date).toLocaleString('en-US', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    timeZone: UTC_TIME_ZONE,
    timeZoneName: 'short',
  });
}

/* ISO 8601 date for `<time datetime>`, which the footer script reads */
export function getISODateTime(date: Date | string): string {
  return toDate(date).toISOString();
}
