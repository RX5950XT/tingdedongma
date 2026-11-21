import type { MarkKind } from '../shared/api';

/** CSS class per mark kind (styles in index.css; shapes differ, not only colours). */
export const MARK_CLASS: Record<MarkKind, string> = {
  jargon: 'mark-jargon',
  maybe_jargon: 'mark-maybe',
  pressure: 'mark-pressure',
};
