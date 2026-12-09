import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, Calculator, Check, ChevronLeft, ChevronRight, ExternalLink, LayoutList, Link2, Plus, RotateCcw, Search, Table2, X } from "lucide-react";
import { logVisitorEvent } from "@/lib/client-tracker";
import {
  fields,
  type Program,
} from "@/lib/directory";
import {
  formatPricesAsUsd,
  getAnnualTuitionNumeric,
  getCompactTuition,
  getCountry,
  getDefaultCmsContent,
  getDurationText,
  getOfficialUniversityUrl,
  getProgramLevels,
  getRecordVerificationLabel,
  getTuitionDetails,
  hasHistoricalIntake,
  hasPublishedTuition,
  matchesDegree,
  matchesDuration,
  sanitizeSafeUrl,
  type CmsInstitution,
  type CmsProgram,
} from "@/lib/cms-types";

const PAGE_SIZE = 6;

const countryOptions = [
  { id: "all", label: "All countries" },
  { id: "Serbia", label: "Serbia" },
  { id: "Georgia", label: "Georgia" },
] as const;

const degrees = [
  { id: "all", label: "Any level" },
  { id: "undergraduate", label: "Bachelor's / undergraduate" },
  { id: "integrated", label: "Integrated degree" },
  { id: "master", label: "Master's" },
  { id: "doctoral", label: "Doctoral" },
];

const durations = [
  { id: "all", label: "Any duration" },
  { id: "up-to-two", label: "Up to 2 years" },
  { id: "three-four", label: "3–4 years" },
  { id: "five-six", label: "5–6 years" },
  { id: "unknown", label: "Duration not stated" },
];

const tuitions = [
  { id: "all", label: "Any status" },
  { id: "published", label: "Tuition amount stated" },
  { id: "missing", label: "Tuition not stated" },
];

const intakes = [
  { id: "all", label: "Any status" },
  { id: "historical", label: "2026/27 information present" },
  { id: "not-listed", label: "No 2026/27 call in this record" },
];

const sorts = [
  { id: "recommended", label: "Directory order" },
  { id: "tuition-asc", label: "Tuition: Low to high" },
  { id: "tuition-desc", label: "Tuition: High to low" },
  { id: "city-asc", label: "City: A–Z" },
];

const COMPARE_STORAGE_KEY = "cigma_compare_v1";

export function Programs({
  programsList,
  institutionsList,
  catalogAdditionsList,
  onPlanProgram,
  onEstimateProgram,
}: {
  programsList?: CmsProgram[];
  institutionsList?: CmsInstitution[];
  catalogAdditionsList?: { title: string; items: string[] }[];
  onPlanProgram?: (programId: string) => void;
  onEstimateProgram?: (programId: string) => void;
}) {
  const defaults = useMemo(() => getDefaultCmsContent(), []);
  const programs = useMemo(
    () => (programsList ?? defaults.programs).filter((p) => p.visible !== false),
    [programsList, defaults.programs],
  );
  const institutions = useMemo(
    () => (institutionsList ?? defaults.institutions).filter((inst) => inst.visible !== false),
    [institutionsList, defaults.institutions],
  );
  const catalogAdditions = catalogAdditionsList ?? defaults.livingConditions.catalogAdditions;
  const allCities = useMemo(
    () => [...new Set(programs.map((program) => program.city))].sort((a, b) => a.localeCompare(b)),
    [programs],
  );

  const searchRef = useRef<HTMLInputElement>(null);
  const inspectorRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  const [country, setCountry] = useState("all");
  const [field, setField] = useState("all");
  const [degree, setDegree] = useState("all");
  const [city, setCity] = useState("all");
  const [duration, setDuration] = useState("all");
  const [tuition, setTuition] = useState("all");
  const [intake, setIntake] = useState("all");
  const [sortBy, setSortBy] = useState("recommended");
  const [viewMode, setViewMode] = useState<"split" | "table">("split");
  const [page, setPage] = useState(1);
  const [activeId, setActiveId] = useState<string>(programs[0]?.id ?? "");
  const [compare, setCompare] = useState<string[]>([]);
  const [note, setNote] = useState("0 of 3 comparison places used.");
  const [linkCopied, setLinkCopied] = useState(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(COMPARE_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          const valid = parsed.filter(
            (id): id is string => typeof id === "string" && programs.some((p) => p.id === id),
          ).slice(0, 3);
          if (valid.length > 0) {
            setCompare(valid);
            setNote(`${valid.length} of 3 comparison places used.`);
          }
        }
      }
      const params = new URLSearchParams(window.location.search);
      const urlCountry = params.get("country");
      const urlField = params.get("field");
      const urlCity = params.get("city");
      const urlProgram = params.get("program");
      const urlCompare = params.get("compare");
      if (urlCountry === "Serbia" || urlCountry === "Georgia") setCountry(urlCountry);
      if (urlField && fields.some((f) => f.id === urlField)) setField(urlField);
      if (urlCity && allCities.includes(urlCity)) setCity(urlCity);
      if (urlProgram && programs.some((p) => p.id === urlProgram)) setActiveId(urlProgram);
      if (urlCompare) {
        const ids = urlCompare
          .split(",")
          .filter((id) => programs.some((p) => p.id === id))
          .slice(0, 3);
        if (ids.length > 0) {
          setCompare(ids);
          setNote(`${ids.length} of 3 comparison places used.`);
        }
      }
    } catch {
      // Ignore storage or URL parsing issues in restricted contexts
    }
  }, [allCities, programs]);

  useEffect(() => {
    try {
      window.localStorage.setItem(COMPARE_STORAGE_KEY, JSON.stringify(compare));
    } catch {
      // Ignore storage write errors
    }
  }, [compare]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const tag = document.activeElement?.tagName;
      if (event.key === "/" && tag !== "INPUT" && tag !== "TEXTAREA" && tag !== "SELECT") {
        event.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const availableCities = useMemo(() => {
    const scoped =
      country === "all"
        ? programs
        : programs.filter((program) => getCountry(program) === country);
    return [...new Set(scoped.map((program) => program.city))].sort((a, b) => a.localeCompare(b));
  }, [country, programs]);

  function handleCountryChange(nextCountry: string) {
    setCountry(nextCountry);
    setPage(1);
    if (nextCountry !== "all" && city !== "all") {
      const stillValid = programs.some(
        (program) => getCountry(program) === nextCountry && program.city === city,
      );
      if (!stillValid) {
        setCity("all");
      }
    }
  }

  const matches = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase();
    const filtered = programs.filter((program) => {
      if (country !== "all" && getCountry(program) !== country) return false;
      if (field !== "all" && program.field !== field) return false;
      if (!matchesDegree(program, degree)) return false;
      if (city !== "all" && program.city !== city) return false;
      if (!matchesDuration(program, duration)) return false;
      if (tuition === "published" && !hasPublishedTuition(program)) return false;
      if (tuition === "missing" && hasPublishedTuition(program)) return false;
      if (intake === "historical" && !hasHistoricalIntake(program)) return false;
      if (intake === "not-listed" && hasHistoricalIntake(program)) return false;
      if (!needle) return true;
      const blob = `${program.label} ${program.city} ${getCountry(program)} ${program.university} ${program.faculty} ${program.description} ${program.details.join(" ")}`.toLocaleLowerCase();
      return blob.includes(needle);
    });

    if (sortBy === "recommended") return filtered;

    return [...filtered].sort((a, b) => {
      if (sortBy === "city-asc") {
        return a.city.localeCompare(b.city) || a.faculty.localeCompare(b.faculty);
      }
      const priceA = getAnnualTuitionNumeric(a);
      const priceB = getAnnualTuitionNumeric(b);
      if (priceA === null && priceB === null) return 0;
      if (priceA === null) return 1;
      if (priceB === null) return -1;
      return sortBy === "tuition-asc" ? priceA - priceB : priceB - priceA;
    });
  }, [programs, query, country, field, degree, city, duration, tuition, intake, sortBy]);

  const totalPages = Math.max(1, Math.ceil(matches.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageStart = (safePage - 1) * PAGE_SIZE;
  const visibleMatches = matches.slice(pageStart, pageStart + PAGE_SIZE);

  const activeProgram =
    matches.find((item) => item.id === activeId) ?? matches[0] ?? null;
  const activeProfile = activeProgram
    ? institutions.find(
        (inst) =>
          inst.id === activeProgram.institutionId ||
          (inst.faculty === activeProgram.faculty && inst.city === activeProgram.city),
      )
    : undefined;
  const activeOfficialUrl = activeProgram
    ? sanitizeSafeUrl(
        activeProgram.officialUrl ||
          activeProfile?.officialUrl ||
          getOfficialUniversityUrl(activeProgram.university),
      ) || undefined
    : undefined;

  const hasActiveFilters =
    query.trim() !== "" ||
    country !== "all" ||
    field !== "all" ||
    degree !== "all" ||
    city !== "all" ||
    duration !== "all" ||
    tuition !== "all" ||
    intake !== "all" ||
    sortBy !== "recommended";

  function resetFilters() {
    setQuery("");
    setCountry("all");
    setField("all");
    setDegree("all");
    setCity("all");
    setDuration("all");
    setTuition("all");
    setIntake("all");
    setSortBy("recommended");
    setPage(1);
  }

  function updateFilter(setter: (val: string) => void, val: string) {
    setter(val);
    setPage(1);
  }

  function copyShareLink() {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    url.search = "";
    if (country !== "all") url.searchParams.set("country", country);
    if (field !== "all") url.searchParams.set("field", field);
    if (city !== "all") url.searchParams.set("city", city);
    if (activeProgram) url.searchParams.set("program", activeProgram.id);
    if (compare.length > 0) url.searchParams.set("compare", compare.join(","));
    url.hash = "programs";
    window.navigator.clipboard?.writeText(url.toString()).catch(() => {});
    setLinkCopied(true);
    window.setTimeout(() => setLinkCopied(false), 2400);
  }

  const selected = compare
    .map((id) => programs.find((program) => program.id === id))
    .filter((program): program is Program => Boolean(program));

  function toggle(program: CmsProgram) {
    setCompare((current) => {
      if (current.includes(program.id)) {
        const next = current.filter((id) => id !== program.id);
        setNote(`${next.length} of 3 comparison places used.`);
        return next;
      }
      if (current.length >= 3) {
        setNote("You can compare up to three records at a time. Remove one before adding another.");
        return current;
      }
      const next = [...current, program.id];
      setNote(`${next.length} of 3 comparison places used.`);
      logVisitorEvent("compare_add", `${program.faculty} (${program.city})`, getCountry(program));
      return next;
    });
  }

  function inspectProgram(programId: string) {
    setActiveId(programId);
    const inspected = programs.find((p) => p.id === programId);
    if (inspected) {
      logVisitorEvent(
        "program_inspect",
        `${inspected.faculty} — ${inspected.university} (${inspected.city})`,
        getCountry(inspected),
      );
    }
    if (viewMode === "table") {
      setViewMode("split");
    }
    if (typeof window !== "undefined" && window.innerWidth < 960) {
      inspectorRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }

  return (
    <section className="section" id="programs">
      <div className="wrap">
        <div className="section-head">
          <div>
            <p className="eyebrow">Selected institution directory</p>
            <h2>
              Explore <em>your options.</em>
            </h2>
          </div>
          <p className="aside">
            Filter all {programs.length} Serbia and Georgia records, inspect full curriculum and fee details side by side, and shortlist up to three options to compare.
          </p>
        </div>

        <div className="tools">
          <div className="tools-top">
            <label className="search">
              <Search aria-hidden="true" />
              <span className="sr-only">Search programs, faculties, or cities</span>
              <input
                ref={searchRef}
                type="search"
                value={query}
                placeholder="Search a subject, faculty, university, or city"
                onChange={(event) => updateFilter(setQuery, event.target.value)}
              />
              <kbd>/</kbd>
            </label>
            <div className="tools-controls">
              <div className="tools-groups">
                <div className="chips" role="group" aria-label="Filter by country">
                  {countryOptions.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      className={country === item.id ? "chip is-on" : "chip"}
                      aria-pressed={country === item.id}
                      onClick={() => handleCountryChange(item.id)}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
                <div className="chips" role="group" aria-label="Filter by field">
                  {fields.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      className={field === item.id ? "chip is-on" : "chip"}
                      aria-pressed={field === item.id}
                      onClick={() => updateFilter(setField, item.id)}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="view-toggle" role="group" aria-label="Directory layout">
                <button
                  type="button"
                  className={viewMode === "split" ? "view-btn is-on" : "view-btn"}
                  aria-pressed={viewMode === "split"}
                  onClick={() => setViewMode("split")}
                >
                  <LayoutList aria-hidden="true" />
                  Inspector
                </button>
                <button
                  type="button"
                  className={viewMode === "table" ? "view-btn is-on" : "view-btn"}
                  aria-pressed={viewMode === "table"}
                  onClick={() => setViewMode("table")}
                >
                  <Table2 aria-hidden="true" />
                  Table
                </button>
              </div>
            </div>
          </div>

          <div className="filters">
            <Filter label="Study level" value={degree} onChange={(v) => updateFilter(setDegree, v)} options={degrees} />
            <Filter
              label="City"
              value={city}
              onChange={(v) => updateFilter(setCity, v)}
              options={[{ id: "all", label: "Any city" }, ...availableCities.map((name) => ({ id: name, label: name }))]}
            />
            <Filter label="Typical duration" value={duration} onChange={(v) => updateFilter(setDuration, v)} options={durations} />
            <Filter label="Tuition status" value={tuition} onChange={(v) => updateFilter(setTuition, v)} options={tuitions} />
            <Filter label="Intake record" value={intake} onChange={(v) => updateFilter(setIntake, v)} options={intakes} />
            <Filter label="Sort by" value={sortBy} onChange={(v) => updateFilter(setSortBy, v)} options={sorts} />
          </div>
        </div>

        <div className="results-bar" aria-live="polite">
          <p className="results">
            {matches.length === 0 ? (
              <>Showing 0 matching records</>
            ) : (
              <>
                Showing <strong>{pageStart + 1}–{Math.min(pageStart + PAGE_SIZE, matches.length)}</strong> of{" "}
                <strong>{matches.length}</strong> matching {matches.length === 1 ? "record" : "records"}
              </>
            )}
          </p>
          <div className="results-actions">
            <button type="button" className="reset-link" onClick={copyShareLink}>
              {linkCopied ? <Check aria-hidden="true" /> : <Link2 aria-hidden="true" />}
              {linkCopied ? "Link copied" : "Share view"}
            </button>
            {hasActiveFilters ? (
              <button type="button" className="reset-link" onClick={resetFilters}>
                <RotateCcw aria-hidden="true" />
                Reset filters
              </button>
            ) : null}
          </div>
        </div>

        {matches.length === 0 ? (
          <div className="empty">
            <Search aria-hidden="true" />
            <h3>No matching programs</h3>
            <p>Try clearing one of the filters or searching a broader subject.</p>
            <button type="button" className="btn btn-line" onClick={resetFilters}>
              Reset all filters
            </button>
          </div>
        ) : viewMode === "split" ? (
          <div className="directory-workspace">
            <div className="directory-list-col">
              <ul className="program-list" aria-label="Program records">
                {visibleMatches.map((program) => {
                  const isActive = activeProgram?.id === program.id;
                  const isCompared = compare.includes(program.id);
                  return (
                    <li key={program.id}>
                      <div className={isActive ? "program-row is-active" : "program-row"}>
                        <button
                          type="button"
                          className="program-row-select"
                          aria-current={isActive ? "true" : undefined}
                          onClick={() => inspectProgram(program.id)}
                        >
                          <span className="program-row-meta">
                            {program.label} · {program.city}, {getCountry(program)} · {program.verificationLabel || getRecordVerificationLabel(program)}
                          </span>
                          <strong className="program-row-title">{program.faculty}</strong>
                          <span className="program-row-uni">{program.university}</span>
                          <span className="program-row-sub">
                            <span>{getProgramLevels(program).join(", ")}</span>
                            <span aria-hidden="true"> · </span>
                            <span className={hasPublishedTuition(program) ? "row-price" : undefined}>
                              {getCompactTuition(program)}
                            </span>
                          </span>
                        </button>
                        <button
                          type="button"
                          className={isCompared ? "row-compare-btn is-on" : "row-compare-btn"}
                          aria-pressed={isCompared}
                          aria-label={
                            isCompared
                              ? `Remove ${program.faculty} from comparison`
                              : `Compare ${program.faculty}`
                          }
                          onClick={() => toggle(program)}
                        >
                          {isCompared ? <Check aria-hidden="true" /> : <Plus aria-hidden="true" />}
                          <span>{isCompared ? "Compared" : "Compare"}</span>
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>

              {totalPages > 1 ? (
                <div className="pagination" aria-label="Program directory pages">
                  <button
                    type="button"
                    className="page-btn"
                    disabled={safePage <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    <ChevronLeft aria-hidden="true" />
                    Previous
                  </button>
                  <span className="page-status">
                    Page {safePage} of {totalPages}
                  </span>
                  <button
                    type="button"
                    className="page-btn"
                    disabled={safePage >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  >
                    Next
                    <ChevronRight aria-hidden="true" />
                  </button>
                </div>
              ) : null}
            </div>

            {activeProgram ? (
              <aside className="program-inspector" ref={inspectorRef} aria-live="polite">
                <div className="inspector-head">
                  <div>
                    <p className="program-meta">
                      <span>{activeProgram.label}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {activeProgram.city}, {getCountry(activeProgram)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{activeProgram.verificationLabel || getRecordVerificationLabel(activeProgram)}</span>
                    </p>
                    <h3>{activeProgram.faculty}</h3>
                    <p className="uni">{activeProgram.university}</p>
                  </div>
                </div>

                <div className="inspector-kpis">
                  <div className="kpi-cell">
                    <span>Country</span>
                    <strong>{getCountry(activeProgram)}</strong>
                  </div>
                  <div className="kpi-cell">
                    <span>Annual tuition</span>
                    <strong>{getCompactTuition(activeProgram)}</strong>
                  </div>
                  <div className="kpi-cell">
                    <span>Study level</span>
                    <strong>{getProgramLevels(activeProgram).join(", ")}</strong>
                  </div>
                  <div className="kpi-cell">
                    <span>City</span>
                    <strong>{activeProgram.city}</strong>
                  </div>
                </div>

                <p className="inspector-desc">{activeProgram.description}</p>

                <dl className="facts-list">
                  <div className="fact-row">
                    <dt>Duration / ECTS</dt>
                    <dd>{getDurationText(activeProgram)}</dd>
                  </div>
                  <div className="fact-row">
                    <dt>Tuition details</dt>
                    <dd>{formatPricesAsUsd(getTuitionDetails(activeProgram))}</dd>
                  </div>
                  {activeProfile ? (
                    <div className="fact-row">
                      <dt>Campus</dt>
                      <dd>{activeProfile.address}</dd>
                    </div>
                  ) : null}
                </dl>

                <div className="inspector-section">
                  <h4>Curriculum &amp; admission details</h4>
                  <ul className="details-list">
                    {activeProgram.details.map((detail) => (
                      <li key={detail}>{formatPricesAsUsd(detail)}</li>
                    ))}
                  </ul>
                </div>

                {activeProfile ? (
                  <div className="inspector-section">
                    <h4>Institution profile</h4>
                    <p>{activeProfile.history}</p>
                    <p>{activeProfile.highlight}</p>
                    <p className="fine">
                      Accommodation:{" "}
                      {activeProfile.accommodation || "No institution-specific housing information published."}
                    </p>
                  </div>
                ) : null}

                <div className="inspector-actions">
                  <button
                    type="button"
                    className={compare.includes(activeProgram.id) ? "btn btn-primary" : "btn btn-line"}
                    aria-pressed={compare.includes(activeProgram.id)}
                    onClick={() => toggle(activeProgram)}
                  >
                    {compare.includes(activeProgram.id) ? (
                      <Check aria-hidden="true" />
                    ) : (
                      <Plus aria-hidden="true" />
                    )}
                    {compare.includes(activeProgram.id) ? "Added to comparison" : "Compare this record"}
                  </button>
                  {onEstimateProgram ? (
                    <a
                      href="#cities"
                      className="btn btn-line"
                      onClick={() => onEstimateProgram(activeProgram.id)}
                    >
                      <Calculator aria-hidden="true" />
                      Estimate Year-1 cost
                    </a>
                  ) : null}
                  {onPlanProgram ? (
                    <a
                      href="#apply-ready"
                      className="btn btn-primary"
                      onClick={() => onPlanProgram(activeProgram.id)}
                    >
                      Build checklist
                      <ArrowRight aria-hidden="true" />
                    </a>
                  ) : null}
                  {activeOfficialUrl ? (
                    <a
                      href={activeOfficialUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-line"
                      onClick={() =>
                        logVisitorEvent(
                          "outbound_uni_click",
                          `${activeProgram.university} (${activeProgram.city})`,
                          getCountry(activeProgram),
                        )
                      }
                    >
                      Official university site
                      <ExternalLink aria-hidden="true" />
                    </a>
                  ) : null}
                </div>
              </aside>
            ) : null}
          </div>
        ) : (
          <div className="directory-table-section">
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th scope="col">Faculty &amp; University</th>
                    <th scope="col">City</th>
                    <th scope="col">Study Level</th>
                    <th scope="col">Duration</th>
                    <th scope="col">Tuition</th>
                    <th scope="col">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleMatches.map((program) => {
                    const isCompared = compare.includes(program.id);
                    return (
                      <tr key={program.id}>
                        <td>
                          <strong>{program.faculty}</strong>
                          <span className="table-sub">{program.university}</span>
                        </td>
                        <td>{program.city}</td>
                        <td>{getProgramLevels(program).join(", ")}</td>
                        <td>{getDurationText(program)}</td>
                        <td>{formatPricesAsUsd(getTuitionDetails(program))}</td>
                        <td>
                          <div className="table-actions">
                            <button
                              type="button"
                              className="table-link-btn"
                              onClick={() => inspectProgram(program.id)}
                            >
                              Inspect
                            </button>
                            <button
                              type="button"
                              className={isCompared ? "table-link-btn is-on" : "table-link-btn"}
                              aria-pressed={isCompared}
                              onClick={() => toggle(program)}
                            >
                              {isCompared ? "Compared" : "Compare"}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {totalPages > 1 ? (
              <div className="pagination" aria-label="Program directory pages">
                <button
                  type="button"
                  className="page-btn"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  <ChevronLeft aria-hidden="true" />
                  Previous
                </button>
                <span className="page-status">
                  Page {safePage} of {totalPages}
                </span>
                <button
                  type="button"
                  className="page-btn"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                >
                  Next
                  <ChevronRight aria-hidden="true" />
                </button>
              </div>
            ) : null}
          </div>
        )}

        <section className="compare" id="compare" hidden={selected.length === 0} aria-live="polite">
          <div className="section-head compare-head">
            <div>
              <p className="eyebrow">Side-by-side comparison</p>
              <h3>Compare selected options</h3>
              <p className="aside">{note}</p>
            </div>
            <button
              type="button"
              className="btn btn-line"
              onClick={() => {
                setCompare([]);
                setNote("0 of 3 comparison places used.");
              }}
            >
              Clear comparison
            </button>
          </div>
          {selected.length > 0 ? (
            <div className="table-wrap">
              <table>
                <caption>
                  Compare institution, study, tuition, and intake details. Confirm every item with the institution before applying.
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Comparison</th>
                    {selected.map((program) => (
                      <th key={program.id} scope="col">
                        {program.faculty} — {program.city}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {(
                    [
                      ["University", (program: Program) => program.university],
                      ["Study options", (program: Program) => program.description],
                      ["Degree levels", (program: Program) => getProgramLevels(program).join(", ")],
                      ["Duration / ECTS", (program: CmsProgram) => getDurationText(program)],
                      ["Tuition", (program: CmsProgram) => getTuitionDetails(program)],
                      ["Record status", (program: CmsProgram) => program.verificationLabel || getRecordVerificationLabel(program)],
                      [
                        "Intake",
                        (program: CmsProgram) =>
                          hasHistoricalIntake(program)
                            ? "Includes 2026/27 information; historical dates may have passed. Confirm next intake."
                            : "No 2026/27 intake details identified; confirm the next call.",
                      ],
                    ] as const
                  ).map(([label, valueFor]) => (
                    <tr key={label}>
                      <th scope="row">{label}</th>
                      {selected.map((program) => (
                        <td key={program.id}>{formatPricesAsUsd(valueFor(program))}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </section>

        <aside className="callout">
          <div className="callout-header">
            <div>
              <p className="eyebrow">National catalogue snapshot · 2026/27</p>
              <h3>More than 180 accredited programs were listed in the cited cycle.</h3>
              <p className="callout-desc">
                This directory contains selected Serbia and Georgia records, not every program or institution. Confirm tuition, intake, visa, and recognition rules directly before payment.
              </p>
            </div>
          </div>
          <details>
            <summary>Show all 21 named 2026/27 additions</summary>
            <div className="additions">
              {catalogAdditions.map((group) => (
                <section key={group.title}>
                  <h4>{group.title}</h4>
                  <ul>
                    {group.items.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          </details>
        </aside>
      </div>

      {selected.length > 0 ? (
        <div className="dock no-print">
          <p>
            <strong>{selected.length} of 3</strong> selected for comparison
          </p>
          <a href="#compare">Review comparison</a>
          <button
            type="button"
            onClick={() => {
              setCompare([]);
              setNote("0 of 3 comparison places used.");
            }}
            aria-label="Clear comparison"
          >
            <X aria-hidden="true" />
          </button>
        </div>
      ) : null}
    </section>
  );
}

function Filter({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: { id: string; label: string }[];
}) {
  return (
    <label className="filter">
      <span>{label}</span>
      <select value={value} onChange={(event) => onChange(event.target.value)}>
        {options.map((option) => (
          <option key={option.id} value={option.id}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}
