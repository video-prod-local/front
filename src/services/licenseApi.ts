import { deleteData, getData, postData } from './apiClient.ts';
import type { LicenseStatus } from '../types/license.ts';

export const licenseApi = {
  status(): Promise<LicenseStatus> {
    return getData<LicenseStatus>('/license');
  },
  activate(key: string): Promise<LicenseStatus> {
    return postData<LicenseStatus>('/license/activate', { key });
  },
  remove(): Promise<LicenseStatus> {
    return deleteData<LicenseStatus>('/license');
  },
};
