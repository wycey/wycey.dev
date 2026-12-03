const TIME_ZONE = "Asia/Tokyo";
const LOCALE = "ja-JP";
const JST_OFFSET = "+09:00";
const DATE_ONLY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const dateFormatter = new Intl.DateTimeFormat(LOCALE, {
  timeZone: TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const monthDayFormatter = new Intl.DateTimeFormat(LOCALE, {
  timeZone: TIME_ZONE,
  month: "long",
  day: "numeric",
});

const yearFormatter = new Intl.DateTimeFormat(LOCALE, {
  timeZone: TIME_ZONE,
  year: "numeric",
});

export const dateNow = () => new Date();

// 日付のみ（YYYY-MM-DD）はビルド環境の TZ に依らず JST の 0 時として扱う
export const parseDate = (date: string) => {
  return new Date(
    DATE_ONLY_PATTERN.test(date) ? `${date}T00:00:00${JST_OFFSET}` : date,
  );
};

export const isValidDate = (date: Date) => !Number.isNaN(date.getTime());

export const formatDate = (date: Date) => dateFormatter.format(date);

export const formatMonthDay = (date: Date) => monthDayFormatter.format(date);

export const getYear = (date: Date) =>
  Number(
    yearFormatter.formatToParts(date).find(({ type }) => type === "year")
      ?.value,
  );
