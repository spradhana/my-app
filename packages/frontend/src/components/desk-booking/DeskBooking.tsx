import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Armchair, CalendarDays, Check, Plus, Trash2 } from 'lucide-react';

import type {
  DeskBookingRecord,
  DeskRecord,
  DeskReservationRecord,
} from '@rayfin-app/shared';
import { getRayfinClient } from '@/lib/rayfin-client';

type CursorPage<T> = {
  items: T[];
  hasNextPage: boolean;
  endCursor?: string | null;
};

async function fetchAll<T>(
  fetchPage: (cursor?: string) => Promise<CursorPage<T>>
): Promise<T[]> {
  let page = await fetchPage();
  const items = [...page.items];

  while (page.hasNextPage) {
    if (!page.endCursor) {
      throw new Error('The data service did not return a continuation cursor.');
    }
    page = await fetchPage(page.endCursor);
    items.push(...page.items);
  }

  return items;
}

function localDateString(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

const dateFormatter = new Intl.DateTimeFormat(undefined, {
  dateStyle: 'full',
  timeZone: 'UTC',
});

function formatBookingDate(value: string): string {
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isNaN(date.getTime()) ? value : dateFormatter.format(date);
}

export function DeskBooking() {
  const [desks, setDesks] = useState<DeskRecord[]>([]);
  const [reservations, setReservations] = useState<DeskReservationRecord[]>([]);
  const [bookings, setBookings] = useState<DeskBookingRecord[]>([]);
  const [selectedDate, setSelectedDate] = useState(() =>
    localDateString(new Date())
  );
  const [deskName, setDeskName] = useState('');
  const [deskLocation, setDeskLocation] = useState('');
  const [loading, setLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const client = await getRayfinClient();
      const session = client.auth.getSession();
      if (!session.isAuthenticated || !session.user) {
        throw new Error('Sign in again to load desk bookings.');
      }

      const [deskRows, reservationRows, bookingRows] = await Promise.all([
        fetchAll((cursor) => {
          let query = client.data.Desk.select(['id', 'name', 'location'])
            .orderBy({ name: 'asc' })
            .first(100);
          if (cursor) query = query.after(cursor);
          return query.executePaginated();
        }),
        fetchAll((cursor) => {
          let query = client.data.DeskReservation.select([
            'id',
            'reservationKey',
            'reservationDate',
            'desk_id',
          ])
            .orderBy({ reservationDate: 'asc' })
            .first(100);
          if (cursor) query = query.after(cursor);
          return query.executePaginated();
        }),
        fetchAll((cursor) => {
          let query = client.data.DeskBooking.select([
            'id',
            'bookingDate',
            'desk_id',
            'desk_name',
            'owner_id',
          ])
            .where({ owner_id: { eq: session.user!.id } })
            .orderBy({ bookingDate: 'asc' })
            .first(100);
          if (cursor) query = query.after(cursor);
          return query.executePaginated();
        }),
      ]);

      setDesks(deskRows);
      setReservations(reservationRows);
      setBookings(bookingRows);
      setHasLoaded(true);
    } catch {
      setError(
        'Desk data could not be loaded. Check your signed-in access and data-service configuration, then retry.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(refresh);
  }, [refresh]);

  const reservationsForDate = useMemo(
    () => new Set(
      reservations
        .filter((reservation) => reservation.reservationDate === selectedDate)
        .map((reservation) => reservation.desk_id)
    ),
    [reservations, selectedDate]
  );

  async function addDesk(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = deskName.trim();
    if (!name) return;

    setPending(true);
    setError(null);
    setNotice(null);
    try {
      const client = await getRayfinClient();
      const location = deskLocation.trim();
      await client.data.Desk.create({
        name,
        ...(location ? { location } : {}),
      });
      setDeskName('');
      setDeskLocation('');
      setNotice(`${name} has been added to the desk list.`);
      await refresh();
    } catch {
      setError('The desk could not be added. Check its name and try again.');
    } finally {
      setPending(false);
    }
  }

  async function removeDesk(desk: DeskRecord) {
    setPending(true);
    setError(null);
    setNotice(null);
    try {
      const client = await getRayfinClient();
      await client.data.Desk.delete({ id: desk.id });
      setConfirming(null);
      setNotice(`${desk.name} has been removed.`);
      await refresh();
    } catch {
      setError('The desk could not be removed. Refresh and try again.');
    } finally {
      setPending(false);
    }
  }

  async function bookDesk(desk: DeskRecord) {
    setPending(true);
    setError(null);
    setNotice(null);
    try {
      const client = await getRayfinClient();
      const session = client.auth.getSession();
      if (!session.isAuthenticated || !session.user) {
        throw new Error('Sign in again to book a desk.');
      }

      const reservationKey = `${selectedDate}:${desk.id}`;
      const reservation = await client.data.DeskReservation.create({
        reservationKey,
        reservationDate: selectedDate,
        desk_id: desk.id,
        owner_id: session.user.id,
      });

      try {
        await client.data.DeskBooking.create({
          bookingDate: selectedDate,
          desk_id: desk.id,
          desk_name: desk.name,
          owner_id: session.user.id,
        });
      } catch (bookingError) {
        try {
          await client.data.DeskReservation.delete({ id: reservation.id });
        } catch {
          throw new Error(
            'The booking could not be completed, and its availability hold could not be cleared. Refresh before trying again.'
          );
        }
        throw bookingError;
      }

      setNotice(`${desk.name} is booked for ${formatBookingDate(selectedDate)}.`);
      await refresh();
    } catch {
      await refresh();
      setError(
        'The desk could not be booked. It may have just been taken; refresh availability and try again.'
      );
    } finally {
      setPending(false);
    }
  }

  async function cancelBooking(booking: DeskBookingRecord) {
    setPending(true);
    setError(null);
    setNotice(null);
    try {
      const client = await getRayfinClient();
      const reservationKey = `${booking.bookingDate}:${booking.desk_id}`;
      const reservation = reservations.find(
        (item) => item.reservationKey === reservationKey
      );
      if (!reservation) {
        throw new Error('The availability record is missing.');
      }

      await client.data.DeskBooking.delete({ id: booking.id });
      try {
        await client.data.DeskReservation.delete({ id: reservation.id });
      } catch {
        try {
          await client.data.DeskBooking.create({
            bookingDate: booking.bookingDate,
            desk_id: booking.desk_id,
            desk_name: booking.desk_name,
            owner_id: booking.owner_id,
          });
        } catch {
          throw new Error(
            'The booking cancellation could not be completed consistently. Refresh and contact your app administrator.'
          );
        }
        throw new Error('The booking could not be cancelled. Please try again.');
      }

      setConfirming(null);
      setNotice('Your booking has been cancelled.');
      await refresh();
    } catch (cancelError) {
      await refresh();
      setError(
        cancelError instanceof Error
          ? cancelError.message
          : 'The booking could not be cancelled. Refresh and try again.'
      );
    } finally {
      setPending(false);
    }
  }

  const today = localDateString(new Date());

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-600 px-400 py-600 sm:px-600">
      <header className="border-b border-border/70 pb-500">
        <p className="text-200 font-semibold uppercase tracking-[0.14em] text-primary">
          Workplace
        </p>
        <h1 className="mt-200 font-heading text-hero-800 font-semibold tracking-tight">
          Desk booking
        </h1>
        <p className="mt-200 max-w-2xl text-300 text-muted-foreground">
          Choose a desk for the full day. Availability is shared with your team;
          your personal booking list is private.
        </p>
      </header>

      {error ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-300 rounded-lg border border-destructive/40 bg-destructive/5 p-400 text-300 text-destructive"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={() => void refresh()}
            className="rounded-md border border-destructive/30 px-300 py-200 font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Retry
          </button>
        </div>
      ) : null}
      {notice ? (
        <p
          role="status"
          className="rounded-lg border border-primary/30 bg-primary/5 p-300 text-300 text-foreground"
        >
          {notice}
        </p>
      ) : null}

      <div className="grid gap-500 lg:grid-cols-[minmax(0,1.35fr)_minmax(18rem,0.65fr)]">
        <section className="flex flex-col gap-400">
          <div className="flex flex-wrap items-end justify-between gap-400">
            <div>
              <h2 className="font-heading text-500 font-semibold">
                Available desks
              </h2>
              <p className="mt-100 text-300 text-muted-foreground">
                Select a date to see desks you can reserve.
              </p>
            </div>
            <label className="flex flex-col gap-100 text-200 font-medium text-muted-foreground">
              <span className="flex items-center gap-100">
                <CalendarDays className="icon-size-200" aria-hidden="true" />
                Booking date
              </span>
              <input
                type="date"
                required
                min={today}
                value={selectedDate}
                onChange={(event) => setSelectedDate(event.target.value)}
                className="h-10 rounded-md border border-input bg-card px-300 text-300 text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </label>
          </div>

          {loading ? (
            <div role="status" className="grid gap-300 sm:grid-cols-2">
              {Array.from({ length: 4 }, (_, index) => (
                <div
                  key={index}
                  className="h-36 animate-pulse rounded-xl border border-border bg-card"
                />
              ))}
              <span className="sr-only">Loading desk availability…</span>
            </div>
          ) : !hasLoaded ? (
            <p className="rounded-lg border border-border bg-card p-400 text-300 text-muted-foreground">
              Desk availability is unavailable until the data service responds.
            </p>
          ) : desks.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border bg-card/70 p-600 text-center">
              <Armchair
                className="icon-size-500 mx-auto text-muted-foreground"
                aria-hidden="true"
              />
              <h3 className="mt-300 font-heading text-400 font-semibold">
                No desks have been added yet
              </h3>
              <p className="mt-100 text-300 text-muted-foreground">
                Add your first desk below. No sample desks are preloaded.
              </p>
            </div>
          ) : (
            <ul className="grid gap-300 sm:grid-cols-2">
              {desks.map((desk) => {
                const isReserved = reservationsForDate.has(desk.id);
                const ownBooking = bookings.find(
                  (booking) =>
                    booking.desk_id === desk.id &&
                    booking.bookingDate === selectedDate
                );
                const hasUpcomingReservation = reservations.some(
                  (reservation) =>
                    reservation.desk_id === desk.id &&
                    reservation.reservationDate >= today
                );

                return (
                  <li
                    key={desk.id}
                    className="flex min-h-40 flex-col justify-between rounded-xl border border-border bg-card p-400 shadow-2"
                  >
                    <div className="flex items-start justify-between gap-300">
                      <div className="flex items-start gap-300">
                        <span className="grid icon-size-500 place-items-center rounded-lg bg-muted text-primary">
                          <Armchair className="icon-size-300" aria-hidden="true" />
                        </span>
                        <div>
                          <h3 className="font-heading text-400 font-semibold">
                            {desk.name}
                          </h3>
                          <p className="mt-100 text-200 text-muted-foreground">
                            {desk.location || 'Location not set'}
                          </p>
                        </div>
                      </div>
                      {isReserved ? (
                        <span className="rounded-full bg-muted px-200 py-100 text-200 font-medium text-muted-foreground">
                          Reserved
                        </span>
                      ) : (
                        <span className="rounded-full bg-primary/10 px-200 py-100 text-200 font-medium text-primary">
                          Available
                        </span>
                      )}
                    </div>
                    <div className="mt-400 flex items-center justify-between gap-200">
                      {confirming === `desk:${desk.id}` ? (
                        <div className="flex w-full items-center justify-between gap-200 text-200">
                          <span>Remove {desk.name}?</span>
                          <div className="flex gap-200">
                            <button
                              type="button"
                              disabled={pending}
                              onClick={() => setConfirming(null)}
                              className="rounded-md px-200 py-100 text-muted-foreground hover:bg-muted disabled:opacity-50"
                            >
                              Keep
                            </button>
                            <button
                              type="button"
                              disabled={pending}
                              onClick={() => void removeDesk(desk)}
                              className="rounded-md bg-destructive px-200 py-100 font-medium text-destructive-foreground disabled:opacity-50"
                            >
                              Remove
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          {ownBooking ? (
                            <span className="flex items-center gap-100 text-200 font-medium text-primary">
                              <Check className="icon-size-200" aria-hidden="true" />
                              Yours
                            </span>
                          ) : (
                            <span className="text-200 text-muted-foreground">
                              Full-day booking
                            </span>
                          )}
                          <div className="flex items-center gap-200">
                            <button
                              type="button"
                              disabled={pending || isReserved}
                              onClick={() => void bookDesk(desk)}
                              className="rounded-md bg-primary px-300 py-200 text-300 font-medium text-primary-foreground transition hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              {ownBooking ? 'Booked' : 'Book desk'}
                            </button>
                            <button
                              type="button"
                              disabled={pending || hasUpcomingReservation}
                              aria-label={`Remove ${desk.name}`}
                              title={
                                hasUpcomingReservation
                                  ? 'A desk with bookings cannot be removed'
                                  : `Remove ${desk.name}`
                              }
                              onClick={() => setConfirming(`desk:${desk.id}`)}
                              className="grid h-10 w-10 place-items-center rounded-md border border-border text-muted-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              <Trash2 className="icon-size-200" aria-hidden="true" />
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <aside className="flex flex-col gap-500">
          <section className="rounded-xl border border-border bg-card p-400 shadow-2">
            <div className="flex items-center gap-300">
              <span className="grid icon-size-500 place-items-center rounded-lg bg-muted text-primary">
                <Plus className="icon-size-300" aria-hidden="true" />
              </span>
              <div>
                <h2 className="font-heading text-400 font-semibold">
                  Add a desk
                </h2>
                <p className="text-200 text-muted-foreground">
                  Add shared desk inventory.
                </p>
              </div>
            </div>
            <form onSubmit={(event) => void addDesk(event)} className="mt-400 space-y-300">
              <label className="flex flex-col gap-100 text-200 font-medium">
                Desk name
                <input
                  required
                  maxLength={80}
                  value={deskName}
                  onChange={(event) => setDeskName(event.target.value)}
                  placeholder="For example, Window 01"
                  className="h-10 rounded-md border border-input bg-background px-300 text-300 placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
              </label>
              <label className="flex flex-col gap-100 text-200 font-medium">
                Location <span className="font-regular text-muted-foreground">Optional</span>
                <input
                  maxLength={120}
                  value={deskLocation}
                  onChange={(event) => setDeskLocation(event.target.value)}
                  placeholder="Floor or area"
                  className="h-10 rounded-md border border-input bg-background px-300 text-300 placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
              </label>
              <button
                type="submit"
                disabled={pending || loading || !hasLoaded || !deskName.trim()}
                className="flex h-10 w-full items-center justify-center gap-200 rounded-md bg-secondary px-300 text-300 font-medium text-secondary-foreground transition hover:bg-secondary/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Plus className="icon-size-200" aria-hidden="true" />
                Add desk
              </button>
            </form>
          </section>

          <section className="rounded-xl border border-border bg-card p-400 shadow-2">
            <div className="flex items-center justify-between gap-300">
              <div>
                <h2 className="font-heading text-400 font-semibold">
                  My bookings
                </h2>
                <p className="mt-100 text-200 text-muted-foreground">
                  Only you can see these reservations.
                </p>
              </div>
              <span className="rounded-full bg-muted px-200 py-100 text-200 font-medium text-muted-foreground">
                {hasLoaded ? bookings.length : '—'}
              </span>
            </div>
            {loading ? (
              <p role="status" className="mt-400 text-300 text-muted-foreground">
                Loading your bookings…
              </p>
            ) : !hasLoaded ? (
              <p className="mt-400 rounded-lg bg-muted/60 p-300 text-300 text-muted-foreground">
                Your booking list is unavailable until the data service responds.
              </p>
            ) : bookings.length === 0 ? (
              <p className="mt-400 rounded-lg bg-muted/60 p-300 text-300 text-muted-foreground">
                You don’t have any desk bookings yet.
              </p>
            ) : (
              <ul className="mt-300 divide-y divide-border">
                {bookings.map((booking) => {
                  const desk = desks.find((item) => item.id === booking.desk_id);
                  return (
                    <li
                      key={booking.id}
                      className="flex items-center justify-between gap-300 py-300"
                    >
                      <div>
                        <p className="text-300 font-medium">
                          {booking.desk_name || desk?.name || 'Desk'}
                        </p>
                        <p className="mt-100 text-200 text-muted-foreground">
                          {formatBookingDate(booking.bookingDate)}
                        </p>
                      </div>
                      {confirming === `booking:${booking.id}` ? (
                        <div className="flex flex-col items-end gap-100">
                          <span className="text-200">Cancel this booking?</span>
                          <div className="flex gap-100">
                            <button
                              type="button"
                              disabled={pending}
                              onClick={() => setConfirming(null)}
                              className="rounded-md px-200 py-100 text-200 text-muted-foreground hover:bg-muted disabled:opacity-50"
                            >
                              Keep
                            </button>
                            <button
                              type="button"
                              disabled={pending}
                              onClick={() => void cancelBooking(booking)}
                              className="rounded-md bg-destructive px-200 py-100 text-200 font-medium text-destructive-foreground disabled:opacity-50"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={pending}
                          onClick={() => setConfirming(`booking:${booking.id}`)}
                          className="rounded-md px-200 py-100 text-200 font-medium text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
                        >
                          Cancel
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </aside>
      </div>
    </main>
  );
}
