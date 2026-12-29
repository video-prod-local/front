import { getData, postData } from './apiClient.ts';
import type { ApiListResponse } from '../types/api.ts';
import type { JobRecord, JobStatus, JobType } from '../types/job.ts';

export interface JobListParams {
  type?: JobType;
  status?: JobStatus;
  generationId?: string;
  projectId?: string;
  limit?: number;
  cursor?: string;
}

export const jobApi = {
  list(params: JobListParams = {}): Promise<ApiListResponse<JobRecord>> {
    return getData<ApiListResponse<JobRecord>>('/jobs', { params });
  },
  cancel(jobId: string): Promise<JobRecord> {
    return postData<JobRecord>(`/jobs/${encodeURIComponent(jobId)}/cancel`, {});
  },
};
