/*
 * The stand-in visitor app's own labels in the previewed language. Navigation and Pages do not exist yet (M6), so
 * the menu is a default one; its labels follow the language as a visitor app would. Greek and English, English
 * otherwise.
 */

export interface PreviewStrings {
  home: string;
  places: string;
  pois: string;
  routes: string;
  guides: string;
  events: string;
  search: string;
  searchPlaceholder: string;
  highlights: string;
  seeAll: string;
  menu: string;
  back: string;
  noResults: string;
  nothingYet: string;
  nothingInMode: string;
  language: string;
  play: string;
  playVideo: string;
  stops: string;
  stopOf: (n: number, total: number) => string;
  previous: string;
  next: string;
  viewDetails: string;
  directions: string;
  readMore: string;
  readLess: string;
  routeMap: string;
  openMap: string;
  closeMap: string;
  startRoute: string;
  startPoint: string;
  endPoint: string;
  finish: string;
  close: string;
  stopsCount: (n: number) => string;
  km: string;
  duration: (minutes: number) => string;
  routeType: Record<"INDOOR" | "OUTDOOR", string>;
  difficulty: Record<"EASY" | "MODERATE" | "DEMANDING", string>;
  mode: Record<"WALKING" | "HIKING" | "BIKING" | "CAR" | "SAILING", string>;
  loop: string;
}

const EN: PreviewStrings = {
  home: "Home",
  places: "Places",
  pois: "Points of interest",
  routes: "Routes",
  guides: "Guides",
  events: "Events",
  search: "Search",
  searchPlaceholder: "Search titles, summaries, and exhibit numbers",
  highlights: "Highlights",
  seeAll: "See all",
  menu: "Menu",
  back: "Back",
  noResults: "No results.",
  nothingYet: "Nothing here yet.",
  nothingInMode: "Nothing to show yet in this mode.",
  language: "Language",
  play: "Play",
  playVideo: "Play video",
  stops: "Stops",
  stopOf: (n, total) => `Stop ${n} of ${total}`,
  previous: "Previous",
  next: "Next",
  viewDetails: "View details",
  directions: "Directions",
  readMore: "Read more",
  readLess: "Show less",
  routeMap: "Route map",
  openMap: "Open map",
  closeMap: "Close map",
  startRoute: "Start the route",
  startPoint: "Starting point",
  endPoint: "Finish",
  finish: "Finish",
  close: "Close",
  stopsCount: (n) => `${n} ${n === 1 ? "stop" : "stops"}`,
  km: "km",
  duration: (m) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ""}`),
  routeType: { INDOOR: "Indoor", OUTDOOR: "Outdoor" },
  difficulty: { EASY: "Easy", MODERATE: "Moderate", DEMANDING: "Demanding" },
  mode: { WALKING: "Walking", HIKING: "Hiking", BIKING: "Cycling", CAR: "By car", SAILING: "Sailing" },
  loop: "Loop",
};

const EL: PreviewStrings = {
  home: "Αρχική",
  places: "Τόποι",
  pois: "Σημεία",
  routes: "Διαδρομές",
  guides: "Οδηγοί",
  events: "Εκδηλώσεις",
  search: "Αναζήτηση",
  searchPlaceholder: "Αναζήτηση σε τίτλους, περιλήψεις και αριθμούς εκθεμάτων",
  highlights: "Ξεχωριστά",
  seeAll: "Όλα",
  menu: "Μενού",
  back: "Πίσω",
  noResults: "Κανένα αποτέλεσμα.",
  nothingYet: "Τίποτα ακόμη.",
  nothingInMode: "Τίποτα για προβολή ακόμη.",
  language: "Γλώσσα",
  play: "Αναπαραγωγή",
  playVideo: "Αναπαραγωγή βίντεο",
  stops: "Στάσεις",
  stopOf: (n, total) => `Στάση ${n} από ${total}`,
  previous: "Προηγούμενη",
  next: "Επόμενη",
  viewDetails: "Λεπτομέρειες",
  directions: "Οδηγίες",
  readMore: "Περισσότερα",
  readLess: "Λιγότερα",
  routeMap: "Χάρτης διαδρομής",
  openMap: "Άνοιγμα χάρτη",
  closeMap: "Κλείσιμο χάρτη",
  startRoute: "Ξεκινήστε τη διαδρομή",
  startPoint: "Σημείο εκκίνησης",
  endPoint: "Τερματισμός",
  finish: "Τέλος",
  close: "Κλείσιμο",
  stopsCount: (n) => `${n} ${n === 1 ? "στάση" : "στάσεις"}`,
  km: "χλμ",
  duration: (m) => (m < 60 ? `${m} λεπ.` : `${Math.floor(m / 60)} ώρ.${m % 60 ? ` ${m % 60} λεπ.` : ""}`),
  routeType: { INDOOR: "Εσωτερική", OUTDOOR: "Υπαίθρια" },
  difficulty: { EASY: "Εύκολη", MODERATE: "Μέτρια", DEMANDING: "Απαιτητική" },
  mode: { WALKING: "Περπάτημα", HIKING: "Πεζοπορία", BIKING: "Ποδήλατο", CAR: "Με αυτοκίνητο", SAILING: "Ιστιοπλοΐα" },
  loop: "Κυκλική",
};

export function previewStrings(languageCode: string | null | undefined): PreviewStrings {
  return languageCode === "el" ? EL : EN;
}
