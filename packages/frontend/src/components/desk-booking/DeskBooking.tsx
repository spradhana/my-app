import { useCallback, useEffect, useMemo, useState } from 'react';
import { Armchair, CalendarDays, ChevronLeft, ChevronRight, Trash2 } from 'lucide-react';

import type {
  DeskBookingRecord,
  DeskRecord,
  EmployeeRecord,
} from '@rayfin-app/shared';
import { getRayfinClient } from '@/lib/rayfin-client';
import {
  OFFICE_BUILDINGS,
  OFFICE_DESKS,
  OFFICE_EMPLOYEES,
  OFFICE_FLOORS,
  type BuildingCode,
} from '@/lib/office-inventory';
import { seedOfficeData } from '@/lib/seed-office-data';

const DESKS_PER_PAGE = 12;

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
      throw new Error(
        'Der Datendienst hat keinen Fortsetzungs-Cursor zurückgegeben.'
      );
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

/** Normalize any date/datetime value to a calendar YYYY-MM-DD. */
function toDateOnly(value: string | Date | null | undefined): string {
  if (value == null || value === '') return '';

  if (
    typeof value === 'object' &&
    typeof (value as Date).toISOString === 'function' &&
    !Number.isNaN((value as Date).getTime?.() ?? Number.NaN)
  ) {
    return (value as Date).toISOString().slice(0, 10);
  }

  const text = String(value);
  const iso = text.match(/(\d{4}-\d{2}-\d{2})/);
  if (iso) return iso[1]!;

  const parsed = new Date(text);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toISOString().slice(0, 10);
  }
  return '';
}

/** Prefer bookingKey, then the plain `day` text column. */
function bookingCalendarDate(booking: {
  bookingKey?: string | null;
  day?: string | Date | null;
}): string {
  const fromKey = booking.bookingKey?.match(/^(\d{4}-\d{2}-\d{2})/)?.[1];
  if (fromKey) return fromKey;
  return toDateOnly(booking.day);
}

/**
 * Rayfin's legacy deserializer turns YYYY-MM-DD strings into Date objects.
 * Normalize every booking back to plain calendar text before app state uses it.
 */
function normalizeBooking(booking: DeskBookingRecord): DeskBookingRecord {
  const day = bookingCalendarDate(booking);
  return {
    ...booking,
    day,
    bookingKey: booking.bookingKey || (day ? `${day}:${booking.desk_id}` : booking.bookingKey),
  };
}

const dateFormatter = new Intl.DateTimeFormat('de-DE', {
  dateStyle: 'full',
  timeZone: 'UTC',
});

function formatBookingDate(value: string | Date): string {
  const day = toDateOnly(value);
  if (!day) return String(value);
  const date = new Date(`${day}T00:00:00Z`);
  return Number.isNaN(date.getTime()) ? day : dateFormatter.format(date);
}

function parseDeskCode(name: string): {
  building: BuildingCode | null;
  floor: number | null;
} {
  const match = /^([NS])(\d+)\./.exec(name);
  if (!match) {
    return { building: null, floor: null };
  }
  return {
    building: match[1] as BuildingCode,
    floor: Number(match[2]),
  };
}

function errorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message.trim()) {
    return error.message.replace(/^GraphQL errors:\s*/i, '');
  }
  return fallback;
}

function pageNumbers(current: number, total: number): Array<number | 'ellipsis'> {
  if (total <= 7) {
    return Array.from({ length: total }, (_, index) => index + 1);
  }

  const pages: Array<number | 'ellipsis'> = [1];
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);

  if (start > 2) pages.push('ellipsis');
  for (let page = start; page <= end; page += 1) {
    pages.push(page);
  }
  if (end < total - 1) pages.push('ellipsis');
  pages.push(total);
  return pages;
}

function requireSignedInEmail(session: {
  isAuthenticated: boolean;
  user?: { email?: string } | null;
}): string {
  const email = session.user?.email?.trim().toLowerCase();
  if (!session.isAuthenticated || !email) {
    throw new Error(
      'Bitte erneut anmelden. Ihre E-Mail-Adresse ist für die Buchung erforderlich.'
    );
  }
  return email;
}

async function resolveEmployeeEmail(
  client: Awaited<ReturnType<typeof getRayfinClient>>,
  signedInEmail: string
): Promise<string> {
  const page = await client.data.Employee.select(['id', 'email', 'firstName', 'lastName'])
    .where({ email: { eq: signedInEmail } })
    .first(1)
    .executePaginated();

  const employee = page.items[0];
  if (!employee?.email) {
    // Case-insensitive fallback in case the directory stores mixed case.
    const all = await fetchAll((cursor) => {
      let query = client.data.Employee.select(['id', 'email'])
        .orderBy({ email: 'asc' })
        .first(100);
      if (cursor) query = query.after(cursor);
      return query.executePaginated();
    });
    const match = all.find(
      (row) => row.email.toLowerCase() === signedInEmail.toLowerCase()
    );
    if (!match?.email) {
      throw new Error(
        `Kein Mitarbeitereintrag für ${signedInEmail} gefunden. Bitten Sie eine Admin-Person, Sie im Mitarbeiterverzeichnis anzulegen.`
      );
    }
    return match.email;
  }

  return employee.email;
}

export function DeskBooking() {
  const [desks, setDesks] = useState<DeskRecord[]>([]);
  const [bookings, setBookings] = useState<DeskBookingRecord[]>([]);
  const [selectedDate, setSelectedDate] = useState(() =>
    localDateString(new Date())
  );
  const [buildingFilter, setBuildingFilter] = useState<BuildingCode | 'all'>(
    'all'
  );
  const [floorFilter, setFloorFilter] = useState<number | 'all'>('all');
  const [deskPage, setDeskPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);
  const [signedInEmail, setSignedInEmail] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const client = await getRayfinClient();
      const session = client.auth.getSession();
      const email = requireSignedInEmail(session);
      setSignedInEmail(email);

      const [deskRows, employeeRows, bookingRows] = await Promise.all([
        fetchAll((cursor) => {
          let query = client.data.Desk.select(['id', 'name', 'location'])
            .orderBy({ name: 'asc' })
            .first(100);
          if (cursor) query = query.after(cursor);
          return query.executePaginated();
        }),
        fetchAll((cursor) => {
          let query = client.data.Employee.select([
            'id',
            'firstName',
            'lastName',
            'email',
          ])
            .orderBy({ lastName: 'asc' })
            .first(100);
          if (cursor) query = query.after(cursor);
          return query.executePaginated();
        }),
        fetchAll((cursor) => {
          let query = client.data.DeskBooking.select([
            'id',
            'bookingKey',
            'day',
            'desk_id',
            'desk_name',
            'email',
          ])
            .orderBy({ day: 'asc' })
            .first(100);
          if (cursor) query = query.after(cursor);
          return query.executePaginated();
        }),
      ]);

      let nextDesks = deskRows;
      let nextEmployees = employeeRows as EmployeeRecord[];
      const missingDesks = OFFICE_DESKS.some(
        (desk) => !deskRows.some((row) => row.name === desk.name)
      );
      const missingEmployees = OFFICE_EMPLOYEES.some(
        (employee) =>
          !employeeRows.some(
            (row) => row.email.toLowerCase() === employee.email.toLowerCase()
          )
      );

      if (missingDesks || missingEmployees) {
        const result = await seedOfficeData(client, deskRows, nextEmployees);
        if (result.desksCreated > 0 || result.employeesCreated > 0) {
          const [seededDesks, seededEmployees] = await Promise.all([
            fetchAll((cursor) => {
              let query = client.data.Desk.select(['id', 'name', 'location'])
                .orderBy({ name: 'asc' })
                .first(100);
              if (cursor) query = query.after(cursor);
              return query.executePaginated();
            }),
            fetchAll((cursor) => {
              let query = client.data.Employee.select([
                'id',
                'firstName',
                'lastName',
                'email',
              ])
                .orderBy({ lastName: 'asc' })
                .first(100);
              if (cursor) query = query.after(cursor);
              return query.executePaginated();
            }),
          ]);
          nextDesks = seededDesks;
          nextEmployees = seededEmployees;
        }
      }

      // Ensure the directory resolves for the signed-in user.
      void nextEmployees;

      setDesks(nextDesks);
      setBookings(bookingRows.map((row) => normalizeBooking(row as DeskBookingRecord)));
      setHasLoaded(true);
    } catch (loadError) {
      setHasLoaded(false);
      setError(
        errorMessage(
          loadError,
          'Schreibtischdaten konnten nicht geladen werden. Prüfen Sie Ihre Anmeldung und die Datendienst-Konfiguration, und versuchen Sie es erneut.'
        )
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void refresh();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [refresh]);

  const bookedDeskIdsForDate = useMemo(
    () =>
      new Set(
        bookings
          .filter((booking) => bookingCalendarDate(booking) === selectedDate)
          .map((booking) => booking.desk_id)
      ),
    [bookings, selectedDate]
  );

  const myBookings = useMemo(() => {
    const mine = signedInEmail
      ? bookings.filter(
          (booking) =>
            (booking.email || '').toLowerCase() === signedInEmail.toLowerCase()
        )
      : [];
    return [...mine].sort((left, right) =>
      bookingCalendarDate(left).localeCompare(bookingCalendarDate(right))
    );
  }, [bookings, signedInEmail]);

  const availableDesks = useMemo(() => {
    return desks.filter((desk) => {
      if (bookedDeskIdsForDate.has(desk.id)) {
        return false;
      }
      const parsed = parseDeskCode(desk.name);
      if (buildingFilter !== 'all' && parsed.building !== buildingFilter) {
        return false;
      }
      if (floorFilter !== 'all' && parsed.floor !== floorFilter) {
        return false;
      }
      return true;
    });
  }, [bookedDeskIdsForDate, buildingFilter, desks, floorFilter]);

  const totalDeskPages = Math.max(
    1,
    Math.ceil(availableDesks.length / DESKS_PER_PAGE)
  );
  const currentDeskPage = Math.min(deskPage, totalDeskPages);
  const pagedDesks = availableDesks.slice(
    (currentDeskPage - 1) * DESKS_PER_PAGE,
    currentDeskPage * DESKS_PER_PAGE
  );
  const deskPageItems = pageNumbers(currentDeskPage, totalDeskPages);

  async function bookDesk(desk: DeskRecord) {
    setPending(true);
    setError(null);
    setNotice(null);
    try {
      const client = await getRayfinClient();
      const signedIn = requireSignedInEmail(client.auth.getSession());
      const employeeEmail = await resolveEmployeeEmail(client, signedIn);
      const bookingKey = `${selectedDate}:${desk.id}`;

      await client.data.DeskBooking.create({
        bookingKey,
        day: selectedDate,
        desk_id: desk.id,
        desk_name: desk.name,
        email: employeeEmail,
      });

      setNotice(
        `${desk.name} gebucht für ${formatBookingDate(selectedDate)}.`
      );
      await refresh();
    } catch (bookError) {
      setError(
        errorMessage(
          bookError,
          'Der Schreibtisch konnte nicht gebucht werden. Er wurde möglicherweise gerade vergeben; aktualisieren Sie und versuchen Sie es erneut.'
        )
      );
    } finally {
      setPending(false);
    }
  }

  async function cancelBooking(booking: DeskBookingRecord) {
    setPending(true);
    setError(null);
    setNotice(null);
    setConfirming(null);
    try {
      const client = await getRayfinClient();
      requireSignedInEmail(client.auth.getSession());
      await client.data.DeskBooking.delete({ id: booking.id });
      setNotice(
        `${booking.desk_name || 'Schreibtisch'} ist wieder verfügbar für ${formatBookingDate(bookingCalendarDate(booking))}.`
      );
      await refresh();
    } catch (cancelError) {
      setError(
        errorMessage(
          cancelError,
          'Die Buchung konnte nicht storniert werden. Aktualisieren Sie und versuchen Sie es erneut.'
        )
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-600 px-400 py-600 sm:px-600">
      <header className="border-b border-border/70 pb-500">
        <p className="text-200 font-semibold uppercase tracking-[0.14em] text-primary">
          Arbeitsplatz
        </p>
        <h1 className="mt-200 font-heading text-hero-800 font-semibold tracking-tight">
          Schreibtischbuchung
        </h1>
        <p className="mt-200 max-w-2xl text-300 text-muted-foreground">
          Buchen Sie einen Schreibtisch für einen ganzen Tag. Gebuchte
          Schreibtische verschwinden für dieses Datum aus der Liste und kehren
          zurück, wenn Sie stornieren.
        </p>
        <p className="mt-400 text-200 text-muted-foreground">
          <span className="font-medium text-foreground">Schreibtische </span>
          {hasLoaded ? desks.length : '—'}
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
            Erneut versuchen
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

      <section className="rounded-xl border border-border bg-card p-400 shadow-2">
        <div className="flex items-center justify-between gap-300">
          <div>
            <h2 className="font-heading text-500 font-semibold">
              Meine Buchungen
            </h2>
            <p className="mt-100 text-300 text-muted-foreground">
              Stornieren Sie eine Buchung, um den Schreibtisch für dieses Datum
              wieder freizugeben.
            </p>
          </div>
          <span className="rounded-full bg-muted px-200 py-100 text-200 font-medium text-muted-foreground">
            {hasLoaded ? myBookings.length : '—'}
          </span>
        </div>

        {loading ? (
          <p role="status" className="mt-400 text-300 text-muted-foreground">
            Ihre Buchungen werden geladen…
          </p>
        ) : !hasLoaded ? (
          <p className="mt-400 rounded-lg bg-muted/60 p-300 text-300 text-muted-foreground">
            Ihre Buchungsliste ist nicht verfügbar, bis der Datendienst
            antwortet.
          </p>
        ) : myBookings.length === 0 ? (
          <p className="mt-400 rounded-lg bg-muted/60 p-300 text-300 text-muted-foreground">
            Sie haben noch keine Schreibtischbuchungen.
          </p>
        ) : (
          <ul className="mt-400 divide-y divide-border">
            {myBookings.map((booking) => {
              const desk = desks.find((item) => item.id === booking.desk_id);
              return (
                <li
                  key={booking.id}
                  className="flex flex-wrap items-center justify-between gap-300 py-300"
                >
                  <div>
                    <p className="text-300 font-medium">
                      {booking.desk_name || desk?.name || 'Schreibtisch'}
                    </p>
                    <p className="mt-100 text-200 text-muted-foreground">
                      {formatBookingDate(bookingCalendarDate(booking))}
                      {desk?.location ? ` · ${desk.location}` : ''}
                    </p>
                  </div>
                  {confirming === `booking:${booking.id}` ? (
                    <div className="flex items-center gap-200 text-200">
                      <span>Diese Buchung entfernen?</span>
                      <button
                        type="button"
                        disabled={pending}
                        onClick={() => setConfirming(null)}
                        className="rounded-md px-200 py-100 text-muted-foreground hover:bg-muted disabled:opacity-50"
                      >
                        Behalten
                      </button>
                      <button
                        type="button"
                        disabled={pending}
                        onClick={() => void cancelBooking(booking)}
                        className="rounded-md bg-destructive px-300 py-100 font-medium text-destructive-foreground disabled:opacity-50"
                      >
                        Löschen
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => setConfirming(`booking:${booking.id}`)}
                      className="inline-flex items-center gap-100 rounded-md border border-border px-300 py-200 text-200 font-medium text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
                    >
                      <Trash2 className="icon-size-200" aria-hidden="true" />
                      Löschen
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="flex flex-col gap-400">
        <div className="flex flex-wrap items-end justify-between gap-400">
          <div>
            <h2 className="font-heading text-500 font-semibold">
              Verfügbare Schreibtische
            </h2>
            <p className="mt-100 text-300 text-muted-foreground">
              Für das gewählte Datum bereits gebuchte Schreibtische sind hier
              ausgeblendet.
            </p>
          </div>
          <label className="flex flex-col gap-100 text-200 font-medium text-muted-foreground">
            <span className="flex items-center gap-100">
              <CalendarDays className="icon-size-200" aria-hidden="true" />
              Buchungsdatum
            </span>
            <input
              type="date"
              required
              min={localDateString(new Date())}
              value={selectedDate}
              onChange={(event) => {
                setSelectedDate(event.target.value);
                setDeskPage(1);
              }}
              className="h-10 rounded-md border border-input bg-card px-300 text-300 text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-end justify-between gap-300">
          <div className="flex flex-wrap gap-300">
            <label className="flex flex-col gap-100 text-200 font-medium text-muted-foreground">
              Gebäude
              <select
                value={buildingFilter}
                onChange={(event) => {
                  setBuildingFilter(event.target.value as BuildingCode | 'all');
                  setDeskPage(1);
                }}
                className="h-10 rounded-md border border-input bg-card px-300 text-300 text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="all">Alle Gebäude</option>
                {OFFICE_BUILDINGS.map((building) => (
                  <option key={building} value={building}>
                    {building === 'N' ? 'Nord (N)' : 'Süd (S)'}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-100 text-200 font-medium text-muted-foreground">
              Etage
              <select
                value={floorFilter === 'all' ? 'all' : String(floorFilter)}
                onChange={(event) => {
                  const value = event.target.value;
                  setFloorFilter(value === 'all' ? 'all' : Number(value));
                  setDeskPage(1);
                }}
                className="h-10 rounded-md border border-input bg-card px-300 text-300 text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="all">Alle Etagen</option>
                {OFFICE_FLOORS.map((floor) => (
                  <option key={floor} value={floor}>
                    Etage {floor}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <p className="text-200 text-muted-foreground">
            {availableDesks.length} verfügbar
          </p>
        </div>

        {!loading && hasLoaded && availableDesks.length > 0 ? (
          <nav
            aria-label="Seiten der verfügbaren Schreibtische"
            className="flex flex-wrap items-center justify-between gap-300"
          >
            <p className="text-200 text-muted-foreground">
              Seite {currentDeskPage} von {totalDeskPages}
            </p>
            <div className="flex flex-wrap items-center gap-100">
              <button
                type="button"
                disabled={currentDeskPage <= 1}
                aria-label="Vorherige Seite"
                onClick={() => setDeskPage((page) => Math.max(1, page - 1))}
                className="grid h-9 w-9 place-items-center rounded-md border border-border text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronLeft className="icon-size-200" aria-hidden="true" />
              </button>
              {deskPageItems.map((item, index) =>
                item === 'ellipsis' ? (
                  <span
                    key={`ellipsis-${index}`}
                    className="px-100 text-200 text-muted-foreground"
                  >
                    …
                  </span>
                ) : (
                  <button
                    key={item}
                    type="button"
                    aria-current={item === currentDeskPage ? 'page' : undefined}
                    onClick={() => setDeskPage(item)}
                    className={`min-w-9 rounded-md px-200 py-200 text-200 font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                      item === currentDeskPage
                        ? 'bg-primary text-primary-foreground'
                        : 'border border-border text-foreground hover:bg-muted'
                    }`}
                  >
                    {item}
                  </button>
                )
              )}
              <button
                type="button"
                disabled={currentDeskPage >= totalDeskPages}
                aria-label="Nächste Seite"
                onClick={() =>
                  setDeskPage((page) => Math.min(totalDeskPages, page + 1))
                }
                className="grid h-9 w-9 place-items-center rounded-md border border-border text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronRight className="icon-size-200" aria-hidden="true" />
              </button>
            </div>
          </nav>
        ) : null}

        {loading ? (
          <div role="status" className="grid gap-300 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }, (_, index) => (
              <div
                key={index}
                className="h-36 animate-pulse rounded-xl border border-border bg-card"
              />
            ))}
            <span className="sr-only">Verfügbarkeit wird geladen…</span>
          </div>
        ) : !hasLoaded ? (
          <p className="rounded-lg border border-border bg-card p-400 text-300 text-muted-foreground">
            Die Verfügbarkeit ist nicht verfügbar, bis der Datendienst
            antwortet.
          </p>
        ) : availableDesks.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border bg-card/70 p-600 text-center">
            <Armchair
              className="icon-size-500 mx-auto text-muted-foreground"
              aria-hidden="true"
            />
            <h3 className="mt-300 font-heading text-400 font-semibold">
              Keine Schreibtische für dieses Datum verfügbar
            </h3>
            <p className="mt-100 text-300 text-muted-foreground">
              Versuchen Sie ein anderes Datum, Gebäude oder eine andere Etage.
            </p>
          </div>
        ) : (
          <ul className="grid gap-300 sm:grid-cols-2 lg:grid-cols-3">
            {pagedDesks.map((desk) => (
              <li
                key={desk.id}
                className="flex min-h-36 flex-col justify-between rounded-xl border border-border bg-card p-400 shadow-2"
              >
                <div className="flex items-start gap-300">
                  <span className="grid icon-size-500 place-items-center rounded-lg bg-muted text-primary">
                    <Armchair className="icon-size-300" aria-hidden="true" />
                  </span>
                  <div>
                    <h3 className="font-heading text-400 font-semibold">
                      {desk.name}
                    </h3>
                    <p className="mt-100 text-200 text-muted-foreground">
                      {desk.location || 'Standort nicht gesetzt'}
                    </p>
                  </div>
                </div>
                <div className="mt-400 flex items-center justify-between gap-200">
                  <span className="text-200 text-muted-foreground">
                    Ganztägige Buchung
                  </span>
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => void bookDesk(desk)}
                    className="rounded-md bg-primary px-300 py-200 text-300 font-medium text-primary-foreground transition hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Schreibtisch buchen
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
