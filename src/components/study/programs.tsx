import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Plus, Search, X } from "lucide-react";
import {
  catalogAdditions,
  cities,
  fields,
  formatPricesAsUsd,
  getDurationText,
  getProgramLevels,
  getTuitionDetails,
  hasHistoricalIntake,
  hasPublishedTuition,
  institutionFor,
  matchesDegree,
  matchesDuration,
  programs,
  type Program,
} from "@/lib/directory";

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

export function Programs() {
  const searchRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [field, setField] = useState("all");
  const [degree, setDegree] = useState("all");
  const [city, setCity] = useState("all");
  const [duration, setDuration] = useState("all");
  const [tuition, setTuition] = useState("all");
  const [intake, setIntake] = useState("all");
  const [compare, setCompare] = useState<string[]>([]);
  const [note, setNote] = useState("0 of 3 comparison places used.");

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

  const matches = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase();
    return programs.filter((program) => {
      if (field !== "all" && program.field !== field) return false;
      if (!matchesDegree(program, degree)) return false;
      if (city !== "all" && program.city !== city) return false;
      if (!matchesDuration(program, duration)) return false;
      if (tuition === "published" && !hasPublishedTuition(program)) return false;
      if (tuition === "missing" && hasPublishedTuition(program)) return false;
      if (intake === "historical" && !hasHistoricalIntake(program)) return false;
      if (intake === "not-listed" && hasHistoricalIntake(program)) return false;
      if (!needle) return true;
      const blob = `${program.label} ${program.city} ${program.university} ${program.faculty} ${program.description} ${program.details.join(" ")}`.toLocaleLowerCase();
      return blob.includes(needle);
    });
  }, [query, field, degree, city, duration, tuition, intake]);

  const selected = compare
    .map((id) => programs.find((program) => program.id === id))
    .filter((program): program is Program => Boolean(program));

  function toggle(program: Program) {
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
      return next;
    });
  }

  return (
    <section className="section" id="programs">
      <div className="wrap">
        <div className="section-head">
          <div>
            <p className="eyebrow">Selected institution records</p>
            <h2>Explore your options.</h2>
          </div>
          <p className="aside">Search, filter, and compare selected Serbia and Georgia records. This is not a complete national or regional catalogue.</p>
        </div>

        <div className="tools">
          <label className="search">
            <Search aria-hidden="true" />
            <span className="sr-only">Search programs, faculties, or cities</span>
            <input
              ref={searchRef}
              type="search"
              value={query}
              placeholder="Search a subject, faculty, or city"
              onChange={(event) => setQuery(event.target.value)}
            />
            <kbd>/</kbd>
          </label>
          <div className="chips" role="group" aria-label="Filter by field">
            {fields.map((item) => (
              <button
                key={item.id}
                type="button"
                className={field === item.id ? "chip is-on" : "chip"}
                aria-pressed={field === item.id}
                onClick={() => setField(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>
          <div className="filters">
            <Filter label="Study level" value={degree} onChange={setDegree} options={degrees} />
            <Filter
              label="City"
              value={city}
              onChange={setCity}
              options={[{ id: "all", label: "Any city" }, ...cities.map((name) => ({ id: name, label: name }))]}
            />
            <Filter label="Typical duration" value={duration} onChange={setDuration} options={durations} />
            <Filter label="Tuition information" value={tuition} onChange={setTuition} options={tuitions} />
            <Filter label="Intake information" value={intake} onChange={setIntake} options={intakes} />
          </div>
        </div>

        <p className="results" aria-live="polite">
          Showing {matches.length} of {programs.length} selected institution {matches.length === 1 ? "record" : "records"}
        </p>

        {matches.length === 0 ? (
          <div className="empty">
            <Search aria-hidden="true" />
            <h3>No matching programs</h3>
            <p>Try a different search or choose another field.</p>
          </div>
        ) : (
          <div className="program-grid">
            {matches.map((program) => {
              const profile = institutionFor(program);
              const on = compare.includes(program.id);
              return (
                <article key={program.id} className={on ? "program is-compared" : "program"}>
                  <div className="program-top">
                    <span>{program.label}</span>
                    <span>{program.city}</span>
                  </div>
                  <h3>{program.faculty}</h3>
                  <p className="uni">{program.university}</p>
                  <p>{program.description}</p>
                  <ul className="facts">
                    <li>Study level: {getProgramLevels(program).join(", ")}</li>
                    <li>
                      Tuition:{" "}
                      {hasPublishedTuition(program)
                        ? "an amount is stated in the details; verify the active intake"
                        : "not stated in reviewed details"}
                    </li>
                    {profile ? <li>Campus: {profile.address}</li> : null}
                  </ul>
                  {profile ? (
                    <details>
                      <summary>Institution history and highlights</summary>
                      <p>{profile.history}</p>
                      <p>{profile.highlight}</p>
                      <p>Accommodation: {profile.accommodation || "No institution-specific information published."}</p>
                    </details>
                  ) : null}
                  <details>
                    <summary>Full curriculum, tuition and admission information</summary>
                    <ul>
                      <li>Tuition summary: {formatPricesAsUsd(getTuitionDetails(program))}</li>
                      {program.details.map((detail) => (
                        <li key={detail}>{formatPricesAsUsd(detail)}</li>
                      ))}
                    </ul>
                  </details>
                  <button type="button" className={on ? "compare-btn is-on" : "compare-btn"} aria-pressed={on} onClick={() => toggle(program)}>
                    {on ? <Check aria-hidden="true" /> : <Plus aria-hidden="true" />}
                    {on ? "Remove from comparison" : "Compare this record"}
                  </button>
                </article>
              );
            })}
          </div>
        )}

        <section className="compare" id="compare" hidden={selected.length === 0} aria-live="polite">
          <div className="section-head">
            <div>
              <p className="eyebrow">Side-by-side</p>
              <h3>Compare selected options</h3>
              <p>{note}</p>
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
                <caption>Compare institution, study, tuition, and intake details. Confirm every item with the institution before applying.</caption>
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
                      ["Duration / ECTS", (program: Program) => getDurationText(program)],
                      ["Tuition", (program: Program) => getTuitionDetails(program)],
                      [
                        "Intake",
                        (program: Program) =>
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
          <div>
            <p className="eyebrow">National catalogue snapshot · 2026/27</p>
            <h3>More than 180 accredited programs were listed in the cited cycle.</h3>
            <p>
              This directory contains selected Serbia and Georgia records, not every program or institution. Tuition, intake, visa, recognition, and application details must be checked with the institution and relevant authorities before payment.
            </p>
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
            <strong>
              {selected.length} of 3
            </strong>{" "}
            selected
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
