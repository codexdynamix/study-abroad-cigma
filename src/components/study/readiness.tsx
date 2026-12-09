import { useEffect, useMemo, useState } from "react";
import { Check, Copy, Printer, RotateCcw } from "lucide-react";
import {
  getCountry,
  getDefaultCmsContent,
  type CmsProgram,
  type LivingConditionsContent,
} from "@/lib/cms-types";

const intakes = [
  { id: "next", label: "Next available intake — dates to confirm" },
  { id: "2027/28", label: "2027/28 planning — not a confirmed call" },
];

const READINESS_STORAGE_KEY = "cigma_readiness_v1";

export function Readiness({
  selectedProgramId = "",
  programsList,
  stepsList,
  readinessItemsList,
  arrivalGuides,
  onProgramChange,
}: {
  selectedProgramId?: string;
  programsList?: CmsProgram[];
  stepsList?: LivingConditionsContent["steps"];
  readinessItemsList?: LivingConditionsContent["readinessItems"];
  arrivalGuides?: LivingConditionsContent["arrivalGuides"];
  onProgramChange?: (id: string) => void;
}) {
  const defaults = useMemo(() => getDefaultCmsContent(), []);
  const programs = useMemo(
    () => (programsList ?? defaults.programs).filter((p) => p.visible !== false),
    [programsList, defaults.programs],
  );
  const steps = stepsList ?? defaults.livingConditions.steps;
  const readinessItems = readinessItemsList ?? defaults.livingConditions.readinessItems;
  const countryArrivalGuides = arrivalGuides ?? defaults.livingConditions.arrivalGuides;

  const [programId, setProgramId] = useState(selectedProgramId);
  const [intake, setIntake] = useState("");
  const [checked, setChecked] = useState<string[]>([]);
  const [questions, setQuestions] = useState("");
  const [built, setBuilt] = useState(false);
  const [copiedBrief, setCopiedBrief] = useState(false);
  const [guideTab, setGuideTab] = useState<"steps" | "arrival" | "after">("steps");
  const [guideCountry, setGuideCountry] = useState<"serbia" | "georgia">("serbia");

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(READINESS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === "object") {
          if (typeof parsed.programId === "string" && programs.some((p) => p.id === parsed.programId)) {
            setProgramId(parsed.programId);
          }
          if (typeof parsed.intake === "string" && intakes.some((i) => i.id === parsed.intake)) {
            setIntake(parsed.intake);
          }
          if (Array.isArray(parsed.checked)) {
            setChecked(
              parsed.checked.filter(
                (id: unknown): id is string =>
                  typeof id === "string" && readinessItems.some((item) => item.id === id),
              ),
            );
          }
          if (typeof parsed.questions === "string") {
            setQuestions(parsed.questions);
          }
          if (parsed.built === true) {
            setBuilt(true);
          }
        }
      }
    } catch {
      // Ignore storage errors
    }
  }, [programs, readinessItems]);

  useEffect(() => {
    if (selectedProgramId) {
      setProgramId(selectedProgramId);
      const match = programs.find((item) => item.id === selectedProgramId);
      if (match) {
        setGuideCountry(getCountry(match) === "Georgia" ? "georgia" : "serbia");
      }
    }
  }, [selectedProgramId, programs]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        READINESS_STORAGE_KEY,
        JSON.stringify({ programId, intake, checked, questions, built }),
      );
    } catch {
      // Ignore storage write errors
    }
  }, [programId, intake, checked, questions, built]);

  const program = programs.find((item) => item.id === programId);
  const intakeLabel = intakes.find((item) => item.id === intake)?.label ?? "";
  const activeCountryGuide = countryArrivalGuides[guideCountry];

  function handleResetChecklist() {
    setProgramId("");
    setIntake("");
    setChecked([]);
    setQuestions("");
    setBuilt(false);
    onProgramChange?.("");
  }

  function handleCopyBrief() {
    if (!program || typeof window === "undefined") return;
    const lines = [
      `Study Abroad Preparation Brief (${getCountry(program)})`,
      `Program: ${program.faculty} — ${program.university} (${program.city})`,
      `Target intake: ${intakeLabel || "To confirm"}`,
      "",
      `Checklist (${checked.length}/${readinessItems.length} complete):`,
      ...readinessItems.map(
        (item) => `- [${checked.includes(item.id) ? "x" : " "}] ${item.label}`,
      ),
    ];
    if (questions.trim()) {
      lines.push("", "Questions for admissions / advisor:", questions.trim());
    }
    window.navigator.clipboard?.writeText(lines.join("\n")).catch(() => {});
    setCopiedBrief(true);
    window.setTimeout(() => setCopiedBrief(false), 2400);
  }

  return (
    <section className="section band" id="apply-ready">
      <div className="wrap">
        <div className="section-head">
          <div>
            <p className="eyebrow">Application readiness &amp; timeline</p>
            <h2>
              Plan your application,
              <br />
              <em>step by step.</em>
            </h2>
          </div>
          <p className="aside">
            Build a private browser-only preparation checklist and question brief alongside the Serbia and Georgia arrival timelines. Progress stays in your browser—nothing is submitted.
          </p>
        </div>
        <div className="ready-grid">
          <form
            className="ready-form"
            onSubmit={(event) => {
              event.preventDefault();
              setBuilt(true);
            }}
          >
            <div className="ready-selects">
              <label className="filter">
                <span>Program or institution to explore</span>
                <select
                  required
                  value={programId}
                  onChange={(event) => {
                    const next = event.target.value;
                    setProgramId(next);
                    onProgramChange?.(next);
                    const match = programs.find((item) => item.id === next);
                    if (match) {
                      setGuideCountry(getCountry(match) === "Georgia" ? "georgia" : "serbia");
                    }
                  }}
                >
                  <option value="">Choose a directory record</option>
                  {programs.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.faculty} — {item.city} ({getCountry(item)})
                    </option>
                  ))}
                </select>
              </label>
              <label className="filter">
                <span>Intended intake</span>
                <select required value={intake} onChange={(event) => setIntake(event.target.value)}>
                  <option value="">Choose an intake plan</option>
                  {intakes.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <fieldset className="ready-checklist">
              <legend>Preparation checklist</legend>
              {readinessItems.map((item) => (
                <label key={item.id} className="check">
                  <input
                    type="checkbox"
                    checked={checked.includes(item.id)}
                    onChange={() =>
                      setChecked((current) =>
                        current.includes(item.id)
                          ? current.filter((id) => id !== item.id)
                          : [...current, item.id],
                      )
                    }
                  />
                  <span>{item.label}</span>
                </label>
              ))}
            </fieldset>
            <label className="filter ready-notes-field">
              <span>Questions to verify with admissions or Cigma (optional, saved locally)</span>
              <textarea
                rows={3}
                value={questions}
                onChange={(event) => setQuestions(event.target.value)}
                placeholder="e.g., Confirm 2027/28 tuition installment dates, Apostille requirement, or dormitory options..."
              />
            </label>
            <div className="ready-actions">
              <button className="btn btn-primary" type="submit">
                Build my checklist
              </button>
              <button
                className="btn btn-line"
                type="button"
                onClick={() => {
                  document.body.classList.add("print-checklist");
                  try {
                    window.print();
                  } finally {
                    document.body.classList.remove("print-checklist");
                  }
                }}
              >
                <Printer aria-hidden="true" />
                Print checklist
              </button>
              {programId || intake || checked.length > 0 || questions ? (
                <button className="btn btn-line" type="button" onClick={handleResetChecklist}>
                  <RotateCcw aria-hidden="true" />
                  Reset
                </button>
              ) : null}
            </div>
            <p className="fine">
              Saved only in this browser. Do not enter personal, passport, or financial account numbers.
            </p>
            {built && program ? (
              <div className="ready-result" aria-live="polite">
                <div className="ready-result-head">
                  <div>
                    <h3>Your preparation checklist</h3>
                    <p className="ready-summary-meta">
                      {program.faculty} in {program.city}, {getCountry(program)} · {intakeLabel}
                    </p>
                  </div>
                  <button type="button" className="reset-link" onClick={handleCopyBrief}>
                    {copiedBrief ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
                    {copiedBrief ? "Brief copied" : "Copy question brief"}
                  </button>
                </div>
                <p className="progress-label">
                  {checked.length} of {readinessItems.length} preparation items marked complete.
                </p>
                <div className="bar-track" aria-hidden="true">
                  <div
                    className="bar-fill"
                    style={{ width: `${(checked.length / readinessItems.length) * 100}%` }}
                  />
                </div>
                <ul className="ready-list">
                  {readinessItems.map((item) => (
                    <li key={item.id}>
                      <strong>{checked.includes(item.id) ? "Ready:" : "Next:"}</strong> {item.label}
                    </li>
                  ))}
                </ul>
                {questions.trim() ? (
                  <div className="ready-questions-preview">
                    <strong>Questions noted:</strong>
                    <p>{questions.trim()}</p>
                  </div>
                ) : null}
                <p className="ready-next-note">
                  Confirm current program requirements and submit through the selected faculty’s official admissions process.
                </p>
              </div>
            ) : null}
          </form>

          <aside className="journey">
            <div className="seg-tabs" role="tablist" aria-label="Admissions and arrival guide">
              <button
                type="button"
                role="tab"
                aria-selected={guideTab === "steps"}
                className={guideTab === "steps" ? "seg-tab is-on" : "seg-tab"}
                onClick={() => setGuideTab("steps")}
              >
                3-Step Process
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={guideTab === "arrival"}
                className={guideTab === "arrival" ? "seg-tab is-on" : "seg-tab"}
                onClick={() => setGuideTab("arrival")}
              >
                Arrival &amp; Visa
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={guideTab === "after"}
                className={guideTab === "after" ? "seg-tab is-on" : "seg-tab"}
                onClick={() => setGuideTab("after")}
              >
                Next Steps
              </button>
            </div>

            {guideTab === "steps" ? (
              <div className="guide-panel">
                <ol className="guide-list">
                  {steps.map((step) => (
                    <li key={step.number}>
                      <span className="guide-num">{step.number}</span>
                      <div>
                        <strong>{step.title}</strong>
                        <p>{step.text}</p>
                      </div>
                    </li>
                  ))}
                </ol>
                <p className="fine">
                  Program availability, fees, and admissions rules can change; confirm the next intake directly before acting.
                </p>
              </div>
            ) : null}

            {guideTab === "arrival" ? (
              <div className="guide-panel">
                <div className="country-switch" role="group" aria-label="Select arrival guide country">
                  <button
                    type="button"
                    className={guideCountry === "serbia" ? "chip is-on" : "chip"}
                    aria-pressed={guideCountry === "serbia"}
                    onClick={() => setGuideCountry("serbia")}
                  >
                    Serbia steps
                  </button>
                  <button
                    type="button"
                    className={guideCountry === "georgia" ? "chip is-on" : "chip"}
                    aria-pressed={guideCountry === "georgia"}
                    onClick={() => setGuideCountry("georgia")}
                  >
                    Georgia steps
                  </button>
                </div>
                <ol className="guide-list">
                  {activeCountryGuide.items.map((card, index) => (
                    <li key={card.title}>
                      <span className="guide-num">{String(index + 1).padStart(2, "0")}</span>
                      <div>
                        <small className="guide-stage">{card.stage}</small>
                        <strong>{card.title}</strong>
                        <p>{card.text}</p>
                      </div>
                    </li>
                  ))}
                </ol>
                <p className="fine">{activeCountryGuide.note}</p>
              </div>
            ) : null}

            {guideTab === "after" ? (
              <div className="guide-panel">
                <ol className="guide-list">
                  <li>
                    <span className="guide-num">01</span>
                    <div>
                      <strong>Confirm the current call</strong>
                      <p>Check the chosen faculty’s active intake, fee schedule, eligibility, and document list.</p>
                    </div>
                  </li>
                  <li>
                    <span className="guide-num">02</span>
                    <div>
                      <strong>Apply through the faculty</strong>
                      <p>The faculty or university makes admission decisions and sets its official submission route.</p>
                    </div>
                  </li>
                  <li>
                    <span className="guide-num">03</span>
                    <div>
                      <strong>Complete pre-arrival steps</strong>
                      <p>Follow the institution’s enrollment instructions and verify immigration, insurance, and housing requirements for your case.</p>
                    </div>
                  </li>
                </ol>
                <p className="fine">
                  Cigma Educational Consultants does not receive or track applications through this website.
                </p>
              </div>
            ) : null}
          </aside>
        </div>
      </div>
    </section>
  );
}
