import { authenticated, entity, role, text } from '@microsoft/rayfin-core';

@entity()
@authenticated('*')
export class Desk {
  @text({ min: 1, max: 80, unique: true }) name!: string;
  @text({ optional: true, max: 120 }) location?: string;
}

@entity()
@authenticated('*', {
  policy: (claims, item) => claims.sub.eq(item.owner_id),
})
export class DeskBooking {
  @text({ max: 10 }) bookingDate!: string;
  @text({ max: 36 }) desk_id!: string;
  @text({ optional: true, max: 80 }) desk_name?: string;
  @text({ max: 200 }) owner_id!: string;
}

@entity()
@role('authenticated', ['create', 'update', 'delete'], {
  policy: (claims, item) => claims.sub.eq(item.owner_id),
})
@role('authenticated', 'read', { exclude: ['owner_id'] })
export class DeskReservation {
  @text({ max: 100, unique: true }) reservationKey!: string;
  @text({ max: 10 }) reservationDate!: string;
  @text({ max: 36 }) desk_id!: string;
  @text({ max: 200 }) owner_id!: string;
}
