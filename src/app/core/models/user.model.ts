export interface ConsentUser {
  id: string;
  name: string;
  email: string;
  phone: string;
  initials: string;
  color: string;
  consentedTo: Record<string, string>;
}
