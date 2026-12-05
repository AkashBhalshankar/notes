import { create } from 'zustand';
import { liveQuery } from 'dexie';
import { useEffect } from 'react';
import { db } from '../../db/db';
import type { Template } from '../../db/types';
import { BUILTINS } from './builtins';

export const useTemplates = create<{ user: Template[] }>(() => ({ user: [] }));

/** Built-ins first (code), then the user's own templates by order. */
export const allTemplates = (user = useTemplates.getState().user): Template[] => [...BUILTINS, ...user];
export const getTemplate = (id?: string): Template | undefined =>
  id ? allTemplates().find((t) => t.id === id) : undefined;

/** Keep the template cache in step with the database. Mount once. */
export function useTemplateSync() {
  useEffect(() => {
    const sub = liveQuery(() => db.templates.orderBy('order').toArray()).subscribe((user) => useTemplates.setState({ user }));
    return () => sub.unsubscribe();
  }, []);
}
