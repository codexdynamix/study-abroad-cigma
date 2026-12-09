import raw from "@/data/directory.json";
import tbilisiRiverImg from "@/assets/images/tbilisi_river_skyline_1796798672240.jpg";
import georgiaCampusImg from "@/assets/images/georgia_university_campus_1796798672652.jpg";
import kragujevacCityImg from "@/assets/images/kragujevac_city_campus_1796799353545.jpg";
import batumiCityImg from "@/assets/images/batumi_city_campus_1796799353420.jpg";

export { batumiCityImg, georgiaCampusImg, kragujevacCityImg, tbilisiRiverImg };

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

export function getCountry(program: Program): "Serbia" | "Georgia" {
  return program.city === "Tbilisi" || program.city === "Batumi" || program.id.includes("georgia")
    ? "Georgia"
    : "Serbia";
}

export function getCityCountry(city: string): "Serbia" | "Georgia" {
  return city === "Tbilisi" || city === "Batumi" ? "Georgia" : "Serbia";
}

const universityUrls: Record<string, string> = {
  "University of Belgrade": "https://www.bg.ac.rs/en/",
  "University of Novi Sad": "https://www.uns.ac.rs/index.php/en/",
  "Singidunum University": "https://eng.singidunum.ac.rs/",
  "University of Kragujevac": "https://kg.ac.rs/eng/",
  "University of Niš": "https://www.ni.ac.rs/en/",
  "Belgrade Metropolitan University": "https://www.metropolitan.ac.rs/en/",
  "Specialized private institution": "https://raf.edu.rs/",
  "European University": "https://eu.edu.ge/en",
  "University of Georgia": "https://www.ug.edu.ge/en",
  "Batumi Shota Rustaveli State University": "https://www.bsu.edu.ge/?lang=en",
};

export function getOfficialUniversityUrl(university: string): string | undefined {
  return universityUrls[university];
}

export function getRecordVerificationLabel(program: Program): string {
  if (getCountry(program) === "Georgia") {
    return "Package estimate · Confirm 2027/28";
  }
  if (hasHistoricalIntake(program) && hasPublishedTuition(program)) {
    return "2026/27 published archive";
  }
  if (hasHistoricalIntake(program)) {
    return "2026/27 archive · Confirm tuition";
  }
  return "Confirm 2027/28 fees & intake";
}

export const usdRates = { usdPerEur: 1.0865, rsdPerUsd: 108.7111 };

const usdFormatter = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

export function formatPricesAsUsd(text: string) {
  const withUsdEur = text.replace(/€\s*([\d,]+(?:\.\d+)?)/g, (_original, amountText) => {
    const amount = Number(amountText.replace(/,/g, ""));
    const usd = usdFormatter.format(Math.round(amount * usdRates.usdPerEur));
    return `$${usd}`;
  });
  return withUsdEur.replace(/(\d[\d,]*(?:\.\d+)?)\s*RSD\b/gi, (_original, amountText) => {
    const amount = Number(amountText.replace(/,/g, ""));
    const usd = usdFormatter.format(Math.round(amount / usdRates.rsdPerUsd));
    return `$${usd}`;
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
  if (/general medicine|dentistry bds/i.test(`${program.faculty} ${text}`) && levels.length === 0) {
    levels.push("Integrated medical / dental");
  }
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
    (detail) =>
      /\btuition\b/i.test(detail) &&
      /\$|€|RSD|din|euro|per academic year|per year|per 60 ECTS/i.test(detail),
  );
  return details.length
    ? details.join(" ")
    : "No numeric tuition amount stated in the reviewed details; confirm the current fee.";
}

export function hasPublishedTuition(program: Program) {
  return program.details.some(
    (detail) =>
      /\btuition\b/i.test(detail) &&
      /\$|€|RSD|din|euro|per academic year|per year|per 60 ECTS/i.test(detail),
  );
}

export function getCompactTuition(program: Program) {
  if (!hasPublishedTuition(program)) return "Fee unconfirmed";
  const sentences = program.details
    .filter((detail) => /\btuition\b/i.test(detail))
    .flatMap((detail) => detail.split(/(?<=[.!?])\s+/))
    .filter(
      (sentence) =>
        /\btuition\b/i.test(sentence) &&
        !/installment|non-refundable|proofs?\s+of|payment proofs/i.test(sentence),
    );
  const amounts = sentences
    .flatMap((sentence) => [...sentence.matchAll(/\$(\d[\d,]*)/g)])
    .map((match) => Number(match[1].replace(/,/g, "")))
    .filter((value) => Number.isFinite(value) && value >= 1000);
  if (amounts.length === 0) return "Tuition stated";
  const min = Math.min(...amounts);
  const max = Math.max(...amounts);
  const unit = /per 60 ECTS/i.test(sentences.join(" ")) && !/per academic year|per year/i.test(sentences.join(" "))
    ? "/ 60 ECTS"
    : "/ yr";
  return min === max
    ? `$${usdFormatter.format(min)} ${unit}`
    : `$${usdFormatter.format(min)}–$${usdFormatter.format(max)} ${unit}`;
}

export function getAnnualTuitionNumeric(program: Program): number | null {
  if (!hasPublishedTuition(program)) return null;
  const sentences = program.details
    .filter((detail) => /\btuition\b/i.test(detail))
    .flatMap((detail) => detail.split(/(?<=[.!?])\s+/))
    .filter(
      (sentence) =>
        /\btuition\b/i.test(sentence) &&
        !/installment|non-refundable|proofs?\s+of|payment proofs/i.test(sentence),
    );
  const amounts = sentences
    .flatMap((sentence) => [...sentence.matchAll(/\$(\d[\d,]*)/g)])
    .map((match) => Number(match[1].replace(/,/g, "")))
    .filter((value) => Number.isFinite(value) && value >= 1000);
  return amounts.length ? Math.min(...amounts) : null;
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
  country: "Serbia" | "Georgia";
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
    country: "Serbia",
    kicker: "Serbia · Capital",
    line: "The capital, seen from Kalemegdan.",
    body: "Belgrade sits where the Sava meets the Danube and holds Serbia’s largest concentration of universities, museums, and transport. Faculties are spread across the city, so the neighbourhood you choose shapes your whole student week.",
    image: "/media/belgrade-rivers.jpg",
    alt: "The Victor monument at Kalemegdan looking over the Sava and Danube in Belgrade",
    credit: "Radosław Botev",
    creditHref:
      "https://commons.wikimedia.org/wiki/File:Sava_and_Danube_in_Belgrade,_view_from_Kalemegdan_Park_at_the_Victor_statue.jpg",
    license: "CC BY 3.0 pl",
    licenseHref: "https://creativecommons.org/licenses/by/3.0/pl/deed.en",
  },
  {
    id: "tbilisi-skyline",
    name: "Tbilisi",
    country: "Georgia",
    kicker: "Georgia · Capital",
    line: "Mtkvari River and the Bridge of Peace in golden light.",
    body: "Tbilisi stretches along the Mtkvari River beneath the Caucasus foothills, pairing centuries-old neighbourhoods with active English-taught medical and dental campuses at European University and the University of Georgia.",
    image: tbilisiRiverImg,
    alt: "Tbilisi overlooking the Mtkvari River, Bridge of Peace, and Caucasus foothills",
    credit: "",
    creditHref: "",
    license: "",
    licenseHref: "",
  },
  {
    id: "novi-sad-night",
    name: "Novi Sad",
    country: "Serbia",
    kicker: "Serbia · Danube",
    line: "The Danube from Petrovaradin.",
    body: "Novi Sad is a major university city with a strong identity of its own: the Danube, Petrovaradin Fortress, walkable streets, and a rich Vojvodina mix of languages, food, and architecture.",
    image: "/media/novi-sad-danube.jpg",
    alt: "Night view of Novi Sad and the Danube from Petrovaradin Fortress",
    credit: "Skelanard",
    creditHref:
      "https://commons.wikimedia.org/wiki/File:Varadin_bridge_and_Novi_Sad_from_Petrovaradin_Fortress.jpg",
    license: "CC BY-SA 4.0",
    licenseHref: "https://creativecommons.org/licenses/by-sa/4.0/",
  },
  {
    id: "tbilisi-campus",
    name: "Tbilisi",
    country: "Georgia",
    kicker: "Georgia · Campus Life",
    line: "International medical & university cohorts in Tbilisi.",
    body: "Students from South Asia, the Middle East, Africa, and Europe study General Medicine and Dentistry BDS in Tbilisi, sharing apartment districts in Saburtalo and Vake and completing clinical training across local teaching hospitals.",
    image: georgiaCampusImg,
    alt: "International university students walking across a sunlit stone campus in Tbilisi, Georgia",
    credit: "",
    creditHref: "",
    license: "",
    licenseHref: "",
  },
  {
    id: "tbilisi",
    name: "Tbilisi",
    country: "Georgia",
    kicker: "Georgia · Old Town",
    line: "Old Tbilisi beneath the Narikala fortress.",
    body: "Tbilisi combines a historic hillside old town with a fast-growing international student community, distinct D3 study visa and residence-permit steps, and competitive annual US-dollar tuition packages.",
    image: "/media/tbilisi-old-town.jpg",
    alt: "Old Tbilisi town overlooking the river and Narikala fortress",
    credit: "GeoO",
    creditHref: "https://commons.wikimedia.org/wiki/File:Old_Tbilisi_town_in_Tbilisi,_Georgia.jpg",
    license: "CC BY-SA 4.0",
    licenseHref: "https://creativecommons.org/licenses/by-sa/4.0/",
  },
  {
    id: "nis",
    name: "Niš",
    country: "Serbia",
    kicker: "Serbia · The south",
    line: "A fortress that is still a city gate.",
    body: "Niš connects students to southern Serbia. The stone fortress sits along the walk into town, and lower living costs make it an attractive alternative to larger capitals.",
    image: "/media/nis-fortress.jpg",
    alt: "The stone entrance gate to Niš Fortress under a blue sky",
    credit: "MrPanyGoff; credited to Plamen Agov",
    creditHref: "https://commons.wikimedia.org/wiki/File:Ni%C5%A1_Fortress,_Ni%C5%A1,_Serbia.jpg",
    license: "CC BY-SA 3.0",
    licenseHref: "https://creativecommons.org/licenses/by-sa/3.0/",
  },
  {
    id: "batumi-coast",
    name: "Batumi",
    country: "Georgia",
    kicker: "Georgia · Black Sea",
    line: "Coastal university living on the Black Sea.",
    body: "Batumi offers English-taught Medical Doctor (MD) study at Batumi Shota Rustaveli State University alongside walkable waterfront avenues and lower everyday costs than Tbilisi.",
    image: batumiCityImg,
    alt: "Palm-lined Batumi waterfront boulevard and Black Sea coastline in Georgia",
    credit: "",
    creditHref: "",
    license: "",
    licenseHref: "",
  },
  {
    id: "subotica",
    name: "Subotica",
    country: "Serbia",
    kicker: "Serbia · The north",
    line: "Secession colour on the Hungarian borderlands.",
    body: "Subotica is known for Secession-era architecture and a Serbian-Hungarian cultural setting. Its Faculty of Economics has deep roots here, alongside English-taught sessions held in Novi Sad.",
    image: "/media/subotica-palace.jpg",
    alt: "The ornate yellow and green facade of Raichle Palace in Subotica",
    credit: "Aktron",
    creditHref: "https://commons.wikimedia.org/wiki/File:Subotica,_Rajhlova_palata.jpg",
    license: "CC BY 3.0",
    licenseHref: "https://creativecommons.org/licenses/by/3.0/",
  },
];

function placeById(id: string): Place {
  return places.find((item) => item.id === id) ?? places[0];
}

export const destinationPlaces: Place[] = [
  placeById("belgrade-rivers"),
  placeById("tbilisi"),
  placeById("novi-sad-night"),
  placeById("batumi-coast"),
  placeById("nis"),
  {
    id: "kragujevac",
    name: "Kragujevac",
    country: "Serbia",
    kicker: "Serbia · Central",
    line: "Central Serbia’s university & medical sciences hub.",
    body: "Kragujevac hosts the University of Kragujevac’s Faculty of Medical Sciences, Economics, and Engineering alongside regional clinical teaching and moderate monthly housing costs.",
    image: kragujevacCityImg,
    alt: "Historic brick and stone academic facade on a sunlit square in Kragujevac, Serbia",
    credit: "",
    creditHref: "",
    license: "",
    licenseHref: "",
  },
  placeById("subotica"),
];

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

export const countryArrivalGuides = {
  serbia: {
    label: "Serbia",
    note: "Serbian immigration and ENIC/NARIC recognition timelines vary by faculty, city, and nationality.",
    items: [
      {
        stage: "Before applying",
        title: "ENIC/NARIC recognition & Apostille",
        text: "Validate secondary or university diplomas (Apostille/full legalization), prepare notarized Serbian translations, and file ENIC/NARIC qualification recognition ahead of faculty deadlines.",
      },
      {
        stage: "After an offer",
        title: "First tuition installment & seat confirmation",
        text: "Pay the required registration fee or first tuition installment directly to the faculty bank account, submit entrance-exam/English proof, and obtain your official enrollment certificate.",
      },
      {
        stage: "Before travelling",
        title: "Serbian D-type study visa",
        text: "Check whether your passport requires a Serbian D-type long-stay visa at your nearest Serbian embassy/consulate using your enrollment letter, housing proof, and bank statements.",
      },
      {
        stage: "First days on campus",
        title: "White card (Beli Karton) & temporary residence",
        text: "Register your residential address within 24 hours of arrival with local police (or via your landlord), then apply for your temporary student residence permit and health insurance.",
      },
    ],
  },
  georgia: {
    label: "Georgia",
    note: "Supplied Georgia packages list typical one-time approval and residence fees (~$1,400 total); verify exact official rates directly.",
    items: [
      {
        stage: "Before applying",
        title: "EQE & Ministry of Education approval",
        text: "Submit school transcripts, passport copy, and online interview verification so the university can process Georgian National Center for Educational Quality Enhancement (EQE) & Ministry recognition.",
      },
      {
        stage: "After an offer",
        title: "Ministry decree & official invitation",
        text: "Once the Rector’s order and Ministry enrollment decree are issued, settle initial tuition or package deposits directly per written invoice and receive your official invitation letter.",
      },
      {
        stage: "Before travelling",
        title: "Georgian D3 study visa",
        text: "If your nationality requires an entry visa, apply for a D3 category study visa via the Georgian consular portal or embassy with your Ministry decree, accommodation booking, and insurance.",
      },
      {
        stage: "First days on campus",
        title: "TRC residence extension & local setup",
        text: "Complete document translation/notarization in Tbilisi or Batumi, file for a one-year student residence card (TRC) before your entry stay expires, and activate a local SIM and metro/transit card.",
      },
    ],
  },
} as const;
