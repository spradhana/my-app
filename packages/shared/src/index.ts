/**
 * Browser-safe contracts shared by the data registration package and frontend.
 *
 * Keep each record shape aligned with its decorated runtime entity in
 * `@rayfin-app/data`. This package must stay isomorphic, so do not import the
 * decorated classes here.
 */
export interface DeskRecord {
  id: string;
  name: string;
  location?: string | null;
}

export interface DeskBookingRecord {
  id: string;
  bookingDate: string;
  desk_id: string;
  desk_name?: string | null;
  owner_id: string;
}

export interface DeskReservationRecord {
  id: string;
  reservationKey: string;
  reservationDate: string;
  desk_id: string;
  owner_id: string;
}

export type UniversalAppSchema = {
  Desk: DeskRecord;
  DeskBooking: DeskBookingRecord;
  DeskReservation: DeskReservationRecord;
};
