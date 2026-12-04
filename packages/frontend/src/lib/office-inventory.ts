export type BuildingCode = 'N' | 'S';

export type OfficeDeskSpec = {
  name: string;
  location: string;
  building: BuildingCode;
  floor: number;
  deskNumber: number;
};

export type OfficeEmployeeSpec = {
  firstName: string;
  lastName: string;
  email: string;
};

const BUILDING_LABEL: Record<BuildingCode, string> = {
  N: 'Nordgebäude',
  S: 'Südgebäude',
};

export const OFFICE_BUILDINGS: BuildingCode[] = ['N', 'S'];
export const OFFICE_FLOORS = [1, 2, 3, 4] as const;
export const DESKS_PER_FLOOR = 20;

/** Desk codes follow BuildingFloor.DeskNumber — e.g. S1.13. */
export function buildOfficeDesks(): OfficeDeskSpec[] {
  const desks: OfficeDeskSpec[] = [];

  for (const building of OFFICE_BUILDINGS) {
    for (const floor of OFFICE_FLOORS) {
      for (let deskNumber = 1; deskNumber <= DESKS_PER_FLOOR; deskNumber += 1) {
        desks.push({
          name: `${building}${floor}.${deskNumber}`,
          location: `${BUILDING_LABEL[building]}, Etage ${floor}`,
          building,
          floor,
          deskNumber,
        });
      }
    }
  }

  return desks;
}

const FIRST_NAMES = [
  'Ava',
  'Noah',
  'Mia',
  'Liam',
  'Sofia',
  'Ethan',
  'Isla',
  'Lucas',
  'Emma',
  'Owen',
  'Chloe',
  'Leo',
  'Grace',
  'Henry',
  'Zoe',
  'Jack',
  'Nora',
  'Eli',
  'Hannah',
  'Mason',
  'Lily',
  'James',
  'Ella',
  'Ben',
  'Aria',
] as const;

const LAST_NAMES = [
  'Miller',
  'Schmidt',
  'Weber',
  'Fischer',
  'Wagner',
  'Becker',
  'Hoffmann',
  'Schäfer',
  'Koch',
  'Bauer',
  'Richter',
  'Klein',
  'Wolf',
  'Schröder',
  'Neumann',
  'Schwarz',
  'Zimmermann',
  'Braun',
  'Krüger',
  'Hofmann',
  'Hartmann',
  'Lange',
  'Schmitt',
  'Werner',
  'Schmitz',
] as const;

function toEmailLocalPart(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '');
}

/** Seeded employees: the signed-in user plus fifty directory accounts. */
export function buildOfficeEmployees(): OfficeEmployeeSpec[] {
  const employees: OfficeEmployeeSpec[] = [
    {
      firstName: 'Sanjiv',
      lastName: 'Pradhanang',
      email: 'sanjiv.pradhanang@fielmann.com',
    },
  ];
  const usedEmails = new Set(
    employees.map((employee) => employee.email.toLowerCase())
  );

  for (let index = 0; index < 50; index += 1) {
    const firstName = FIRST_NAMES[index % FIRST_NAMES.length]!;
    const lastName =
      LAST_NAMES[Math.floor(index / FIRST_NAMES.length) % LAST_NAMES.length]!;
    let email = `${toEmailLocalPart(firstName)}.${toEmailLocalPart(lastName)}@company.com`;

    if (usedEmails.has(email)) {
      email = `${toEmailLocalPart(firstName)}.${toEmailLocalPart(lastName)}${index + 1}@company.com`;
    }

    usedEmails.add(email);
    employees.push({ firstName, lastName, email });
  }

  return employees;
}

export const OFFICE_DESKS = buildOfficeDesks();
export const OFFICE_EMPLOYEES = buildOfficeEmployees();
