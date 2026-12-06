import { getDb, type RecorderDraft } from './idb';

const KEY = 'current';

export async function saveDraft(draft: RecorderDraft): Promise<void> {
  await (await getDb()).put('drafts', draft, KEY);
}

export async function loadDraft(): Promise<RecorderDraft | undefined> {
  return (await getDb()).get('drafts', KEY);
}

export async function clearDraft(): Promise<void> {
  await (await getDb()).delete('drafts', KEY);
}
