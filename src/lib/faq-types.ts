/**
 * Types of the FAQ subsystem.
 *
 * The FAQ is stored in two tabs of the same Google Sheet that already powers
 * the statistics:
 *
 *   FAQ         — one row per clarification
 *   FAQ_IMAGES  — one row per image, linked to a clarification by its ID
 *
 * Nothing here is hard-coded: the categories, the card names, the tags and
 * the heroes are all read from the spreadsheet.
 */

/** Publication status of an entry. */
export type FaqStatus = 'confirmed' | 'disputed' | 'draft' | 'archived';

/** Game mode a clarification applies to. */
export type FaqMode = 'all' | '1v1' | '2v2';

/** How the entries are ordered on the page. */
export type FaqSort = 'order' | 'updated' | 'alpha';

/** An image attached to a clarification. */
export interface FaqImage {
  /** ID of the clarification the image belongs to. */
  entryId: string;
  /** Direct public URL of the picture. */
  url: string;
  /** Optional caption. */
  caption: string | null;
  /** Manual order inside the entry. */
  order: number | null;
}

/** One clarification. */
export interface FaqEntry {
  /** Permanent identifier from the sheet (FAQ001, FAQ002, …). */
  id: string;
  /** Primary hero, or null for a general rule. */
  hero1: string | null;
  /** Secondary hero — set when the entry describes an interaction. */
  hero2: string | null;
  /** Normalized keys of the heroes involved (zero, one or two). */
  heroKeys: string[];
  /** Category as written in the sheet. */
  category: string | null;
  /** Relevant gameplay cards. */
  cards: string[];
  /** The question. */
  question: string;
  /** The answer — Markdown, rendered without any HTML. */
  answer: string;
  /** Where the ruling comes from. */
  source: string | null;
  /** Link behind the source, when the cell holds one. */
  sourceUrl: string | null;
  /** Publication status. */
  status: FaqStatus;
  /** Last update as an ISO date (YYYY-MM-DD). */
  updatedAt: string | null;
  /** Last update for display (DD.MM.YYYY). */
  updatedDisplay: string | null;
  /** Game mode the clarification applies to. */
  mode: FaqMode;
  /** Searchable keywords. */
  tags: string[];
  /** Manual order from the sheet. */
  order: number | null;
  /** Attached images, ordered. */
  images: FaqImage[];
  /** Lowercased haystack used by the search. */
  searchText: string;
}

/**
 * Problems found while reading the sheet.
 *
 * They never reach the page as errors — the FAQ keeps working — but they are
 * logged on the server so a broken row does not disappear silently.
 */
export interface FaqDiagnostics {
  /** Rows without ID, question, answer or status. */
  skippedRows: number;
  /** IDs that occur more than once. */
  duplicateIds: string[];
  /** Statuses that are not one of the four known values. */
  unknownStatuses: number;
  /** Dates that could not be understood. */
  invalidDates: number;
  /** Image URLs with an unsafe protocol or an unparsable value. */
  invalidImageUrls: number;
  /** Images that point at an unknown or unpublished ID. */
  orphanImages: number;
  /** Rows that are published (confirmed or disputed). */
  published: number;
  /** Rows that are not published (draft, archived or unknown status). */
  hidden: number;
}

/** A hero in the FAQ selector. */
export interface FaqHero {
  /** Display name. */
  name: string;
  /** Normalized key. */
  key: string;
  /** Portrait URL from the IMAGES tab. */
  image: string | null;
  /** True for fan-made characters. */
  homebrew: boolean;
  /** Number of published clarifications about this hero. */
  entries: number;
}

/** A hero pair that has recorded interactions. */
export interface FaqPair {
  /** First hero (display name). */
  a: string;
  /** Second hero (display name). */
  b: string;
  /** Number of clarifications about this pair. */
  count: number;
}

/** Everything the FAQ page needs. */
export interface FaqPayload {
  /** Published entries only (confirmed + disputed). */
  entries: FaqEntry[];
  /** Every hero known to the app, with the number of clarifications. */
  heroes: FaqHero[];
  /** Hero pairs that have recorded interactions. */
  pairs: FaqPair[];
  /** Dynamic lists built from the sheet. */
  facets: {
    categories: string[];
    cards: string[];
    tags: string[];
  };
  /** Summary numbers for the header. */
  meta: {
    source: string;
    fetchedAt: string;
    total: number;
    heroCount: number;
    lastUpdated: string | null;
  };
  /** Problems found while reading the sheet. */
  diagnostics: FaqDiagnostics;
}

/** Result of loading the FAQ. */
export interface FaqLoadResult {
  payload: FaqPayload | null;
  /** 'ok' — the sheet was read; 'empty' — the sheet exists but has no rows. */
  state: 'ok' | 'empty' | 'error';
  /** Russian message shown when the FAQ cannot be loaded. */
  message: string | null;
}
