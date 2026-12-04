import type { DeskRecord, EmployeeRecord } from '@rayfin-app/shared';

import type { AppClient } from '@/lib/rayfin-client';
import { OFFICE_DESKS, OFFICE_EMPLOYEES } from '@/lib/office-inventory';

const CREATE_CHUNK = 8;

export type OfficeSeedResult = {
  desksCreated: number;
  employeesCreated: number;
};

async function createInChunks<T>(
  items: T[],
  createOne: (item: T) => Promise<unknown>
): Promise<number> {
  let created = 0;

  for (let offset = 0; offset < items.length; offset += CREATE_CHUNK) {
    const chunk = items.slice(offset, offset + CREATE_CHUNK);
    await Promise.all(chunk.map((item) => createOne(item)));
    created += chunk.length;
  }

  return created;
}

/** Idempotently create the office desk layout and employee directory. */
export async function seedOfficeData(
  client: AppClient,
  existingDesks: DeskRecord[],
  existingEmployees: EmployeeRecord[]
): Promise<OfficeSeedResult> {
  const knownDeskNames = new Set(existingDesks.map((desk) => desk.name));
  const knownEmails = new Set(
    existingEmployees.map((employee) => employee.email.toLowerCase())
  );

  const missingDesks = OFFICE_DESKS.filter(
    (desk) => !knownDeskNames.has(desk.name)
  );
  const missingEmployees = OFFICE_EMPLOYEES.filter(
    (employee) => !knownEmails.has(employee.email.toLowerCase())
  );

  const desksCreated = await createInChunks(missingDesks, (desk) =>
    client.data.Desk.create({
      name: desk.name,
      location: desk.location,
    })
  );

  const employeesCreated = await createInChunks(missingEmployees, (employee) =>
    client.data.Employee.create({
      firstName: employee.firstName,
      lastName: employee.lastName,
      email: employee.email,
    })
  );

  return { desksCreated, employeesCreated };
}
