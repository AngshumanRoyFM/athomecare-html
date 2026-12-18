/**
 * AtHomeCare: find caregivers (search/index.html).
 *
 * - Care types and their filters follow the AtHomeCare app's /search (child, adult and senior care).
 *   Tutoring is new here, with the filters from care.com's tutoring search: subjects, smart search,
 *   search by name, rating, years of experience, professional skills and languages, plus its sort options.
 * - Every filter lives in the address, care.com style, so a search can be shared or saved:
 *   ?vertical=TUTORING&zipcode=70003&minPayRate=19&maxPayRate=29&sort=SORT_ORDER_RECOMMENDED_DESCENDING&subjects=ART
 * - The caregivers below are sample profiles. Nothing is fetched or sent anywhere yet.
 * - Saved caregivers and saved searches are kept in this browser (localStorage).
 */
(function () {
  "use strict";

  //-------------------------------------------------------//
  // Icons (Lucide, as in the app)
  //-------------------------------------------------------//
  var PATHS = {
    baby: '<path d="M9 12h.01"/><path d="M15 12h.01"/><path d="M10 16c.5.3 1.2.5 2 .5s1.5-.2 2-.5"/><path d="M19 6.3a9 9 0 0 1 1.8 3.9 2 2 0 0 1 0 3.6 9 9 0 0 1-17.6 0 2 2 0 0 1 0-3.6A9 9 0 0 1 12 3c2 0 3.5 1.1 3.5 2.5s-.9 2.5-2 2.5c-.8 0-1.5-.4-1.5-1"/>',
    accessibility: '<circle cx="16" cy="4" r="1"/><path d="m18 19 1-7-6 1"/><path d="m5 8 3-3 5.5 3-2.36 3.5"/><path d="M4.24 14.5a5 5 0 0 0 6.88 6"/><path d="M13.76 17.5a5 5 0 0 0-6.88-6"/>',
    handshake: '<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/><path d="M12 5 9.04 7.96a2.17 2.17 0 0 0 0 3.08c.82.82 2.13.85 3 .07l2.07-1.9a2.82 2.82 0 0 1 3.79 0l2.96 2.66"/><path d="m18 15-2-2"/><path d="m15 18-2-2"/>',
    cap: '<path d="M21.42 10.922a1 1 0 0 0-.019-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.908a2 2 0 0 0 1.66 0z"/><path d="M22 10v6"/><path d="M6 12.5V16a6 3 0 0 0 12 0v-3.5"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    chevron: '<path d="m6 9 6 6 6-6"/>',
    right: '<path d="m9 18 6-6-6-6"/>',
    x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
    sliders: '<line x1="21" x2="14" y1="4" y2="4"/><line x1="10" x2="3" y1="4" y2="4"/><line x1="21" x2="12" y1="12" y2="12"/><line x1="8" x2="3" y1="12" y2="12"/><line x1="21" x2="16" y1="20" y2="20"/><line x1="12" x2="3" y1="20" y2="20"/><line x1="14" x2="14" y1="2" y2="6"/><line x1="8" x2="8" y1="10" y2="14"/><line x1="16" x2="16" y1="18" y2="22"/>',
    locate: '<line x1="2" x2="5" y1="12" y2="12"/><line x1="19" x2="22" y1="12" y2="12"/><line x1="12" x2="12" y1="2" y2="5"/><line x1="12" x2="12" y1="19" y2="22"/><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="3"/>',
    money: '<rect width="20" height="12" x="2" y="6" rx="2"/><circle cx="12" cy="12" r="2"/><path d="M6 12h.01M18 12h.01"/>',
    pin: '<path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/>',
    heart: '<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>',
    verified: '<path d="M3.85 8.62a4 4 0 0 1 4.78-4.77 4 4 0 0 1 6.74 0 4 4 0 0 1 4.78 4.78 4 4 0 0 1 0 6.74 4 4 0 0 1-4.77 4.78 4 4 0 0 1-6.75 0 4 4 0 0 1-4.78-4.77 4 4 0 0 1 0-6.76Z"/><path d="m9 12 2 2 4-4"/>',
    calendar: '<path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/>',
    search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
    star: '<path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z"/>',
    briefcase: '<path d="M16 20V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/><rect width="20" height="14" x="2" y="6" rx="2"/>',
    book: '<path d="M12 7v14"/><path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z"/>'
  };

  function icon(name, size, cls, width) {
    return '<svg xmlns="http://www.w3.org/2000/svg" width="' + size + '" height="' + size + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="' + (width || 2) +
      '" stroke-linecap="round" stroke-linejoin="round"' + (cls ? ' class="' + cls + '"' : "") + ' aria-hidden="true">' + PATHS[name] + "</svg>";
  }

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; });
  }

  //-------------------------------------------------------//
  // Care types and their filters
  //-------------------------------------------------------//
  var LANGUAGES = ["Afrikaans", "Albanian", "Arabic", "Armenian", "Azerbaijani", "Belarusian", "Bengali", "Bosnian", "Bulgarian", "Cambodian", "Catalan", "Chinese (Mandarin)", "Croatian", "Czech", "Danish", "Dutch", "English", "Estonian", "Finnish", "French", "Georgian", "German", "Greek", "Hebrew", "Hindi", "Hungarian", "Icelandic", "Indonesian", "Italian", "Japanese", "Kazakh", "Korean", "Kurdish", "Laotian", "Latvian", "Lithuanian", "Malay", "Moldavian", "Mongolian", "Nepali", "Norwegian", "Persian", "Polish", "Portuguese", "Portuguese (Brazil)", "Punjabi", "Romanian", "Russian", "Serbian", "Serbo-Croatian", "Sesotho", "Sign language (ASL)", "Sign language (SEE)", "Sindhi", "Slovak", "Slovenian", "Somali", "Spanish", "Sudanese", "Swahili", "Swedish", "Tagalog", "Tajik", "Tamil", "Telugu", "Thai", "Tonga", "Turkish", "Ukrainian", "Urdu", "Uzbek", "Vietnamese", "Yiddish", "Zulu"];

  // The app's sort menu; tutoring uses care.com's
  var SORT_APP = [["NEAREST", "Nearest"], ["LOWEST_RATE", "Lowest rate"], ["HIGHEST_RATED", "Highest rated"], ["MOST_EXPERIENCE", "Most experience"]];
  var SORT_TUTORING = [
    ["SORT_ORDER_RECOMMENDED_DESCENDING", "Recommended"], ["SORT_ORDER_DISTANCE_ASCENDING", "Distance"],
    ["SORT_ORDER_PRICE_ASCENDING", "Price: Low to High"], ["SORT_ORDER_PRICE_DESCENDING", "Price: High to Low"],
    ["SORT_ORDER_RATING_DESCENDING", "Top Rated"]
  ];

  // care.com's subject codes (subjects=ART)
  var SUBJECTS = [
    ["ART", "Art"], ["BUSINESS", "Business"], ["DANCE", "Dance"], ["ENGLISH", "English"], ["MATH", "Math"],
    ["FOREIGN_LANGUAGE", "Foreign language"], ["MUSICAL_INSTRUMENTS", "Musical instruments"], ["MUSIC_DRAMA", "Music & drama"],
    ["SCIENCE", "Science"], ["SPECIAL_EDUCATION", "Special education"], ["SPORTS_FITNESS", "Sports & fitness"],
    ["TECHNOLOGY", "Computers"], ["TEST_PREP", "Test prep"]
  ];
  var SKILLS = [["AMERICAN_TUTORING_CERTIFIED", "American Tutoring Association certified"], ["CERTIFIED_TEACHER", "Certified teacher"], ["COLLEGE_EDUCATED", "College educated"]];

  var CARE = {
    CHILD_CARE: {
      label: "Child care", icon: "baby", one: "nanny and babysitter", many: "nannies and babysitters", pay: [10, 60], sort: SORT_APP,
      help: ["School pick-up and drop", "Homework help", "Cooking for the children", "Bath and bedtime", "Planning activities", "Light housekeeping"],
      qualities: ["Newborn experience", "Special-needs experience", "Graduate", "Comfortable with pets", "CPR / first aid trained", "Has own transport", "Non-smoker"]
    },
    ADULT_CARE: {
      label: "Adult care", icon: "accessibility", one: "match", many: "matches", pay: [10, 60], sort: SORT_APP,
      help: ["Personal care and hygiene", "Medicine reminders", "Meal prep", "Moving around and transfers", "Therapy and exercises", "Getting to work or a day programme", "Outings and social time", "Household tasks"],
      qualities: ["Special-needs experience", "Therapy aide experience", "Trained in lifting and transfers", "Behaviour support experience", "CPR / first aid trained", "Has own transport", "Non-smoker"]
    },
    SENIOR_CARE: {
      label: "Senior care", icon: "handshake", one: "senior carer", many: "senior carers", pay: [10, 60], sort: SORT_APP,
      help: ["Bathing and dressing", "Toileting and continence care", "Medicine reminders", "Meals and feeding", "Moving around and transfers", "Company and conversation", "Going to the doctor", "Light housekeeping", "Night-time care"],
      qualities: ["Nursing assistant (GDA) course", "Dementia care experience", "Trained in lifting and transfers", "Can cook", "CPR / first aid trained", "Has own transport", "Non-smoker"]
    },
    TUTORING: {
      label: "Tutoring", icon: "cap", one: "tutor", many: "tutors", pay: [8, 150], sort: SORT_TUTORING, tutoring: true
    }
  };
  var ORDER = ["CHILD_CARE", "ADULT_CARE", "SENIOR_CARE", "TUTORING"];
  // The sign-up flow's care types -> search's
  var FROM_SIGNUP = { "child-care": "CHILD_CARE", "adult-care": "ADULT_CARE", "senior-care": "SENIOR_CARE", "tutoring": "TUTORING" };

  //-------------------------------------------------------//
  // Sample caregivers (placeholders until the app's data is wired in)
  //-------------------------------------------------------//
  var M = "Metairie, Louisiana", K = "Kenner, Louisiana", N = "New Orleans, Louisiana", H = "Harahan, Louisiana";
  var PEOPLE = [
    { id: "c1", name: "Maya T.", care: ["CHILD_CARE"], rate: 18, city: M, miles: 0.6, years: 4, rating: 0, reviews: 0, hires: 0, days: [1, 2, 3, 4, 5],
      help: ["School pick-up and drop", "Homework help"], qualities: ["CPR / first aid trained", "Has own transport", "Non-smoker"], langs: ["English"],
      bio: "Former preschool assistant who loves crafts, story time and getting homework done before dinner." },
    { id: "c2", name: "Grace O.", care: ["CHILD_CARE"], rate: 22, city: K, miles: 4.2, years: 9, rating: 4.9, reviews: 14, hires: 6, days: [0, 1, 2, 3, 4, 5, 6],
      help: ["Bath and bedtime", "Cooking for the children", "Light housekeeping"], qualities: ["Newborn experience", "CPR / first aid trained", "Non-smoker"], langs: ["English", "French"],
      bio: "Nanny for nine years, including twins from newborn. Calm, organised and happy to help around the house." },
    { id: "c3", name: "Luis R.", care: ["CHILD_CARE", "TUTORING"], rate: 20, city: M, miles: 1.3, years: 3, rating: 4.6, reviews: 5, hires: 2, days: [1, 3, 5, 6],
      help: ["Homework help", "Planning activities"], qualities: ["Graduate", "Comfortable with pets"], langs: ["English", "Spanish"],
      subjects: ["MATH", "FOREIGN_LANGUAGE"], skills: ["COLLEGE_EDUCATED"],
      bio: "Engineering graduate and bilingual babysitter. I make math click with games and real-life examples." },
    { id: "c4", name: "Hannah W.", care: ["CHILD_CARE"], rate: 25, city: N, miles: 9.8, years: 6, rating: 5, reviews: 8, hires: 4, days: [2, 4, 6],
      help: ["School pick-up and drop", "Planning activities", "Bath and bedtime"], qualities: ["Special-needs experience", "CPR / first aid trained", "Has own transport"], langs: ["English", "Sign language (ASL)"],
      bio: "Special-education para by day, babysitter in the evenings. Experienced with autism and ADHD routines." },
    { id: "a1", name: "Darnell K.", care: ["ADULT_CARE"], rate: 21, city: M, miles: 0.9, years: 7, rating: 4.8, reviews: 6, hires: 3, days: [1, 2, 3, 4, 5],
      help: ["Personal care and hygiene", "Medicine reminders", "Getting to work or a day programme"], qualities: ["Trained in lifting and transfers", "Has own transport", "CPR / first aid trained"], langs: ["English"],
      bio: "Direct support professional who helps adults stay independent at home, at work and out in the community." },
    { id: "a2", name: "Priya S.", care: ["ADULT_CARE", "SENIOR_CARE"], rate: 24, city: K, miles: 5.1, years: 11, rating: 4.7, reviews: 19, hires: 9, days: [0, 1, 2, 3, 4, 5, 6],
      help: ["Therapy and exercises", "Meal prep", "Outings and social time", "Company and conversation", "Medicine reminders", "Meals and feeding"],
      qualities: ["Therapy aide experience", "Behaviour support experience", "Dementia care experience", "Can cook"], langs: ["English", "Hindi", "Punjabi"],
      bio: "Physical-therapy aide and caregiver. Patient, upbeat and great at keeping exercise plans on track." },
    { id: "s1", name: "Ruth A.", care: ["SENIOR_CARE"], rate: 19, city: H, miles: 3.4, years: 15, rating: 4.9, reviews: 22, hires: 12, days: [0, 2, 4, 6],
      help: ["Bathing and dressing", "Company and conversation", "Going to the doctor", "Night-time care"], qualities: ["Nursing assistant (GDA) course", "Dementia care experience", "Non-smoker"], langs: ["English"],
      bio: "Certified nursing assistant with fifteen years in home care and memory care. Gentle and dependable." },
    { id: "t1", name: "Anika B.", care: ["TUTORING"], rate: 35, city: N, miles: 8.7, years: 6, rating: 5, reviews: 11, hires: 7, days: [1, 2, 3, 4],
      subjects: ["MATH", "SCIENCE", "TEST_PREP"], skills: ["CERTIFIED_TEACHER", "COLLEGE_EDUCATED"], langs: ["English", "Bengali"], formats: ["Online", "In student’s home"],
      bio: "Certified high-school chemistry and algebra teacher. I help students prepare for the ACT, SAT and AP exams." },
    { id: "t2", name: "Marcus L.", care: ["TUTORING"], rate: 28, city: M, miles: 1.8, years: 4, rating: 4.7, reviews: 6, hires: 3, days: [0, 3, 5, 6],
      subjects: ["ENGLISH", "TEST_PREP", "BUSINESS"], skills: ["COLLEGE_EDUCATED"], langs: ["English"], formats: ["Online", "Learning center"],
      bio: "Writing coach and former debate captain. Essays, reading comprehension and college application help." },
    { id: "t3", name: "Sofia G.", care: ["TUTORING"], rate: 24, city: K, miles: 4.9, years: 8, rating: 4.9, reviews: 17, hires: 10, days: [1, 2, 4, 6],
      subjects: ["FOREIGN_LANGUAGE", "ENGLISH"], skills: ["AMERICAN_TUTORING_CERTIFIED", "COLLEGE_EDUCATED"], langs: ["Spanish", "English", "Portuguese"], formats: ["Online", "In tutor’s home"],
      bio: "Native Spanish speaker teaching conversation, grammar and AP Spanish. Patient with beginners of every age." },
    { id: "t4", name: "Ethan P.", care: ["TUTORING"], rate: 45, city: N, miles: 11.2, years: 12, rating: 4.8, reviews: 31, hires: 19, days: [2, 3, 5],
      subjects: ["MUSICAL_INSTRUMENTS", "MUSIC_DRAMA"], skills: ["COLLEGE_EDUCATED"], langs: ["English"], formats: ["In student’s home", "In tutor’s home"],
      bio: "Conservatory-trained pianist and guitar teacher. Lessons from first notes to audition pieces." },
    { id: "t5", name: "Jada M.", care: ["TUTORING"], rate: 20, city: M, miles: 2.4, years: 2, rating: 0, reviews: 0, hires: 0, days: [0, 1, 2, 3, 4, 5, 6],
      subjects: ["ART", "DANCE"], skills: [], langs: ["English"], formats: ["In student’s home", "Online"],
      bio: "Art student and dance instructor. Drawing, painting and hip-hop or jazz for kids and teens." },
    { id: "t6", name: "Kevin N.", care: ["TUTORING"], rate: 55, city: H, miles: 3.9, years: 15, rating: 5, reviews: 42, hires: 28, days: [1, 3, 5],
      subjects: ["SPECIAL_EDUCATION", "ENGLISH", "MATH"], skills: ["CERTIFIED_TEACHER", "AMERICAN_TUTORING_CERTIFIED", "COLLEGE_EDUCATED"], langs: ["English", "Vietnamese"], formats: ["In student’s home", "Learning center"],
      bio: "Special-education teacher with a master’s degree. Reading intervention, dyslexia support and executive-function coaching." },
    { id: "t7", name: "Olivia H.", care: ["TUTORING"], rate: 30, city: K, miles: 6.3, years: 5, rating: 4.5, reviews: 9, hires: 5, days: [0, 6],
      subjects: ["TECHNOLOGY", "MATH", "SCIENCE"], skills: ["COLLEGE_EDUCATED"], langs: ["English", "Chinese (Mandarin)"], formats: ["Online"],
      bio: "Software engineer who teaches coding (Scratch, Python), computer basics and middle-school science online." },
    { id: "t8", name: "Andre J.", care: ["TUTORING"], rate: 25, city: N, miles: 13.5, years: 7, rating: 4.6, reviews: 12, hires: 6, days: [1, 2, 3, 4, 5],
      subjects: ["SPORTS_FITNESS", "MATH"], skills: [], langs: ["English", "French"], formats: ["In student’s home"],
      bio: "Former college athlete and youth coach. Strength, speed and basketball skills, plus homework help after practice." }
  ];

  //-------------------------------------------------------//
  // State, kept in the address
  //-------------------------------------------------------//
  var LIST_KEYS = ["help", "qualities", "languages", "skills"];
  var state;
  var open = { pay: true, subjects: true }; // filter sections opened

  function blank(v) {
    var c = CARE[v];
    return {
      vertical: v, zipcode: "", sort: c.sort[0][0], minPayRate: c.pay[0], maxPayRate: c.pay[1], distance: 25, date: "",
      help: [], qualities: [], languages: [], skills: [], subjects: "", q: "", firstName: "", lastInitial: "", rating: 0, years: 0
    };
  }

  function readUrl() {
    var p = new URLSearchParams(location.search);
    var signup = {};
    try { signup = JSON.parse(sessionStorage.getItem("athomecare-signup")) || {}; } catch (e) { /* no sign-up answers */ }
    var v = (p.get("vertical") || "").toUpperCase();
    if (!CARE[v]) v = FROM_SIGNUP[signup["care-type"]] || "CHILD_CARE";
    var s = blank(v);
    var c = CARE[v];
    var zip = p.get("zipcode") || "";
    if (!zip && signup["care-type"] && FROM_SIGNUP[signup["care-type"]] === v) {
      zip = signup[{ CHILD_CARE: "cc", ADULT_CARE: "ac", SENIOR_CARE: "sc", TUTORING: "tu" }[v] + "-zip"] || "";
    }
    s.zipcode = /^\d{5}$/.test(zip) ? zip : "";
    var sort = p.get("sort");
    if (sort && c.sort.some(function (o) { return o[0] === sort; })) s.sort = sort;
    var lo = parseInt(p.get("minPayRate"), 10);
    var hi = parseInt(p.get("maxPayRate"), 10);
    if (!isNaN(lo)) s.minPayRate = clamp(lo, c.pay[0], c.pay[1] - 1);
    if (!isNaN(hi)) s.maxPayRate = clamp(hi, s.minPayRate + 1, c.pay[1]);
    var d = p.get("distance");
    if (d === "any") s.distance = null;
    else if (d && !isNaN(+d)) s.distance = clamp(+d, 1, 100);
    if (/^\d{4}-\d{2}-\d{2}$/.test(p.get("date") || "")) s.date = p.get("date");
    LIST_KEYS.forEach(function (k) { if (p.get(k)) s[k] = p.get(k).split(","); });
    if (c.tutoring) {
      // care.com sends the subject as subjects=ART; subvertical=MATH is the fallback
      var subj = (p.get("subjects") || p.get("subvertical") || "").toUpperCase();
      if (SUBJECTS.some(function (o) { return o[0] === subj; })) s.subjects = subj;
      s.q = p.get("q") || "";
      s.firstName = p.get("firstName") || "";
      s.lastInitial = (p.get("lastInitial") || "").slice(0, 1);
      s.rating = clamp(parseInt(p.get("rating"), 10) || 0, 0, 5);
      s.years = clamp(parseInt(p.get("years"), 10) || 0, 0, 50);
    }
    return s;
  }

  function writeUrl() {
    var c = CARE[state.vertical];
    var p = new URLSearchParams();
    p.set("vertical", state.vertical);
    if (state.zipcode) p.set("zipcode", state.zipcode);
    if (state.minPayRate !== c.pay[0] || state.maxPayRate !== c.pay[1]) {
      p.set("minPayRate", state.minPayRate);
      p.set("maxPayRate", state.maxPayRate);
    }
    p.set("sort", state.sort);
    if (state.distance !== 25) p.set("distance", state.distance === null ? "any" : state.distance);
    if (state.date) p.set("date", state.date);
    LIST_KEYS.forEach(function (k) { if (state[k].length) p.set(k, state[k].join(",")); });
    if (c.tutoring) {
      if (state.subjects) p.set("subjects", state.subjects);
      if (state.q) p.set("q", state.q);
      if (state.firstName) p.set("firstName", state.firstName);
      if (state.lastInitial) p.set("lastInitial", state.lastInitial);
      if (state.rating) p.set("rating", state.rating);
      if (state.years) p.set("years", state.years);
    }
    history.replaceState(null, "", "?" + p.toString().replace(/%2C/g, ","));
  }

  function clamp(n, lo, hi) { return Math.min(hi, Math.max(lo, n)); }

  // How many filters are on (shown on the phone "Filters" chip)
  function activeCount() {
    var c = CARE[state.vertical];
    var n = 0;
    if (state.minPayRate !== c.pay[0] || state.maxPayRate !== c.pay[1]) n++;
    if (state.date) n++;
    LIST_KEYS.forEach(function (k) { n += state[k].length; });
    if (state.subjects) n++;
    if (state.q) n++;
    if (state.firstName || state.lastInitial) n++;
    if (state.rating) n++;
    if (state.years) n++;
    return n;
  }

  //-------------------------------------------------------//
  // Elements
  //-------------------------------------------------------//
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $all(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  var form = $("[data-search]");
  var zipInput = $("[data-zip]");
  var zipErr = $("[data-zip-err]");
  var careMenu = $("[data-care-menu]");
  var tabs = $("[data-tabs]");
  var chipRow = $("[data-chiprow]");
  var panel = $("[data-filters]");
  var body = $("[data-filter-body]");
  var list = $("[data-list]");
  var empty = $("[data-empty]");
  var count = $("[data-count]");
  var sortMenu = $("[data-sort-menu]");
  var distanceBtn = $("[data-distance-btn]");
  var distancePop = $("#sp-distance");
  var scrim = $("[data-scrim]");
  var profile = $("[data-profile]");
  var toastEl = $("[data-toast]");
  var compact = window.matchMedia("(max-width: 1023px)");

  //-------------------------------------------------------//
  // Search bar, tabs and care-type menu
  //-------------------------------------------------------//
  function renderCare() {
    var c = CARE[state.vertical];
    $("[data-care-label]").textContent = c.label;
    $("[data-care-icon]").innerHTML = icon(c.icon, 24, "", 1.75);
    zipInput.value = state.zipcode;
    careMenu.innerHTML = ORDER.map(function (v) {
      var on = v === state.vertical;
      return '<button type="button" class="sp-menu-item" role="menuitemradio" aria-checked="' + on + '" tabindex="-1" data-care="' + v + '">' +
        '<span class="sp-menu-icon">' + icon(CARE[v].icon, 18) + '</span><span class="sp-menu-text">' + CARE[v].label + "</span>" +
        (on ? icon("check", 20) : "") + "</button>";
    }).join("");
    tabs.innerHTML = '<div class="sp-tabs-inner">' + ORDER.map(function (v) {
      var on = v === state.vertical;
      return '<button type="button" class="sp-tab" role="tab" aria-selected="' + on + '" tabindex="' + (on ? 0 : -1) + '" data-care="' + v + '">' + CARE[v].label + "</button>";
    }).join("") + "</div>";
  }

  function setCare(v) {
    if (v === state.vertical) return;
    var zip = state.zipcode;
    state = blank(v);
    state.zipcode = zip;
    open = { pay: true, subjects: true };
    renderAll();
  }

  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-care]");
    if (!b) return;
    closePops();
    setCare(b.getAttribute("data-care"));
    if (b.classList.contains("sp-tab")) $('.sp-tab[aria-selected="true"]').focus();
    else $("[data-pop-btn='sp-care-menu']").focus();
  });

  // Arrow keys move between the care-type tabs
  tabs.addEventListener("keydown", function (e) {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    var i = ORDER.indexOf(state.vertical) + (e.key === "ArrowRight" ? 1 : -1);
    setCare(ORDER[(i + ORDER.length) % ORDER.length]);
    $('.sp-tab[aria-selected="true"]').focus();
  });

  zipInput.addEventListener("input", function () {
    zipInput.value = zipInput.value.replace(/\D/g, "").slice(0, 5);
    if (!zipErr.hidden && (zipInput.value.length === 5 || !zipInput.value)) zipErr.hidden = true;
  });

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var zip = zipInput.value.trim();
    var bad = zip !== "" && !/^\d{5}$/.test(zip);
    zipErr.hidden = !bad;
    zipInput.setAttribute("aria-invalid", bad ? "true" : "false");
    if (bad) { zipInput.focus(); return; }
    state.zipcode = zip;
    update();
  });

  //-------------------------------------------------------//
  // Popovers: care type, sort, distance, languages
  //-------------------------------------------------------//
  function closePops(except) {
    $all("[data-pop-btn]").forEach(function (b) {
      var pop = document.getElementById(b.getAttribute("data-pop-btn"));
      if (!pop || pop === except) return;
      pop.hidden = true;
      b.setAttribute("aria-expanded", "false");
    });
  }

  document.addEventListener("click", function (e) {
    var btn = e.target.closest("[data-pop-btn]");
    if (btn) {
      var pop = document.getElementById(btn.getAttribute("data-pop-btn"));
      var show = pop.hidden;
      closePops(pop);
      // One distance card serves the toolbar button and the phone chip: show it beside whichever was used
      if (show && pop.parentNode !== btn.parentNode) btn.parentNode.appendChild(pop);
      if (show && pop === distancePop) syncDistance(state.distance);
      pop.hidden = !show;
      btn.setAttribute("aria-expanded", show ? "true" : "false");
      if (show) {
        var first = pop.querySelector('[aria-checked="true"], [role="menuitemradio"], input[type="search"], input');
        (first || pop).focus();
      }
      return;
    }
    if (!e.target.closest(".sp-menu, .sp-pop")) closePops();
  });

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") {
      var openPop = $all("[data-pop-btn]").filter(function (b) { return b.getAttribute("aria-expanded") === "true"; })[0];
      if (openPop) { closePops(); openPop.focus(); return; }
      if (panel.classList.contains("is-open")) closeSheet();
    }
    // Up / down inside a menu
    var menu = e.target.closest && e.target.closest('[role="menu"]');
    if (menu && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
      e.preventDefault();
      var items = $all('[role="menuitemradio"]', menu);
      var i = items.indexOf(document.activeElement) + (e.key === "ArrowDown" ? 1 : -1);
      items[(i + items.length) % items.length].focus();
    }
  });

  function renderSort() {
    var opts = CARE[state.vertical].sort;
    var cur = opts.filter(function (o) { return o[0] === state.sort; })[0] || opts[0];
    $("[data-sort-label]").textContent = cur[1];
    sortMenu.innerHTML = opts.map(function (o) {
      var on = o[0] === state.sort;
      return '<button type="button" class="sp-menu-item" role="menuitemradio" aria-checked="' + on + '" tabindex="-1" data-sort="' + o[0] + '">' +
        '<span class="sp-menu-check">' + (on ? icon("check", 20) : "") + '</span><span class="sp-menu-text">' + o[1] + "</span></button>";
    }).join("");
  }

  sortMenu.addEventListener("click", function (e) {
    var b = e.target.closest("[data-sort]");
    if (!b) return;
    state.sort = b.getAttribute("data-sort");
    closePops();
    $("[data-pop-btn='sp-sort-menu']").focus();
    update();
  });

  // Distance: slider + "Any distance", applied with Apply
  var distRange = $("[data-distance-range]");
  var distAny = $("[data-distance-any]");

  function syncDistance(d) {
    distAny.checked = d === null;
    distRange.disabled = d === null;
    if (d !== null) distRange.value = d;
    distRange.parentNode.style.setProperty("--hi", ((distRange.value - 1) / 99) * 100 + "%");
    distRange.setAttribute("aria-valuetext", distRange.value + " miles");
    $("[data-distance-out]").textContent = d === null ? "Any distance" : "Within " + distRange.value + " mile" + (+distRange.value === 1 ? "" : "s");
  }

  distRange.addEventListener("input", function () { syncDistance(+distRange.value); });
  distAny.addEventListener("change", function () { syncDistance(distAny.checked ? null : +distRange.value); });
  $("[data-distance-clear]").addEventListener("click", function () { syncDistance(25); });
  $("[data-distance-apply]").addEventListener("click", function () {
    state.distance = distAny.checked ? null : +distRange.value;
    closePops();
    $all("[data-distance-btn]").filter(function (b) { return b.offsetParent; }).forEach(function (b) { b.focus(); });
    update();
  });

  function distanceLabel() { return state.distance === null ? "Any distance" : "Within " + state.distance + " mi"; }

  //-------------------------------------------------------//
  // Filters panel
  //-------------------------------------------------------//
  function section(id, title, content) {
    var on = !!open[id];
    return '<section class="sp-section" id="filter-' + id + '" aria-labelledby="filter-' + id + '-title">' +
      '<h3><button type="button" class="sp-section-btn" id="filter-' + id + '-title" aria-expanded="' + on + '" aria-controls="filter-' + id + '-body" data-section="' + id + '">' +
      title + icon("chevron", 20) + "</button></h3>" +
      '<div class="sp-section-body" id="filter-' + id + '-body"' + (on ? "" : " hidden") + ">" + content + "</div></section>";
  }

  function chips(key, items, label) {
    return '<ul class="sp-chips" aria-label="' + esc(label) + '">' + items.map(function (it) {
      var val = Array.isArray(it) ? it[0] : it;
      var text = Array.isArray(it) ? it[1] : it;
      var on = state[key].indexOf(val) > -1;
      return '<li><button type="button" class="sp-chip" aria-pressed="' + on + '" data-multi="' + key + '" data-value="' + esc(val) + '">' + icon("check", 16) + esc(text) + "</button></li>";
    }).join("") + "</ul>";
  }

  // Single choice chips (subjects, rating): a radio group
  function radios(key, items, label) {
    return '<div class="sp-chips" role="radiogroup" aria-label="' + esc(label) + '">' + items.map(function (it) {
      var on = String(state[key]) === String(it[0]);
      return '<button type="button" class="sp-chip" role="radio" aria-checked="' + on + '" tabindex="' + (on ? 0 : -1) + '" data-single="' + key + '" data-value="' + esc(it[0]) + '">' +
        (it[2] || icon("check", 16)) + esc(it[1]) + "</button>";
    }).join("") + "</div>";
  }

  function payMarkup() {
    var c = CARE[state.vertical];
    return '<p class="sp-pay" data-pay-out></p>' +
      '<div><div class="sp-range" data-pay-range>' +
      '<input type="range" min="' + c.pay[0] + '" max="' + c.pay[1] + '" step="1" value="' + state.minPayRate + '" aria-label="Lowest pay" data-pay="min">' +
      '<input type="range" min="' + c.pay[0] + '" max="' + c.pay[1] + '" step="1" value="' + state.maxPayRate + '" aria-label="Highest pay" data-pay="max"></div>' +
      '<p class="sp-scale"><span>$' + c.pay[0] + ' an hour</span><span>$' + c.pay[1] + "+ an hour</span></p></div>";
  }

  function dateMarkup() {
    return '<div class="sp-field"><label class="sr-only" for="filter-date-field">Date</label>' +
      '<input id="filter-date-field" class="sp-input" type="date" value="' + state.date + '" min="' + today() + '" data-date' + (state.date ? "" : " data-empty") + '>' +
      '<button type="button" class="sp-field-icon" aria-label="Open calendar" data-date-open>' + icon("calendar", 20) + "</button></div>" +
      '<p class="sp-hint">Show caregivers who are usually free on that day of the week.</p>';
  }

  function langMarkup() {
    var chosen = state.languages;
    return '<div class="sp-pop-wrap"><button type="button" class="sp-select-btn' + (chosen.length ? " has-value" : "") + '" aria-haspopup="dialog" aria-expanded="false" aria-controls="sp-lang" data-pop-btn="sp-lang">' +
      "<span>" + (chosen.length ? esc(chosen.join(", ")) : "Any language") + "</span>" + icon("chevron", 20, "sp-muted") + "</button>" +
      '<div class="sp-pop sp-lang" id="sp-lang" role="dialog" aria-label="Languages" tabindex="-1" hidden>' +
      '<label class="sp-lang-search"><span class="sp-lang-field">' + icon("search", 18, "sp-muted") +
      '<input type="search" placeholder="Search languages" aria-label="Search languages" data-lang-filter></span></label>' +
      '<ul class="sp-lang-list" role="listbox" aria-multiselectable="true" aria-label="Languages">' + LANGUAGES.map(function (l) {
        var on = chosen.indexOf(l) > -1;
        return '<li role="option" aria-selected="' + on + '" data-lang-item="' + esc(l.toLowerCase()) + '"><button type="button" class="sp-check-row" data-lang="' + esc(l) + '">' +
          '<span class="sp-box">' + icon("check", 14, "", 3) + "</span>" + esc(l) + "</button></li>";
      }).join("") + "</ul></div></div>";
  }

  function renderFilters() {
    var c = CARE[state.vertical];
    var html = section("pay", "Pay rate", payMarkup()) + section("date", "Availability", dateMarkup());
    if (c.tutoring) {
      html +=
        section("subjects", "Subjects", radios("subjects", [["", "All subjects"]].concat(SUBJECTS), "Subjects")) +
        section("smart", "Smart search",
          '<label class="sr-only" for="filter-q">Smart search</label><input id="filter-q" class="sp-input" type="search" placeholder="Example: test prep, special needs" value="' + esc(state.q) + '" data-text="q">' +
          '<p class="sp-hint">Looks for these words in tutors’ subjects, skills and bios.</p>') +
        section("name", "Search by name",
          '<div class="sp-name-row"><div><label class="sp-field-label" for="filter-first">First name</label><input id="filter-first" class="sp-input" type="text" autocomplete="off" placeholder="Example: John" value="' + esc(state.firstName) + '" data-text="firstName"></div>' +
          '<div><label class="sp-field-label" for="filter-last">Last initial</label><input id="filter-last" class="sp-input" type="text" autocomplete="off" maxlength="1" placeholder="A" value="' + esc(state.lastInitial) + '" data-text="lastInitial"></div></div>') +
        section("rating", "Rating", radios("rating", [[0, "Any"], [5, "5", icon("star", 16, "sp-star")], [4, "4+", icon("star", 16, "sp-star")], [3, "3+", icon("star", 16, "sp-star")], [2, "2+", icon("star", 16, "sp-star")], [1, "1+", icon("star", 16, "sp-star")]], "Minimum rating")) +
        section("years", "Years of experience",
          '<div class="sp-years"><label class="sr-only" for="filter-years">Minimum years of experience</label><input id="filter-years" class="sp-input" type="number" inputmode="numeric" min="0" max="50" step="1" value="' + state.years + '" data-text="years"><span>+ years</span></div>') +
        section("skills", "Professional skills", chips("skills", SKILLS, "Professional skills"));
    } else {
      html += section("help", "Help with", chips("help", c.help, "Help with")) +
        section("qualities", "Qualities and training", chips("qualities", c.qualities, "Qualities and training"));
    }
    html += section("languages", "Languages", langMarkup());
    body.innerHTML = html;
    syncPay();
  }

  function today() {
    var d = new Date();
    return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2);
  }

  function syncPay() {
    var c = CARE[state.vertical];
    var box = $("[data-pay-range]");
    if (!box) return;
    var span = c.pay[1] - c.pay[0];
    box.style.setProperty("--lo", ((state.minPayRate - c.pay[0]) / span) * 100 + "%");
    box.style.setProperty("--hi", ((state.maxPayRate - c.pay[0]) / span) * 100 + "%");
    $("[data-pay-out]").innerHTML = payText() + "<small>/ hour</small>";
    $('[data-pay="min"]').setAttribute("aria-valuetext", "$" + state.minPayRate + " an hour");
    $('[data-pay="max"]').setAttribute("aria-valuetext", "$" + state.maxPayRate + (state.maxPayRate >= c.pay[1] ? "+" : "") + " an hour");
  }

  function payText() {
    return "$" + state.minPayRate + "–$" + state.maxPayRate + (state.maxPayRate >= CARE[state.vertical].pay[1] ? "+" : "");
  }

  // Section open / close
  body.addEventListener("click", function (e) {
    var b = e.target.closest("[data-section]");
    if (b) {
      var id = b.getAttribute("data-section");
      open[id] = b.getAttribute("aria-expanded") !== "true";
      b.setAttribute("aria-expanded", open[id] ? "true" : "false");
      document.getElementById("filter-" + id + "-body").hidden = !open[id];
      return;
    }
    var m = e.target.closest("[data-multi]");
    if (m) {
      var key = m.getAttribute("data-multi");
      var val = m.getAttribute("data-value");
      var i = state[key].indexOf(val);
      if (i > -1) state[key].splice(i, 1); else state[key].push(val);
      m.setAttribute("aria-pressed", i > -1 ? "false" : "true");
      update();
      return;
    }
    var s = e.target.closest("[data-single]");
    if (s) { pickSingle(s); return; }
    var l = e.target.closest("[data-lang]");
    if (l) {
      var lang = l.getAttribute("data-lang");
      var k = state.languages.indexOf(lang);
      if (k > -1) state.languages.splice(k, 1); else state.languages.push(lang);
      l.parentNode.setAttribute("aria-selected", k > -1 ? "false" : "true");
      var btn = $("[data-pop-btn='sp-lang']");
      btn.firstChild.textContent = state.languages.length ? state.languages.join(", ") : "Any language";
      btn.classList.toggle("has-value", state.languages.length > 0);
      update();
      return;
    }
    if (e.target.closest("[data-date-open]")) {
      var d = $("[data-date]");
      if (d.showPicker) { try { d.showPicker(); } catch (err) { d.focus(); } } else d.focus();
    }
  });

  function pickSingle(b) {
    var key = b.getAttribute("data-single");
    var val = b.getAttribute("data-value");
    state[key] = key === "rating" ? +val : val;
    $all('[data-single="' + key + '"]', body).forEach(function (o) {
      var on = o === b;
      o.setAttribute("aria-checked", on ? "true" : "false");
      o.tabIndex = on ? 0 : -1;
    });
    update();
  }

  // Arrow keys inside a radio group of chips
  body.addEventListener("keydown", function (e) {
    var b = e.target.closest && e.target.closest("[data-single]");
    if (!b || ["ArrowRight", "ArrowDown", "ArrowLeft", "ArrowUp"].indexOf(e.key) < 0) return;
    e.preventDefault();
    var group = $all('[data-single="' + b.getAttribute("data-single") + '"]', body);
    var i = group.indexOf(b) + (e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : -1);
    var next = group[(i + group.length) % group.length];
    next.focus();
    pickSingle(next);
  });

  var typing;
  body.addEventListener("input", function (e) {
    var t = e.target;
    if (t.hasAttribute("data-pay")) {
      var lo = $('[data-pay="min"]');
      var hi = $('[data-pay="max"]');
      if (+lo.value > +hi.value - 1) {
        if (t === hi) hi.value = +lo.value + 1; else lo.value = +hi.value - 1;
      }
      state.minPayRate = +lo.value;
      state.maxPayRate = +hi.value;
      syncPay();
      update(true);
      return;
    }
    if (t.hasAttribute("data-lang-filter")) {
      var q = t.value.trim().toLowerCase();
      $all("[data-lang-item]", body).forEach(function (li) { li.hidden = q && li.getAttribute("data-lang-item").indexOf(q) < 0; });
      return;
    }
    var key = t.getAttribute("data-text");
    if (key) {
      if (key === "years") state.years = clamp(parseInt(t.value, 10) || 0, 0, 50);
      else if (key === "lastInitial") state.lastInitial = t.value.replace(/[^a-z]/gi, "").slice(0, 1).toUpperCase();
      else state[key] = t.value.trim();
      clearTimeout(typing);
      typing = setTimeout(function () { update(true); }, 250);
    }
  });

  body.addEventListener("change", function (e) {
    if (e.target.hasAttribute("data-date")) {
      state.date = e.target.value;
      e.target.toggleAttribute("data-empty", !state.date);
      update();
    }
  });

  $all("[data-clear-all]").forEach(function (b) {
    b.addEventListener("click", function () {
      var zip = state.zipcode;
      var sort = state.sort;
      var dist = state.distance;
      state = blank(state.vertical);
      state.zipcode = zip;
      state.sort = sort;
      state.distance = dist;
      renderFilters();
      update();
    });
  });

  //-------------------------------------------------------//
  // Phones and tablets: chip row and filter sheet
  //-------------------------------------------------------//
  var distanceHome = distancePop.parentNode;

  function renderChips() {
    // The distance card may sit in the chip row: put it back before the row is rebuilt
    if (chipRow.contains(distancePop)) { distancePop.hidden = true; distanceHome.appendChild(distancePop); }
    var c = CARE[state.vertical];
    var n = activeCount();
    var payOn = state.minPayRate !== c.pay[0] || state.maxPayRate !== c.pay[1];
    var quick = c.tutoring
      ? [["subjects", state.subjects ? SUBJECTS.filter(function (s) { return s[0] === state.subjects; })[0][1] : "Subjects", !!state.subjects],
        ["rating", state.rating ? state.rating + "+ stars" : "Rating", !!state.rating],
        ["years", state.years ? state.years + "+ years" : "Years of experience", !!state.years],
        ["skills", "Professional skills", state.skills.length > 0]]
      : [["help", "Help with", state.help.length > 0], ["qualities", "Qualities and training", state.qualities.length > 0]];
    quick.unshift(["pay", payOn ? payText() + "/hr" : "Pay rate", payOn]);
    quick.push(["languages", "Languages", state.languages.length > 0]);
    chipRow.innerHTML =
      '<button type="button" class="sp-chip-btn' + (n ? " is-on" : "") + '" aria-controls="sp-filters" data-open-sheet>' + icon("sliders", 20) + "Filters" +
      (n ? '<span class="sp-chip-count">' + n + '</span><span class="sr-only"> on</span>' : "") + "</button>" +
      quick.map(function (q) {
        return '<button type="button" class="sp-chip-btn' + (q[2] ? " is-on" : "") + '" aria-controls="sp-filters" data-open-sheet="' + q[0] + '">' + esc(q[1]) + icon("chevron", 18, "sp-chev") + "</button>";
      }).join("") +
      '<span class="sp-pop-wrap"><button type="button" class="sp-chip-btn is-on" aria-haspopup="dialog" aria-expanded="false" aria-controls="sp-distance" data-pop-btn="sp-distance" data-distance-btn>' +
      icon("locate", 20) + distanceLabel() + icon("chevron", 18, "sp-chev") + "</button></span>";
  }

  var sheetOpener = null;

  function openSheet(sectionId) {
    sheetOpener = sectionId;
    if (sectionId && !open[sectionId]) {
      open[sectionId] = true;
      var btn = document.getElementById("filter-" + sectionId + "-title");
      btn.setAttribute("aria-expanded", "true");
      document.getElementById("filter-" + sectionId + "-body").hidden = false;
    }
    panel.classList.add("is-open");
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-modal", "true");
    scrim.hidden = false;
    document.body.style.overflow = "hidden";
    setTimeout(function () {
      var target = sectionId ? document.getElementById("filter-" + sectionId) : null;
      if (target) target.scrollIntoView({ block: "start" });
      (target ? target.querySelector("button") : panel.querySelector("[data-sheet-close]")).focus();
    }, 50);
  }

  function closeSheet() {
    if (!panel.classList.contains("is-open")) return;
    closePops();
    panel.classList.remove("is-open");
    panel.removeAttribute("role");
    panel.removeAttribute("aria-modal");
    scrim.hidden = true;
    document.body.style.overflow = "";
    // The chip row is rebuilt as filters change: return focus to the same chip by its key
    if (sheetOpener !== null) {
      var back = chipRow.querySelector('[data-open-sheet="' + sheetOpener + '"]');
      if (back) back.focus();
    }
  }

  chipRow.addEventListener("click", function (e) {
    var b = e.target.closest("[data-open-sheet]");
    if (b) openSheet(b.getAttribute("data-open-sheet"));
  });
  $all("[data-sheet-close]").forEach(function (b) { b.addEventListener("click", closeSheet); });
  scrim.addEventListener("click", closeSheet);
  compact.addEventListener("change", function () { if (!compact.matches) closeSheet(); });

  // Keep Tab inside the sheet while it's open
  panel.addEventListener("keydown", function (e) {
    if (e.key !== "Tab" || !panel.classList.contains("is-open")) return;
    var f = $all("button, input", panel).filter(function (x) { return x.offsetParent && !x.disabled; });
    if (!f.length) return;
    if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
    else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
  });

  //-------------------------------------------------------//
  // Results
  //-------------------------------------------------------//
  function matches(p) {
    var c = CARE[state.vertical];
    if (p.care.indexOf(state.vertical) < 0) return false;
    if (state.distance !== null && p.miles > state.distance) return false;
    if (p.rate < state.minPayRate) return false;
    if (state.maxPayRate < c.pay[1] && p.rate > state.maxPayRate) return false;
    if (state.date) {
      var parts = state.date.split("-");
      if (p.days.indexOf(new Date(+parts[0], +parts[1] - 1, +parts[2]).getDay()) < 0) return false;
    }
    if (state.languages.length && !state.languages.some(function (l) { return p.langs.indexOf(l) > -1; })) return false;
    if (!c.tutoring) {
      if (!state.help.every(function (h) { return (p.help || []).indexOf(h) > -1; })) return false;
      if (!state.qualities.every(function (q) { return (p.qualities || []).indexOf(q) > -1; })) return false;
      return true;
    }
    if (state.subjects && (p.subjects || []).indexOf(state.subjects) < 0) return false;
    if (!state.skills.every(function (s) { return (p.skills || []).indexOf(s) > -1; })) return false;
    if (state.rating && p.rating < state.rating) return false;
    if (state.years && p.years < state.years) return false;
    var first = p.name.split(" ")[0].toLowerCase();
    var initial = (p.name.split(" ")[1] || "").charAt(0).toLowerCase();
    if (state.firstName && first.indexOf(state.firstName.toLowerCase()) !== 0) return false;
    if (state.lastInitial && initial !== state.lastInitial.toLowerCase()) return false;
    if (state.q) {
      var hay = [p.bio].concat(subjectNames(p), skillNames(p), p.formats || []).join(" ").toLowerCase();
      var terms = state.q.toLowerCase().split(/[,\s]+/).filter(function (t) { return t.length > 1; });
      if (terms.length && !terms.some(function (t) { return hay.indexOf(t) > -1; })) return false;
    }
    return true;
  }

  function subjectNames(p) {
    return SUBJECTS.filter(function (s) { return (p.subjects || []).indexOf(s[0]) > -1; }).map(function (s) { return s[1]; });
  }

  function skillNames(p) {
    return SKILLS.filter(function (s) { return (p.skills || []).indexOf(s[0]) > -1; }).map(function (s) { return s[1]; });
  }

  // Recommended: verified track record first (rating x reviews, hires, experience), then distance
  function score(p) { return p.rating * Math.log(2 + p.reviews) + p.hires * 0.3 + p.years * 0.2 - p.miles * 0.05; }

  var SORTERS = {
    NEAREST: function (a, b) { return a.miles - b.miles; },
    SORT_ORDER_DISTANCE_ASCENDING: function (a, b) { return a.miles - b.miles; },
    LOWEST_RATE: function (a, b) { return a.rate - b.rate || a.miles - b.miles; },
    SORT_ORDER_PRICE_ASCENDING: function (a, b) { return a.rate - b.rate || a.miles - b.miles; },
    SORT_ORDER_PRICE_DESCENDING: function (a, b) { return b.rate - a.rate || a.miles - b.miles; },
    HIGHEST_RATED: function (a, b) { return b.rating - a.rating || b.reviews - a.reviews; },
    SORT_ORDER_RATING_DESCENDING: function (a, b) { return b.rating - a.rating || b.reviews - a.reviews; },
    MOST_EXPERIENCE: function (a, b) { return b.years - a.years; },
    SORT_ORDER_RECOMMENDED_DESCENDING: function (a, b) { return score(b) - score(a); }
  };

  function saved() {
    try { return JSON.parse(localStorage.getItem("athomecare-saved")) || []; } catch (e) { return []; }
  }

  function initials(name) { return name.split(" ").map(function (w) { return w.charAt(0); }).join("").slice(0, 2); }

  function miles(m) { return m < 1 ? "under 1 mi away" : Math.round(m) + " mi away"; }

  function card(p) {
    var c = CARE[state.vertical];
    var isSaved = saved().indexOf(p.id) > -1;
    var reviews = p.reviews
      ? icon("star", 16, "sp-star") + "<strong>" + p.rating.toFixed(1) + "</strong> (" + p.reviews + " review" + (p.reviews === 1 ? "" : "s") + ")"
      : "No reviews yet";
    var meta = ['<li>' + icon("handshake", 18, "", 1.75) + '<span class="sr-only">Hires: </span><span>' +
      (p.hires ? "Hired " + p.hires + " time" + (p.hires === 1 ? "" : "s") + " on AtHomeCare" : "No hires on AtHomeCare yet") + "</span></li>"];
    var tags = c.tutoring ? subjectNames(p) : (p.help || []).slice(0, 3);
    var extra = "";
    if (c.tutoring) {
      meta.unshift('<li>' + icon("briefcase", 18, "", 1.75) + '<span class="sr-only">Experience: </span><span>' + p.years + " year" + (p.years === 1 ? "" : "s") + " of experience</span></li>");
      extra = '<p class="sp-bio">“' + esc(p.bio) + '”</p>';
      // care.com's "✓ Art ✓ $19–$29/hr": which of your filters this tutor matches
      var hit = [];
      if (state.subjects) hit.push(SUBJECTS.filter(function (s) { return s[0] === state.subjects; })[0][1]);
      if (state.minPayRate !== c.pay[0] || state.maxPayRate !== c.pay[1]) hit.push(payText() + "/hr");
      SKILLS.forEach(function (k) { if (state.skills.indexOf(k[0]) > -1) hit.push(k[1]); });
      if (state.rating) hit.push(state.rating + "+ stars");
      if (state.years) hit.push(state.years + "+ years");
      if (hit.length) extra += '<ul class="sp-matches" aria-label="Matches your filters">' + hit.map(function (h) { return "<li>" + icon("check", 14, "", 2.5) + esc(h) + "</li>"; }).join("") + "</ul>";
    }
    return '<li class="sp-card"><div class="sp-card-grid">' +
      '<span class="sp-photo" aria-hidden="true">' + initials(p.name) + "</span>" +
      '<div class="sp-card-who"><div class="sp-name-line"><button type="button" class="sp-name" data-open-profile="' + p.id + '">' + esc(p.name) + "</button>" +
      '<span class="sp-badge" title="Verified by the AtHomeCare team">' + icon("verified", 16) + "AtHomeCare verified</span></div>" +
      '<p class="sp-reviews">' + reviews + "</p></div>" +
      '<div class="sp-card-body"><ul class="sp-facts">' +
      '<li>' + icon("money", 18, "", 1.75) + '<span class="sr-only">Rate: </span><span><span class="sp-from">from </span>$' + p.rate + '<span class="sp-unit"><span class="sp-hr-long"> / hour</span><span class="sp-hr-short">/hr</span></span></span></li>' +
      '<li>' + icon("pin", 18, "", 1.75) + '<span class="sr-only">Where: </span><span>' + esc(p.city) + " · " + miles(p.miles) + "</span></li></ul>" +
      '<ul class="sp-meta">' + meta.join("") + "</ul>" + extra +
      (tags.length ? '<ul class="sp-tags" aria-label="' + (c.tutoring ? "Subjects" : "Skills") + '">' + tags.map(function (t) { return "<li>" + esc(t) + "</li>"; }).join("") + "</ul>" : "") +
      "</div></div>" +
      '<div class="sp-card-foot"><button type="button" class="sp-save" aria-pressed="' + isSaved + '" aria-label="Save ' + esc(p.name) + '" data-save="' + p.id + '">' + icon("heart", 18) + "<span>" + (isSaved ? "Saved" : "Save") + "</span></button>" +
      '<span class="sp-view" aria-hidden="true">View profile ' + icon("right", 16) + "</span></div></li>";
  }

  function renderResults() {
    var c = CARE[state.vertical];
    var found = PEOPLE.filter(matches).sort(SORTERS[state.sort] || SORTERS.NEAREST);
    var where = state.distance === null ? "near " + (state.zipcode || "you") : "within " + state.distance + " mi of " + (state.zipcode || "you");
    count.textContent = found.length + " " + (found.length === 1 ? c.one : c.many) + " " + where;
    list.innerHTML = found.map(card).join("");
    empty.hidden = found.length > 0;
    var filtered = activeCount() > 0;
    $("[data-empty-text]").textContent = filtered
      ? "No " + c.many + " match all of your filters. Try removing one."
      : "We’ll show caregivers here as they join AtHomeCare.";
    $("[data-empty-clear]").hidden = !filtered;
  }

  list.addEventListener("click", function (e) {
    var s = e.target.closest("[data-save]");
    if (s) {
      var ids = saved();
      var id = s.getAttribute("data-save");
      var i = ids.indexOf(id);
      if (i > -1) ids.splice(i, 1); else ids.push(id);
      try { localStorage.setItem("athomecare-saved", JSON.stringify(ids)); } catch (err) { /* private mode */ }
      s.setAttribute("aria-pressed", i > -1 ? "false" : "true");
      s.lastChild.textContent = i > -1 ? "Save" : "Saved";
      return;
    }
    var o = e.target.closest("[data-open-profile]");
    if (o) showProfile(o.getAttribute("data-open-profile"), o);
  });

  //-------------------------------------------------------//
  // Profile preview (care.com's side panel)
  //-------------------------------------------------------//
  var profileOpener = null;

  function showProfile(id, opener) {
    var p = PEOPLE.filter(function (x) { return x.id === id; })[0];
    var c = CARE[state.vertical];
    var first = p.name.split(" ")[0];
    var parts = [
      '<div class="sp-profile-top"><button type="button" class="sp-icon-btn" aria-label="Close profile preview" data-profile-close>' + icon("x", 22) + "</button></div>",
      '<div class="sp-profile-head"><span class="sp-photo" aria-hidden="true">' + initials(p.name) + "</span><div>" +
        '<h2 id="sp-profile-name" class="sp-profile-name">' + esc(p.name) + "</h2>" +
        '<p class="sp-profile-place">' + esc(p.city) + " · " + miles(p.miles) + "</p>" +
        '<span class="sp-badge">' + icon("verified", 16) + "AtHomeCare verified</span></div></div>",
      '<dl class="sp-stats"><div><dt>Work experience</dt><dd>' + p.years + " year" + (p.years === 1 ? "" : "s") + "</dd></div>" +
        "<div><dt>Starting rate</dt><dd>$" + p.rate + "/hour</dd></div></dl>",
      '<a class="sp-btn sp-btn-primary" href="../get-started/account/plans.html">Contact ' + esc(first) + "</a>",
      '<section class="sp-profile-section"><h3>About ' + esc(first) + "</h3><p>" + esc(p.bio) + "</p></section>"
    ];
    var groups = c.tutoring
      ? [["Subjects", subjectNames(p)], ["Tutoring location", p.formats || []], ["Professional skills", skillNames(p)]]
      : [["Help with", p.help || []], ["Qualities and training", p.qualities || []]];
    groups.push(["Languages", p.langs]);
    groups.push(["Reviews", [p.reviews ? p.rating.toFixed(1) + " stars from " + p.reviews + " review" + (p.reviews === 1 ? "" : "s") : "No reviews yet"]]);
    groups.forEach(function (g) {
      if (!g[1].length) return;
      parts.push('<section class="sp-profile-section"><h3>' + g[0] + '</h3><ul class="sp-dot-list">' + g[1].map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ul></section>");
    });
    $("[data-profile-body]").innerHTML = parts.join("");
    profileOpener = opener;
    profile.showModal();
    profile.querySelector("[data-profile-close]").focus();
  }

  profile.addEventListener("click", function (e) {
    // A click on the backdrop (the dialog itself, outside its content) closes it
    if (e.target === profile || e.target.closest("[data-profile-close]")) profile.close();
  });
  profile.addEventListener("close", function () { if (profileOpener) profileOpener.focus(); });

  //-------------------------------------------------------//
  // Save search (care.com)
  //-------------------------------------------------------//
  var saveSearchBtn = $("[data-save-search]");

  function searches() {
    try { return JSON.parse(localStorage.getItem("athomecare-searches")) || []; } catch (e) { return []; }
  }

  function syncSaveSearch() {
    var on = searches().indexOf(location.search) > -1;
    saveSearchBtn.setAttribute("aria-pressed", on ? "true" : "false");
    $("[data-save-search-label]").textContent = on ? "Search saved" : "Save search";
  }

  saveSearchBtn.addEventListener("click", function () {
    var list = searches();
    var i = list.indexOf(location.search);
    if (i > -1) list.splice(i, 1); else list.unshift(location.search);
    try { localStorage.setItem("athomecare-searches", JSON.stringify(list.slice(0, 20))); } catch (e) { /* private mode */ }
    syncSaveSearch();
    toast(i > -1 ? "Search removed." : "Search saved. We’ll keep it on this device.");
  });

  var toastTimer;
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.hidden = true; }, 3000);
  }

  //-------------------------------------------------------//
  // Putting it together
  //-------------------------------------------------------//
  function renderToolbar() {
    distanceBtn.innerHTML = icon("locate", 20) + distanceLabel() + icon("chevron", 18, "sp-chev");
    renderSort();
  }

  // quiet: the filter panel already shows the change (sliders, typing), so don't rebuild the chips' focus
  function update(quiet) {
    writeUrl();
    renderToolbar();
    renderChips();
    renderResults();
    syncSaveSearch();
    $("[data-show-results]").textContent = "Show " + list.children.length + " result" + (list.children.length === 1 ? "" : "s");
    if (!quiet) syncPay();
  }

  function renderAll() {
    renderCare();
    renderFilters();
    update();
  }

  // Header avatar: the first name from sign-up, if there is one
  try {
    var signup = JSON.parse(sessionStorage.getItem("athomecare-signup")) || {};
    if (signup["first-name"]) $("[data-initials]").textContent = signup["first-name"].charAt(0).toUpperCase();
  } catch (e) { /* no sign-up answers */ }

  state = readUrl();
  syncDistance(state.distance);
  renderAll();
})();
