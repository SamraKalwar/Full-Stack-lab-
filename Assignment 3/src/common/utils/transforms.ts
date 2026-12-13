import { Transform } from 'class-transformer';

export function TrimString(): PropertyDecorator {
  return Transform(({ value }) => (typeof value === 'string' ? value.trim() : value));
}

export function NormalizeEmail(): PropertyDecorator {
  return Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  );
}

/**
 * Strictly parses integer query parameters (rejects fractions like "1.5", "1.0",
 * scientific notation, empty strings, or non-numeric strings).
 */
export function ToStrictInt(): PropertyDecorator {
  return Transform(({ value }) => {
    if (value === undefined) {
      return undefined;
    }
    if (typeof value === 'number') {
      return Number.isInteger(value) ? value : value;
    }
    if (typeof value === 'string') {
      const trimmed = value.trim();
      if (/^-?\d+$/.test(trimmed)) {
        return Number(trimmed);
      }
      return value; // Let @IsInt() reject malformed strings/fractions
    }
    return value;
  });
}
