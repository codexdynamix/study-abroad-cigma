import raw from "@/data/directory.json";

export type Program = {
  id: string;
  field: string;
  label: string;
  city: string;
  university: string;
  faculty: string;
  description: string;
  details: string[];
  institutionId: string;
  visible: boolean;
};

export type Institution = {
  id: string;
  university: string;
  faculty: string;
  city: string;
  address: string;
  history: string;
  highlight: string;
  accommodation: string;
  visible: boolean;
};

export type CityBudget = {
  city: string;
  monthlyBaseline: string;
  apartmentRent: string;
  total: string;
  note: string;
};

type SiteContent = {
  siteInfo: Record<string, string>;
  institutions: Institution[];
  programs: Program[];
  cityBudgets: CityBudget[];
  generalInfo: {
    lifeCards: { number: string; title: string; text: string }[];
    arrivalCards: { stage: string; title: string; text: string }[];
    communityCards: { title: string; paragraphs: string[] }[];
    benefitsCards: { number: string; title: string; text: string }[];
  };
};

const content = raw as SiteContent;

export const site = content.siteInfo;
export const programs = content.programs.filter((program) => program.visible !== false);
export const institutions = content.institutions;
export const cityBudgets = content.cityBudgets;
export const general = content.generalInfo;

const institutionByKey = new Map(
  institutions.map((institution) => [`${institution.faculty}|${institution.city}`, institution]),
);

export function institutionFor(program: Program) {
  return institutionByKey.get(`${program.faculty}|${program.city}`);
}

export const usdRates = { usdPerEur: 1.0865, rsdPerUsd: 108.7111 };

const usdFormatter = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

export function formatPricesAsUsd(text: string) {
  const withUsdEur = text.replace(/€\s*([\d,]+(?:\.\d+)?)/g, (original, amountText) => {
    const amount = Number(amountText.replace(/,/g, ""));
    const usd = usdFormatter.format(Math.round(amount * usdRates.usdPerEur));
    return `Approx. $${usd} (original ${original.trim()})`;
  });
  return withUsdEur.replace(/(\d[\d,]*(?:\.\d+)?)\s*RSD\b/gi, (original, amountText) => {
    const amount = Number(amountText.replace(/,/g, ""));
    const usd = usdFormatter.format(Math.round(amount / usdRates.rsdPerUsd));
    return `Approx. $${usd} (original ${original.trim()})`;
  });
}

export function rsdAmount(value: string) {
  if (/not reliably|confirm|unavailable/i.test(value)) return null;
  const match = value.replace(/,/g, "").match(/(\d+(?:\.\d+)?)/);
  return match ? Number(match[1]) : null;
}

function programText(program: Program) {
  return `${program.description} ${program.details.join(" ")}`;
}

export function getProgramLevels(program: Program) {
  const text = programText(program);
  const levels: string[] = [];
  if (/integrated/i.test(text)) levels.push("Integrated");
  if (/bachelor|undergraduate/i.test(text)) levels.push("Bachelor's / undergraduate");
  if (/master/i.test(text)) levels.push("Master's");
  if (/doctoral|ph\.?d/i.test(text)) levels.push("Doctoral");
  return levels.length ? levels : ["Not specified"];
}

export function getDurationText(program: Program) {
  const durationPattern =
    /\b(?:\d+(?:\.\d+)?|one|two|three|four|five|six)(?:\s+and\s+a\s+half)?(?:\s+|-)(?:academic\s+)?years?\b|\b\d+\s*(?:semesters?|ECTS)\b/gi;
  const durationFacts = program.details.flatMap((detail) => detail.match(durationPattern) || []);
  const uniqueFacts = [...new Set(durationFacts.map((fact) => fact.toLocaleLowerCase()))];
  return uniqueFacts.length ? uniqueFacts.join("; ") : "Duration not stated in reviewed details.";
}

export function getDurationYears(program: Program) {
  let text = getDurationText(program).replace(/\bone and a half(?:\s+academic)?\s+years?\b/gi, "1.5 years");
  const numberWords: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6 };
  Object.entries(numberWords).forEach(([word, value]) => {
    const wordPattern = new RegExp(`\\b${word}(?=(?:\\s+|-)(?:academic\\s+)?years?\\b)`, "gi");
    text = text.replace(wordPattern, String(value));
  });
  const years = [...text.matchAll(/\b(\d+(?:\.\d+)?)(?:\s+|-)?(?:academic\s+)?years?\b/gi)].map((match) =>
    Number(match[1]),
  );
  return [...new Set(years)];
}

export function getTuitionDetails(program: Program) {
  const details = program.details.filter(
    (detail) => /\btuition\b/i.test(detail) && /€|RSD|din|euro|per academic year|per 60 ECTS/i.test(detail),
  );
  return details.length
    ? details.join(" ")
    : "No numeric tuition amount stated in the reviewed details; confirm the current fee.";
}

export function hasPublishedTuition(program: Program) {
  return program.details.some(
    (detail) => /\btuition\b/i.test(detail) && /€|RSD|din|euro|per academic year|per 60 ECTS/i.test(detail),
  );
}

export function matchesDuration(program: Program, selectedRange: string) {
  if (selectedRange === "all") return true;
  const years = getDurationYears(program);
  if (selectedRange === "unknown") return years.length === 0;
  if (selectedRange === "up-to-two") return years.some((value) => value <= 2);
  if (selectedRange === "three-four") return years.some((value) => value >= 3 && value <= 4);
  if (selectedRange === "five-six") return years.some((value) => value >= 5 && value <= 6);
  return false;
}

export function hasHistoricalIntake(program: Program) {
  return /2026\/27/.test(programText(program));
}

export function matchesDegree(program: Program, degree: string) {
  if (degree === "all") return true;
  return getProgramLevels(program).some((level) => {
    if (degree === "undergraduate") return /bachelor|undergraduate/i.test(level);
    if (degree === "integrated") return /integrated/i.test(level);
    if (degree === "master") return /master/i.test(level);
    if (degree === "doctoral") return /doctoral/i.test(level);
    return false;
  });
}

export const fields = [
  { id: "all", label: "All fields" },
  { id: "health", label: "Medicine & health" },
  { id: "business", label: "Business" },
  { id: "engineering", label: "Engineering & IT" },
  { id: "science", label: "Science & humanities" },
] as const;

export const cities = [...new Set(programs.map((program) => program.city))].sort((a, b) =>
  a.localeCompare(b),
);

export type Place = {
  id: string;
  name: string;
  kicker: string;
  line: string;
  body: string;
  image: string;
  alt: string;
  credit: string;
  creditHref: string;
  license: string;
  licenseHref: string;
};

export const places: Place[] = [
  {
    id: "belgrade-rivers",
    name: "Belgrade",
    kicker: "Two rivers",
    line: "The capital, seen from Kalemegdan.",
    body: "Belgrade sits where the Sava meets the Danube and holds the country’s largest concentration of universities, museums, and transport. Faculties are spread across the city, so the neighbourhood you choose changes the whole student week.",
    image: "/media/belgrade-rivers.jpg",
    alt: "The Victor monument at Kalemegdan looking over the Sava and Danube in Belgrade",
    credit: "Radosław Botev",
    creditHref:
      "https://commons.wikimedia.org/wiki/File:Sava_and_Danube_in_Belgrade,_view_from_Kalemegdan_Park_at_the_Victor_statue.jpg",
    license: "CC BY 3.0 pl",
    licenseHref: "https://creativecommons.org/licenses/by/3.0/pl/deed.en",
  },
  {
    id: "belgrade-sava",
    name: "Belgrade",
    kicker: "After dark",
    line: "Saint Sava against a deep blue night.",
    body: "The illuminated Church of Saint Sava is the city’s most unmistakable silhouette. Around it: late trams, museums, and the densest mix of English-taught faculties in the directory.",
    image: "/media/belgrade-saint-sava.jpg",
    alt: "The illuminated Church of Saint Sava in Belgrade at night",
    credit: "Petar Milošević",
    creditHref: "https://commons.wikimedia.org/wiki/File:Church_of_Saint_Sava_(Belgrade,_Serbia).jpg",
    license: "CC BY-SA 4.0",
    licenseHref: "https://creativecommons.org/licenses/by-sa/4.0/",
  },
  {
    id: "novi-sad-night",
    name: "Novi Sad",
    kicker: "Riverside",
    line: "The Danube from Petrovaradin.",
    body: "Novi Sad is a university city with a life of its own: the Danube, Petrovaradin Fortress, and a strong Vojvodina cultural mix of languages, food, and architecture.",
    image: "/media/novi-sad-danube.jpg",
    alt: "Night view of Novi Sad and the Danube from Petrovaradin Fortress",
    credit: "Skelanard",
    creditHref:
      "https://commons.wikimedia.org/wiki/File:Varadin_bridge_and_Novi_Sad_from_Petrovaradin_Fortress.jpg",
    license: "CC BY-SA 4.0",
    licenseHref: "https://creativecommons.org/licenses/by-sa/4.0/",
  },
  {
    id: "novi-sad-street",
    name: "Novi Sad",
    kicker: "On foot",
    line: "A coral library on a pedestrian street.",
    body: "Dunavska street is the everyday version of the city: cafés, a city library, and a campus you can cross without a long commute. A different pace from the capital, not a smaller copy of it.",
    image: "/media/novi-sad-library.jpg",
    alt: "A historic coral library building on a pedestrian street in Novi Sad",
    credit: "Tournasol7",
    creditHref: "https://commons.wikimedia.org/wiki/File:Dunavska_1_in_Novi_Sad_(1).jpg",
    license: "CC BY 4.0",
    licenseHref: "https://creativecommons.org/licenses/by/4.0/",
  },
  {
    id: "nis",
    name: "Niš",
    kicker: "The south",
    line: "A fortress that is still a city gate.",
    body: "Niš connects students to the south. The stone fortress is part of the walk into town, and Roman-era Mediana sits on the edge of everyday student life rather than behind a museum rope.",
    image: "/media/nis-fortress.jpg",
    alt: "The stone entrance gate to Niš Fortress under a blue sky",
    credit: "MrPanyGoff; credited to Plamen Agov",
    creditHref: "https://commons.wikimedia.org/wiki/File:Ni%C5%A1_Fortress,_Ni%C5%A1,_Serbia.jpg",
    license: "CC BY-SA 3.0",
    licenseHref: "https://creativecommons.org/licenses/by-sa/3.0/",
  },
  {
    id: "subotica",
    name: "Subotica",
    kicker: "The north",
    line: "Secession colour on the Hungarian borderlands.",
    body: "Subotica is known for Secession-era architecture and a Serbian-Hungarian cultural setting. The Faculty of Economics has deep roots here, even when some English-taught classes meet in Novi Sad.",
    image: "/media/subotica-palace.jpg",
    alt: "The ornate yellow and green facade of Raichle Palace in Subotica",
    credit: "Aktron",
    creditHref: "https://commons.wikimedia.org/wiki/File:Subotica,_Rajhlova_palata.jpg",
    license: "CC BY 3.0",
    licenseHref: "https://creativecommons.org/licenses/by/3.0/",
  },
];

export const tbilisiPlace: Place = {
  id: "tbilisi",
  name: "Tbilisi",
  kicker: "Georgia",
  line: "Old Tbilisi beneath the Narikala fortress.",
  body: "Tbilisi combines a historic hillside old town with a growing international university and student scene. European University and University of Georgia have General Medicine and Dentistry options in the directory.",
  image: "/media/tbilisi-old-town.jpg",
  alt: "Old Tbilisi town overlooking the river and Narikala fortress",
  credit: "GeoO",
  creditHref: "https://commons.wikimedia.org/wiki/File:Old_Tbilisi_town_in_Tbilisi,_Georgia.jpg",
  license: "CC BY-SA 4.0",
  licenseHref: "https://creativecommons.org/licenses/by-sa/4.0/",
};

export const destinationPlaces: Place[] = [...places, tbilisiPlace];

export const catalogAdditions = [
  {
    title: "Bachelor's and integrated studies",
    items: [
      "Management and Organization — University of Belgrade, Faculty of Organizational Sciences",
      "Information Systems and Technologies — University of Belgrade, Faculty of Organizational Sciences",
      "Medicine — University of Novi Sad, Faculty of Medicine",
      "Dental Medicine — University of Novi Sad, Faculty of Medicine",
      "Nursing — Singidunum University, Faculty of Health and Business Studies",
      "Physiotherapy — International Center of Professional Studies",
    ],
  },
  {
    title: "Master's studies",
    items: [
      "Law and Gender, Intersectionality and Diversity — University of Belgrade, Faculty of Law",
      "Law and Information Technologies — University of Niš, Faculty of Law",
      "Law and Digital Technologies — University Business Academy in Novi Sad, Faculty of Law for Commerce and Judiciary",
      "Information Systems and Technologies — University of Belgrade, Faculty of Organizational Sciences",
      "Information Security — University of Novi Sad, Faculty of Technical Sciences",
      "Master of Information Technologies — University of Kragujevac",
      "Information Technologies — University of Kragujevac, Faculty of Technical Sciences",
      "Digital Media and Communications — University Business Academy in Novi Sad, Faculty of Social Sciences",
      "Digital Business — Belgrade Metropolitan University",
      "Financial Management, Control and Managerial Accounting — University of Belgrade, Faculty of Organizational Sciences",
      "Financial Management in Public Administration — University of Kragujevac, Faculty of Economics",
      "Economics — University Business Academy in Novi Sad, Faculty of Social Sciences",
      "Management (five modules) — University Business Academy in Novi Sad, Faculty of Social Sciences",
      "HYGIEIA: Health and Wellbeing Across the Lifespan — University of Belgrade, Faculty of Pharmacy",
    ],
  },
  {
    title: "Doctoral studies",
    items: ["Software Engineering — Belgrade Metropolitan University"],
  },
];

export const readinessItems = [
  { id: "requirements", label: "I have checked the exact entry requirements for my chosen program." },
  { id: "education", label: "I can obtain my school or university diploma and transcripts." },
  {
    id: "recognition",
    label: "I have checked whether qualification recognition, translation, or legalization is required.",
  },
  { id: "language", label: "I have checked the program's English-language evidence or exam requirement." },
  { id: "budget", label: "I have estimated tuition, housing, living costs, and one-time fees." },
  { id: "visa", label: "I have checked the visa and residence steps that apply to my nationality." },
];

export const steps = [
  {
    number: "01",
    title: "Find your fit",
    text: "Compare selected programs in Serbia and Georgia. Browse the institution records, degree, city, duration, and quoted fee details, then shortlist the field and destination that suit you.",
  },
  {
    number: "02",
    title: "Get an application plan",
    text: "Cigma provides intermediary guidance to help review program-specific requirements, documents, tuition, exams, deadlines, and residence steps. The institution controls the official rules and decisions.",
  },
  {
    number: "03",
    title: "Prepare for the institution application",
    text: "Use the selected institution's official application process. Verify every fee and deadline directly before applying or paying.",
  },
];
