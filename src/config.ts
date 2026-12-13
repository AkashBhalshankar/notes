export const APP_NAME = 'A1Notes';
export const TAGLINE = 'Your brain, on sticky notes';
/** Shown on the privacy page. Set before publishing; leave empty to point people to the store listing. */
export const PRIVACY_CONTACT = '';
export const PRIVACY_UPDATED = '13 December 2026';
/**
 * Address of the A1Notes share Worker (see worker/README.md), for example 'https://a1notes-share.yourname.workers.dev'.
 * Leave empty to hide link sharing: with it empty the app never sends a note anywhere. When you set it, also add the same
 * address to connect-src in public/_headers, and update the privacy page text.
 */
export const SHARE_API = '';
