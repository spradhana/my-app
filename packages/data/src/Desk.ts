import { authenticated, email, entity, role, text } from '@microsoft/rayfin-core';

@entity()
@authenticated('*')
export class Desk {
  @text({ min: 1, max: 80, unique: true }) name!: string;
  @text({ optional: true, max: 120 }) location?: string;
}

/**
 * One row = one desk booked for one day.
 * Availability is readable by everyone; only the matching employee email
 * can create/update/delete their own booking.
 */
@entity()
@role('authenticated', ['create', 'update', 'delete'], {
  policy: (claims, item) => claims.email.eq(item.email),
})
@role('authenticated', 'read')
export class DeskBooking {
  /** Unique day lock: `{YYYY-MM-DD}:{deskId}`. */
  @text({ optional: true, max: 100, unique: true }) bookingKey?: string;
  /** Calendar day as plain text `YYYY-MM-DD` (avoids datetime timezone shifts). */
  @text({ max: 10 }) day!: string;
  @text({ max: 36 }) desk_id!: string;
  @text({ optional: true, max: 80 }) desk_name?: string;
  /** Employee email from the directory (matched to the signed-in user). */
  @email({ optional: true, max: 120 }) email?: string;
}
