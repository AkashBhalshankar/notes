import { db } from '../../db/db';
import { DEFAULT_STYLES, type PostStyle } from './post';

export interface PostSettings { styles: PostStyle[]; hashtags: string; signature: string }

export async function loadPostSettings(): Promise<PostSettings> {
  const [s, h, g] = await db.settings.bulkGet(['postStyles', 'postHashtags', 'postSignature']);
  return {
    styles: Array.isArray(s?.value) && s.value.length ? (s.value as PostStyle[]) : DEFAULT_STYLES,
    hashtags: typeof h?.value === 'string' ? h.value : '',
    signature: typeof g?.value === 'string' ? g.value : '',
  };
}
export const savePostStyles = (v: PostStyle[]) => db.settings.put({ key: 'postStyles', value: v });
export const savePostHashtags = (v: string) => db.settings.put({ key: 'postHashtags', value: v });
export const savePostSignature = (v: string) => db.settings.put({ key: 'postSignature', value: v });
