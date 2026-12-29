import { deleteData, getData, patchData, postData } from './apiClient.ts';
import type { CharacterCreatePayload, CharacterView } from '../types/character.ts';

export const characterApi = {
  list(): Promise<{ items: CharacterView[] }> {
    return getData<{ items: CharacterView[] }>('/characters');
  },
  create(payload: CharacterCreatePayload): Promise<CharacterView> {
    return postData<CharacterView>('/characters', payload);
  },
  update(characterId: string, payload: Partial<CharacterCreatePayload>): Promise<CharacterView> {
    return patchData<CharacterView>(`/characters/${encodeURIComponent(characterId)}`, payload);
  },
  remove(characterId: string): Promise<{ characterId: string; deleted: true }> {
    return deleteData<{ characterId: string; deleted: true }>(`/characters/${encodeURIComponent(characterId)}`);
  },
};
