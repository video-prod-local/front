export type LicenseStatusName = 'unlicensed' | 'active' | 'trial' | 'expired' | 'invalid';

export interface LicenseStatus {
  status: LicenseStatusName;
  plan: 'trial' | 'pro' | 'team' | null;
  holder: string | null;
  licenseId: string | null;
  issuedAt: string | null;
  expiresAt: string | null;
  daysLeft: number | null;
  features: string[];
  machineBound: boolean;
  machineFingerprint: string;
  enforcement: 'off' | 'warn' | 'strict';
  reason: string | null;
  message: string;
}
