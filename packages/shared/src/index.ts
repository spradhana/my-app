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
  bookingKey?: string | null;
  day: string;
  desk_id: string;
  desk_name?: string | null;
  email?: string | null;
}

export interface EmployeeRecord {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
}

export type UniversalAppSchema = {
  Desk: DeskRecord;
  DeskBooking: DeskBookingRecord;
  Employee: EmployeeRecord;
};
