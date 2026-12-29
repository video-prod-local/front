export type ApiKeyCategory = 'text' | 'video' | 'image' | 'audio' | 'hub' | 'cloud';

export interface ApiKeyProviderView {
  id: string;
  name: string;
  category: ApiKeyCategory;
  description: string;
  docsUrl: string;
  configured: boolean;
  masked: string | null;
  updatedAt: string | null;
}

export interface ApiKeysListResult {
  providers: ApiKeyProviderView[];
  note: string;
}
