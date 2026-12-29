export interface CharacterView {
  characterId: string;
  name: string;
  description: string;
  refAssetIds: string[];
  createdAt: string;
  updatedAt: string;
  version: number;
}

export interface CharacterCreatePayload {
  name: string;
  description?: string;
  refAssetIds?: string[];
}
