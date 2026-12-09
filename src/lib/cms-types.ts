import {
  batumiCityImg,
  catalogAdditions,
  cityBudgets as defaultCityBudgets,
  countryArrivalGuides,
  formatPricesAsUsd,
  general,
  georgiaCampusImg,
  getAnnualTuitionNumeric,
  getCityCountry,
  getCompactTuition,
  getCountry,
  getDurationText,
  getOfficialUniversityUrl,
  getProgramLevels,
  getRecordVerificationLabel,
  getTuitionDetails,
  hasHistoricalIntake,
  hasPublishedTuition,
  institutions as defaultInstitutions,
  kragujevacCityImg,
  matchesDegree,
  matchesDuration,
  places as defaultPlaces,
  programs as defaultPrograms,
  readinessItems,
  rsdAmount,
  site as defaultSite,
  steps,
  tbilisiRiverImg,
  type CityBudget,
  type Institution,
  type Place,
  type Program,
} from "@/lib/directory";

export type CmsProgram = Program & {
  officialUrl?: string;
  verificationLabel?: string;
};

export type CmsInstitution = Institution & {
  officialUrl?: string;
};

export type CmsCityBudget = CityBudget & {
  country: "Serbia" | "Georgia";
};

export type CmsPlace = Place & {
  showInHero: boolean;
  showInExplorer: boolean;
};

export type ContactChannels = {
  advisoryEmail: string;
  emailNote: string;
  phoneWhatsapp: string;
  phoneNote: string;
  officeAddress: string;
  officeHours: string;
  jurisdictionNote: string;
  verificationNotice: string;
  statusItems: { label: string; value: string }[];
};

export type MediaSlots = {
  lifeSectionImage: string;
  lifeSectionAlt: string;
  lifeSectionCaption: string;
  closerImage: string;
  closerAlt: string;
};

export type ArrivalGuideCountry = {
  label: string;
  note: string;
  items: { stage: string; title: string; text: string }[];
};

export type LivingConditionsContent = {
  lifeCards: { number: string; title: string; text: string }[];
  benefitsCards: { number: string; title: string; text: string }[];
  communityCards: { title: string; paragraphs: string[] }[];
  steps: { number: string; title: string; text: string }[];
  readinessItems: { id: string; label: string }[];
  arrivalGuides: {
    serbia: ArrivalGuideCountry;
    georgia: ArrivalGuideCountry;
  };
  catalogAdditions: { title: string; items: string[] }[];
};

export type SiteContentPayload = {
  siteInfo: Record<string, string>;
  contactChannels: ContactChannels;
  institutions: CmsInstitution[];
  programs: CmsProgram[];
  cityBudgets: CmsCityBudget[];
  places: CmsPlace[];
  mediaSlots: MediaSlots;
  livingConditions: LivingConditionsContent;
};

export type CmsSectionKey = keyof SiteContentPayload;

export type LeadStatus = "new" | "contacted" | "qualified" | "applied" | "archived";
export type LeadPriority = "low" | "normal" | "high" | "urgent";

export type LeadChecklistState = Record<string, boolean>;

export type LeadRecord = {
  id: number;
  referenceCode: string;
  leadName: string;
  countryOfOrigin: string;
  destination: string;
  programId: string;
  programTitle: string;
  intakePlan: string;
  preferredChannel: string;
  contactHandle: string;
  questions: string;
  status: LeadStatus;
  priority: LeadPriority;
  assignedAdvisor: string;
  internalNotes: string;
  visitorSessionId: string;
  nextFollowupAt: string | null;
  checklist: LeadChecklistState;
  createdAt: string;
  updatedAt: string;
};

export type LeadActivityType =
  | "created"
  | "note"
  | "status_change"
  | "outreach"
  | "checklist"
  | "followup";

export type LeadActivityRecord = {
  id: number;
  inquiryId: number;
  actorName: string;
  activityType: LeadActivityType;
  summary: string;
  createdAt: string;
};

export type AdvisorRole = "admin" | "advisor";

export type AdvisorAccountRecord = {
  id: number;
  name: string;
  email: string;
  role: AdvisorRole;
  active: boolean;
  createdAt: string;
};

export type AuditLogRecord = {
  id: number;
  actorName: string;
  action: string;
  target: string;
  detail: string;
  createdAt: string;
};

export type VisitorEventType =
  | "page_view"
  | "program_inspect"
  | "calculator_use"
  | "compare_add"
  | "inquiry_submit"
  | "outbound_uni_click";

export type VisitorLogRecord = {
  id: number;
  sessionId: string;
  path: string;
  eventType: VisitorEventType;
  eventLabel: string;
  countryFilter: string;
  referrer: string;
  viewportWidth: number;
  userAgent: string;
  createdAt: string;
};

export const BUILTIN_GALLERY_IMAGES: { label: string; src: string }[] = [
  { label: "Belgrade Rivers (Kalemegdan)", src: "/media/belgrade-rivers.jpg" },
  { label: "Belgrade Saint Sava", src: "/media/belgrade-saint-sava.jpg" },
  { label: "Tbilisi Mtkvari Skyline", src: tbilisiRiverImg },
  { label: "Tbilisi Georgia Campus", src: georgiaCampusImg },
  { label: "Tbilisi Old Town", src: "/media/tbilisi-old-town.jpg" },
  { label: "Novi Sad Danube", src: "/media/novi-sad-danube.jpg" },
  { label: "Novi Sad Matica Library", src: "/media/novi-sad-library.jpg" },
  { label: "Niš Fortress Gate", src: "/media/nis-fortress.jpg" },
  { label: "Batumi Black Sea Coast", src: batumiCityImg },
  { label: "Kragujevac Academic Square", src: kragujevacCityImg },
  { label: "Subotica Raichle Palace", src: "/media/subotica-palace.jpg" },
  { label: "Students Studying", src: "/media/students-studying.jpg" },
];

export function sanitizeSafeUrl(value: string | undefined | null): string {
  const raw = (value ?? "").trim();
  if (!raw) return "";
  if (raw.startsWith("/") && !raw.startsWith("//")) return raw;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
  } catch {
    return "";
  }
  return "";
}

export function sanitizeImageSrc(value: string | undefined | null): string {
  const raw = (value ?? "").trim();
  if (!raw) return "";
  if (/^data:image\/(?:png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(raw)) {
    return raw;
  }
  return sanitizeSafeUrl(raw);
}

export function getDefaultCmsContent(): SiteContentPayload {
  const kragujevacPlace: CmsPlace = {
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
    showInHero: false,
    showInExplorer: true,
  };

  const places: CmsPlace[] = [
    ...defaultPlaces.map((item) => ({
      ...item,
      showInHero: true,
      showInExplorer:
        item.id === "belgrade-rivers" ||
        item.id === "tbilisi" ||
        item.id === "novi-sad-night" ||
        item.id === "batumi-coast" ||
        item.id === "nis" ||
        item.id === "subotica",
    })),
    kragujevacPlace,
  ];

  return {
    siteInfo: { ...defaultSite },
    contactChannels: {
      advisoryEmail: "",
      emailNote: "Pending publication · Use inquiry queue meanwhile",
      phoneWhatsapp: "",
      phoneNote: "Pending publication · Will be added prior to launch",
      officeAddress: "",
      officeHours: "Details to be published before accepting documents or fees",
      jurisdictionNote:
        "Registered agency details and formal institutional authorizations will be published prior to accepting formal application fees.",
      verificationNotice:
        "Before paying any fee: Always verify current tuition directly on the university’s official website and obtain a signed written agency agreement stating scope, currency, and refund rules.",
      statusItems: [
        { label: "Direct contacts", value: "Pending · Added prior to launch" },
        { label: "Fee & refund terms", value: "Pending publication · Confirm in writing" },
        { label: "2027/28 tuition & intake", value: "Verify via official university portal" },
        { label: "Guidance inquiry queue", value: "Active · Reference ID issued" },
      ],
    },
    institutions: defaultInstitutions.map((inst) => ({
      ...inst,
      officialUrl: getOfficialUniversityUrl(inst.university) ?? "",
    })),
    programs: defaultPrograms.map((prog) => ({
      ...prog,
      officialUrl: getOfficialUniversityUrl(prog.university) ?? "",
      verificationLabel: getRecordVerificationLabel(prog),
    })),
    cityBudgets: defaultCityBudgets.map((budget) => ({
      ...budget,
      country: getCityCountry(budget.city),
    })),
    places,
    mediaSlots: {
      lifeSectionImage: georgiaCampusImg,
      lifeSectionAlt: "International students walking across a sunlit university campus in Tbilisi, Georgia",
      lifeSectionCaption: "International student life in Tbilisi, Georgia",
      closerImage: tbilisiRiverImg,
      closerAlt: "Tbilisi skyline along the Mtkvari River and Bridge of Peace in golden light, Georgia",
    },
    livingConditions: {
      lifeCards: general.lifeCards.map((item) => ({ ...item })),
      benefitsCards: general.benefitsCards.map((item) => ({ ...item })),
      communityCards: general.communityCards.map((item) => ({
        title: item.title,
        paragraphs: [...item.paragraphs],
      })),
      steps: steps.map((item) => ({ ...item })),
      readinessItems: readinessItems.map((item) => ({ ...item })),
      arrivalGuides: {
        serbia: {
          label: countryArrivalGuides.serbia.label,
          note: countryArrivalGuides.serbia.note,
          items: countryArrivalGuides.serbia.items.map((item) => ({ ...item })),
        },
        georgia: {
          label: countryArrivalGuides.georgia.label,
          note: countryArrivalGuides.georgia.note,
          items: countryArrivalGuides.georgia.items.map((item) => ({ ...item })),
        },
      },
      catalogAdditions: catalogAdditions.map((group) => ({
        title: group.title,
        items: [...group.items],
      })),
    },
  };
}

export {
  formatPricesAsUsd,
  getAnnualTuitionNumeric,
  getCityCountry,
  getCompactTuition,
  getCountry,
  getDurationText,
  getOfficialUniversityUrl,
  getProgramLevels,
  getRecordVerificationLabel,
  getTuitionDetails,
  hasHistoricalIntake,
  hasPublishedTuition,
  matchesDegree,
  matchesDuration,
  rsdAmount,
};
