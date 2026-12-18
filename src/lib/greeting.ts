/** The part of the day, for the greeting in the page header (presentational only). */
export type DayPart = 'morning' | 'afternoon' | 'evening' | 'night';

export type Greeting = {
  part: DayPart;
  text: string;
  /** The same greeting in Japanese, shown small next to it. */
  japanese: string;
};

const greetings: Record<DayPart, Omit<Greeting, 'part'>> = {
  morning: { text: 'Good morning', japanese: 'おはよう' },
  afternoon: { text: 'Good afternoon', japanese: 'こんにちは' },
  evening: { text: 'Good evening', japanese: 'こんばんは' },
  night: { text: 'Good night', japanese: 'おやすみ' }
};

/** Morning from 05:00, afternoon from 12:00, evening from 18:00, night from 23:00. */
export const dayPart = (hour: number): DayPart => {
  if (hour >= 5 && hour < 12) {
    return 'morning';
  }
  if (hour >= 12 && hour < 18) {
    return 'afternoon';
  }
  if (hour >= 18 && hour < 23) {
    return 'evening';
  }
  return 'night';
};

export const greetingFor = (date: Date): Greeting => {
  const part = dayPart(date.getHours());
  return { part, ...greetings[part] };
};

/** True between 06:00 and 18:00 in the given time zone (sun or moon next to a clock). */
export const isDaytime = (date: Date, timeZone: string): boolean => {
  const hour = Number(new Intl.DateTimeFormat('en-GB', { hour: '2-digit', hour12: false, timeZone }).format(date)) % 24;
  return hour >= 6 && hour < 18;
};
