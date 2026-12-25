/** Evening session settings (see PROGRAMME.md). */

/** A session day runs from this hour to the same hour the next day (local time). */
export const DAY_START_HOUR = 4

/** Duration of block 1 (tactics) and block 2 (played exercise). */
export const BLOCK_MINUTES = 10
/** Evenings aimed at per week (Monday to Sunday). */
export const EVENINGS_PER_WEEK = 5
/** "Soir de flemme": number of puzzles, then the evening is over. */
export const LAZY_PUZZLES = 5

/** Exercise A: pieces are locked for this long before my first move. */
export const PUZZLE_LOCK_SECONDS = 10
/** Exercise A: a missed puzzle comes back after this many days. */
export const PUZZLE_RETRY_DAYS = 3

/** Block 2 is the London System (on Chessable) from this evening of the week on, until it is done once. */
export const LONDON_FROM_EVENING = 3
