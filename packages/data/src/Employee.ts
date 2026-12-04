import { authenticated, email, entity, text } from '@microsoft/rayfin-core';

@entity()
@authenticated('*')
export class Employee {
  @text({ min: 1, max: 60 }) firstName!: string;
  @text({ min: 1, max: 60 }) lastName!: string;
  @email({ unique: true, max: 120 }) email!: string;
}
