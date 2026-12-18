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
  feedback: string;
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
  /** The region home (D-138). */
  photos: string;
  map: string;
  place: string;
  guide: string;
  /** "All (n)", in the gender of what is counted: Greek has Όλα, Όλες, Όλοι. */
  allCount: (n: number, gender?: "n" | "f" | "m") => string;
  placesCount: (n: number) => string;
  readMoreLong: string;
  poisLong: string;
  poisShort: (n: number) => string;
  shownOf: (n: number, total: number) => string;
  and: string;
  routesIntro: string;
  guidesN: (n: number) => string;
  guidesIntro: string;
  eventsIntro: string;
  photosN: (n: number) => string;
  allPhotos: string;
  photoOf: (i: number, n: number) => string;
  route: string;
  includes: string;
  poisN: (n: number) => string;
  routesN: (n: number) => string;
  eventsN: (n: number) => string;
  /** The route page of the network styles (D-140). */
  distance: string;
  stopsLabel: string;
  typeLabel: string;
  categoryLabel: string;
  about: string;
  visit: string;
  accessibility: string;
  beforeStart: string;
  stopsInOrder: (n: number) => string;
  startStop: string;
  endStop: string;
  stopN: (n: number) => string;
  inGuide: string;
  startLetter: string;
  endLetter: string;
  /** The kiosk of the network styles (D-141). */
  kioskHome: string;
  otherAreas: string;
  clear: string;
  tapCard: string;
  tapResult: string;
  tapAgain: string;
  all: string;
  allCategories: string;
  results: string;
  resultsN: (n: number) => string;
  mapOf: (title: string) => string;
  poi: string;
  event: string;
  chooseArea: string;
  dates: string;
  contents: string;
  seeAlso: string;
  nothingHere: string;
  /** The web map (D-148). */
  noMatch: string;
  clearFilters: string;
  /** The Gallery House phone (D-149). */
  museum: string;
  floorsN: (n: number) => string;
  roomsN: (n: number) => string;
  /** "Rooms" before their numbers: "Rooms 1–4". */
  roomsLabel: string;
  openToday: string;
  scanExhibit: string;
  scanHint: string;
  typeCode: string;
  exhibits: string;
  exhibitsN: (n: number) => string;
  withAudio: string;
  floorPlan: string;
  openPlan: string;
  collection: string;
  scan: string;
  exhibitCode: string;
  codePlaceholder: string;
  cameraNote: string;
  codeNotFound: (code: string) => string;
  open: string;
  /** The Gallery House floor plan (D-150). */
  tapRoom: string;
  room: string;
  exhibit: string;
  /** The Gallery House guides list (D-151). */
  museumGuidesIntro: string;
  /** The Gallery House collection (D-153). */
  searchNameOrCode: string;
  /** The Gallery House web (D-155). */
  theCollection: string;
  seeOnPlan: string;
  openPlanLink: string;
  inMuseumPhone: string;
  scanLabelHint: string;
  guideQrNote: string;
  zoomIn: string;
  zoomOut: string;
  allExhibitsN: (n: number) => string;
  collectionLine: (exhibits: number, rooms: number, floors: number) => string;
  /** The Gallery House exhibit page (D-154). */
  scanned: string;
  audioDescription: string;
  pause: string;
  nextOnRoute: string;
  facts: string;
  codeLabel: string;
  location: string;
  whereIsIt: string;
  sameRoom: string;
  showingNofM: (n: number, m: number) => string;
  moreExhibits: string;
  noExhibitMatch: string;
  /** The Gallery House guide page (D-152). */
  startGuide: string;
  whereInMuseum: string;
  nOfM: (n: number, m: number) => string;
  allGuideExhibits: (n: number) => string;
  allRooms: string;
  listen: string;
  onMap: string;
  onTheseRoutes: string;
  stopOnRoute: (n: number, title: string) => string;
  stopOfShort: (n: number, total: number) => string;
  until: string;
  cancelled: string;
  moreDates: string;
  book: string;
  pointsChip: string;
  searchArea: string;
  whenThere: string;
  where: string;
  partOf: string;
  audio: string;
  video: string;
}

const EN: PreviewStrings = {
  feedback: "Feedback",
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
  photos: "Photos",
  map: "Map",
  place: "Place",
  guide: "Guide",
  allCount: (n) => `All (${n})`,
  placesCount: (n) => `${n} ${n === 1 ? "point of interest" : "points of interest"}`,
  readMoreLong: "Read more",
  poisLong: "Points of interest",
  poisShort: (n) => `${n} ${n === 1 ? "point" : "points"}`,
  shownOf: (n, total) => `Showing ${n} of ${total}`,
  and: "and",
  routesIntro: "Every route passes points of interest of the area.",
  guidesN: (n) => `${n} ${n === 1 ? "guide" : "guides"}`,
  guidesIntro: "Each guide brings together points of interest, routes and events.",
  eventsIntro: "The coming events of the area, by month.",
  photosN: (n) => `${n} ${n === 1 ? "photo" : "photos"}`,
  allPhotos: "All photos",
  photoOf: (i, n) => `Photo ${i} of ${n}`,
  distance: "Distance",
  stopsLabel: "Stops",
  typeLabel: "Type",
  categoryLabel: "Category",
  about: "About",
  visit: "Visit",
  accessibility: "Accessibility",
  beforeStart: "Before you start",
  stopsInOrder: (n) => `${n} ${n === 1 ? "stop" : "stops"}, in order`,
  startStop: "Start",
  endStop: "Finish",
  stopN: (n) => `Stop ${n}`,
  inGuide: "Included in the guide",
  startLetter: "S",
  endLetter: "F",
  kioskHome: "Home",
  otherAreas: "Other areas",
  clear: "Clear",
  tapCard: "Touch a card to see more",
  tapResult: "Touch a result to see it on the map",
  tapAgain: "Touch it again to open it",
  all: "All",
  allCategories: "All categories",
  results: "Results",
  resultsN: (n) => `${n} ${n === 1 ? "result" : "results"}`,
  mapOf: (title) => `${title} · Map`,
  poi: "Point of interest",
  event: "Event",
  chooseArea: "Choose an area to start",
  dates: "Dates",
  contents: "Contents",
  seeAlso: "See also",
  nothingHere: "Nothing here yet.",
  noMatch: "Nothing matches these filters.",
  clearFilters: "Clear filters",
  museum: "Museum",
  floorsN: (n) => `${n} ${n === 1 ? "floor" : "floors"}`,
  roomsN: (n) => `${n} ${n === 1 ? "room" : "rooms"}`,
  roomsLabel: "Rooms",
  openToday: "Open today",
  scanExhibit: "Scan an exhibit",
  scanHint: "Point the camera at the QR code on the label",
  typeCode: "or type the exhibit's code",
  exhibits: "Exhibits",
  exhibitsN: (n) => `${n} ${n === 1 ? "exhibit" : "exhibits"}`,
  withAudio: "With audio",
  floorPlan: "Floor plan",
  openPlan: "Open",
  collection: "Collection",
  scan: "Scan",
  exhibitCode: "Exhibit code",
  codePlaceholder: "e.g. 214",
  cameraNote: "In the app, the camera opens here to scan the label's QR code.",
  codeNotFound: (code) => `No exhibit has the code ${code}.`,
  open: "Open",
  tapRoom: "Tap a room",
  room: "Room",
  exhibit: "Exhibit",
  searchNameOrCode: "Search by name or code",
  theCollection: "The collection",
  seeOnPlan: "See on the floor plan",
  openPlanLink: "Open the floor plan",
  inMuseumPhone: "In the museum, with your phone",
  scanLabelHint: "Scan an exhibit's label for its text and audio in your language.",
  guideQrNote: "On your phone: scan the QR code at the entrance",
  zoomIn: "Zoom in",
  zoomOut: "Zoom out",
  allExhibitsN: (n) => `All exhibits (${n})`,
  collectionLine: (e, r, f) =>
    [`${e} ${e === 1 ? "exhibit" : "exhibits"}`, r ? `in ${r} ${r === 1 ? "room" : "rooms"}` : null, f > 1 ? `on ${f} floors` : null].filter(Boolean).join(" "),
  scanned: "Scanned",
  audioDescription: "Audio description",
  pause: "Pause",
  nextOnRoute: "Next on the route",
  facts: "Details",
  codeLabel: "Code",
  location: "Location",
  whereIsIt: "Where it is",
  sameRoom: "In the same room",
  showingNofM: (n, m) => `Showing ${n} of ${m} exhibits`,
  moreExhibits: "More exhibits",
  noExhibitMatch: "No exhibit matches these filters.",
  startGuide: "Start the guide",
  whereInMuseum: "Where in the museum",
  nOfM: (n, m) => `${n} of ${m}`,
  allGuideExhibits: (n) => `All the guide's exhibits (${n})`,
  museumGuidesIntro: "Each guide gathers exhibits, routes and events into one visit, for one audience or one purpose.",
  allRooms: "All rooms",
  listen: "Listen",
  onMap: "On the map",
  onTheseRoutes: "On these routes",
  stopOnRoute: (n, title) => `Stop ${n} on “${title}”`,
  stopOfShort: (n, total) => `stop ${n} of ${total}`,
  until: "until",
  cancelled: "Cancelled",
  moreDates: "Other dates",
  book: "Book",
  pointsChip: "Points",
  searchArea: "Search this area",
  whenThere: "When you are there",
  where: "Where",
  partOf: "Part of",
  audio: "Audio narration",
  video: "Video",
  route: "Route",
  includes: "Includes",
  poisN: (n) => `${n} ${n === 1 ? "point" : "points"}`,
  routesN: (n) => `${n} ${n === 1 ? "route" : "routes"}`,
  eventsN: (n) => `${n} ${n === 1 ? "event" : "events"}`,
};

const EL: PreviewStrings = {
  feedback: "Σχόλια",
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
  photos: "Φωτογραφίες",
  map: "Χάρτης",
  place: "Τόπος",
  guide: "Οδηγός",
  allCount: (n, gender = "n") => `${{ n: "Όλα", f: "Όλες", m: "Όλοι" }[gender]} (${n})`,
  placesCount: (n) => `${n} ${n === 1 ? "σημείο" : "σημεία"} ενδιαφέροντος`,
  readMoreLong: "Διαβάστε περισσότερα",
  poisLong: "Σημεία ενδιαφέροντος",
  poisShort: (n) => `${n} ${n === 1 ? "σημείο" : "σημεία"}`,
  shownOf: (n, total) => `Εμφανίζονται ${n} από ${total}`,
  and: "και",
  routesIntro: "Κάθε διαδρομή περνά από σημεία ενδιαφέροντος της περιοχής.",
  guidesN: (n) => `${n} ${n === 1 ? "οδηγός" : "οδηγοί"}`,
  guidesIntro: "Κάθε οδηγός συγκεντρώνει σημεία ενδιαφέροντος, διαδρομές και εκδηλώσεις.",
  eventsIntro: "Οι επόμενες εκδηλώσεις της περιοχής, ανά μήνα.",
  photosN: (n) => `${n} ${n === 1 ? "φωτογραφία" : "φωτογραφίες"}`,
  allPhotos: "Όλες οι φωτογραφίες",
  photoOf: (i, n) => `Φωτογραφία ${i} από ${n}`,
  distance: "Απόσταση",
  stopsLabel: "Στάσεις",
  typeLabel: "Τύπος",
  categoryLabel: "Κατηγορία",
  about: "Σχετικά",
  visit: "Επίσκεψη",
  accessibility: "Προσβασιμότητα",
  beforeStart: "Πριν ξεκινήσετε",
  stopsInOrder: (n) => `${n} ${n === 1 ? "στάση" : "στάσεις"}, με τη σειρά`,
  startStop: "Αφετηρία",
  endStop: "Τέρμα",
  stopN: (n) => `Στάση ${n}`,
  inGuide: "Περιλαμβάνεται στον οδηγό",
  startLetter: "Α",
  endLetter: "Τ",
  kioskHome: "Αρχή",
  otherAreas: "Άλλες περιοχές",
  clear: "Καθαρισμός",
  tapCard: "Αγγίξτε μια κάρτα για να δείτε περισσότερα",
  tapResult: "Αγγίξτε ένα αποτέλεσμα για να το δείτε στον χάρτη",
  tapAgain: "Αγγίξτε το ξανά για να το ανοίξετε",
  all: "Όλα",
  allCategories: "Όλες οι κατηγορίες",
  results: "Αποτελέσματα",
  resultsN: (n) => `${n} ${n === 1 ? "αποτέλεσμα" : "αποτελέσματα"}`,
  mapOf: (title) => `${title} · Χάρτης`,
  poi: "Σημείο ενδιαφέροντος",
  event: "Εκδήλωση",
  chooseArea: "Επιλέξτε μια περιοχή για να ξεκινήσετε",
  dates: "Ημερομηνίες",
  contents: "Περιεχόμενα",
  seeAlso: "Δείτε επίσης",
  nothingHere: "Δεν υπάρχει τίποτα ακόμη.",
  noMatch: "Δεν βρέθηκε κάτι με αυτά τα φίλτρα.",
  clearFilters: "Καθαρισμός φίλτρων",
  museum: "Μουσείο",
  floorsN: (n) => `${n} ${n === 1 ? "όροφος" : "όροφοι"}`,
  roomsN: (n) => `${n} ${n === 1 ? "αίθουσα" : "αίθουσες"}`,
  roomsLabel: "Αίθουσες",
  openToday: "Ανοιχτά σήμερα",
  scanExhibit: "Σαρώστε ένα έκθεμα",
  scanHint: "Στρέψτε την κάμερα στο QR της ετικέτας",
  typeCode: "ή πληκτρολογήστε τον κωδικό του εκθέματος",
  exhibits: "Εκθέματα",
  exhibitsN: (n) => `${n} ${n === 1 ? "έκθεμα" : "εκθέματα"}`,
  withAudio: "Με ήχο",
  floorPlan: "Κάτοψη",
  openPlan: "Άνοιγμα",
  collection: "Συλλογή",
  scan: "Σάρωση",
  exhibitCode: "Κωδικός εκθέματος",
  codePlaceholder: "π.χ. 214",
  cameraNote: "Στην εφαρμογή, εδώ ανοίγει η κάμερα για να σαρώσετε το QR της ετικέτας.",
  codeNotFound: (code) => `Κανένα έκθεμα δεν έχει τον κωδικό ${code}.`,
  open: "Άνοιγμα",
  tapRoom: "Πατήστε μια αίθουσα",
  room: "Αίθουσα",
  exhibit: "Έκθεμα",
  searchNameOrCode: "Αναζήτηση με όνομα ή κωδικό",
  theCollection: "Η συλλογή",
  seeOnPlan: "Δείτε στην κάτοψη",
  openPlanLink: "Άνοιγμα κάτοψης",
  inMuseumPhone: "Στο μουσείο, με το κινητό σας",
  scanLabelHint: "Σαρώστε την ετικέτα ενός εκθέματος για κείμενο και ήχο στη γλώσσα σας.",
  guideQrNote: "Στο κινητό: σαρώστε το QR στην είσοδο",
  zoomIn: "Μεγέθυνση",
  zoomOut: "Σμίκρυνση",
  allExhibitsN: (n) => `Όλα τα εκθέματα (${n})`,
  collectionLine: (e, r, f) =>
    [`${e} ${e === 1 ? "έκθεμα" : "εκθέματα"}`, r ? `σε ${r} ${r === 1 ? "αίθουσα" : "αίθουσες"}` : null, f > 1 ? `και ${f} ορόφους` : null].filter(Boolean).join(" "),
  scanned: "Σαρώθηκε",
  audioDescription: "Ηχητική περιγραφή",
  pause: "Παύση",
  nextOnRoute: "Επόμενο στη διαδρομή",
  facts: "Στοιχεία",
  codeLabel: "Κωδικός",
  location: "Θέση",
  whereIsIt: "Πού βρίσκεται",
  sameRoom: "Στην ίδια αίθουσα",
  showingNofM: (n, m) => `Εμφανίζονται ${n} από ${m} εκθέματα`,
  moreExhibits: "Περισσότερα εκθέματα",
  noExhibitMatch: "Δεν βρέθηκε έκθεμα με αυτά τα φίλτρα.",
  startGuide: "Ξεκινήστε τον οδηγό",
  whereInMuseum: "Πού στο μουσείο",
  nOfM: (n, m) => `${n} από ${m}`,
  allGuideExhibits: (n) => `Όλα τα εκθέματα του οδηγού (${n})`,
  museumGuidesIntro: "Κάθε οδηγός μαζεύει εκθέματα, διαδρομές και εκδηλώσεις σε μία επίσκεψη, για ένα κοινό ή έναν σκοπό.",
  allRooms: "Όλες οι αίθουσες",
  listen: "Ακούστε",
  onMap: "Στον χάρτη",
  onTheseRoutes: "Σε αυτές τις διαδρομές",
  stopOnRoute: (n, title) => `Στάση ${n} στην «${title}»`,
  stopOfShort: (n, total) => `στάση ${n} από ${total}`,
  until: "έως",
  cancelled: "Ακυρώθηκε",
  moreDates: "Άλλες ημερομηνίες",
  book: "Κράτηση",
  pointsChip: "Σημεία",
  searchArea: "Αναζήτηση στην περιοχή",
  whenThere: "Όταν βρίσκεστε εκεί",
  where: "Πού",
  partOf: "Ανήκει σε",
  audio: "Αφήγηση",
  video: "Βίντεο",
  route: "Διαδρομή",
  includes: "Περιλαμβάνει",
  poisN: (n) => `${n} ${n === 1 ? "σημείο" : "σημεία"}`,
  routesN: (n) => `${n} ${n === 1 ? "διαδρομή" : "διαδρομές"}`,
  eventsN: (n) => `${n} ${n === 1 ? "εκδήλωση" : "εκδηλώσεις"}`,
};

export function previewStrings(languageCode: string | null | undefined): PreviewStrings {
  return languageCode === "el" ? EL : EN;
}
