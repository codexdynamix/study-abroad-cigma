import { useState } from "react";
import { Printer } from "lucide-react";
import { programs, readinessItems } from "@/lib/directory";

const intakes = [
  { id: "next", label: "Next available intake — dates to confirm" },
  { id: "2027/28", label: "2027/28 planning — not a confirmed call" },
];

export function Readiness() {
  const [programId, setProgramId] = useState("");
  const [intake, setIntake] = useState("");
  const [checked, setChecked] = useState<string[]>([]);
  const [built, setBuilt] = useState(false);

  const program = programs.find((item) => item.id === programId);
  const intakeLabel = intakes.find((item) => item.id === intake)?.label ?? "";

  return (
    <section className="section band" id="apply-ready">
      <div className="wrap">
        <div className="section-head">
          <div>
            <p className="eyebrow">A private planning tool</p>
            <h2>
              Get ready to apply,
              <br />
              one step at a time.
            </h2>
          </div>
          <p className="aside">
            This is a readiness checklist, not an application form. It asks for no name, email, passport, or uploaded files and does not send or save your choices.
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
            <label className="filter">
              <span>Program or institution to explore</span>
              <select required value={programId} onChange={(event) => setProgramId(event.target.value)}>
                <option value="">Choose a directory record</option>
                {programs.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.faculty} — {item.city}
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
            <fieldset>
              <legend>Preparation checklist</legend>
              {readinessItems.map((item) => (
                <label key={item.id} className="check">
                  <input
                    type="checkbox"
                    checked={checked.includes(item.id)}
                    onChange={() =>
                      setChecked((current) =>
                        current.includes(item.id) ? current.filter((id) => id !== item.id) : [...current, item.id],
                      )
                    }
                  />
                  <span>{item.label}</span>
                </label>
              ))}
            </fieldset>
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
            </div>
            <p className="fine">Nothing here is submitted, stored, or treated as an application. Do not enter personal or passport information.</p>
            {built && program ? (
              <div className="ready-result" aria-live="polite">
                <h3>Your preparation checklist</h3>
                <p>
                  {program.faculty} in {program.city} · {intakeLabel}
                </p>
                <p className="progress-label">
                  {checked.length} of {readinessItems.length} preparation items marked complete.
                </p>
                <div className="bar-track" aria-hidden="true">
                  <div className="bar-fill" style={{ width: `${(checked.length / readinessItems.length) * 100}%` }} />
                </div>
                <ul>
                  {readinessItems.map((item) => (
                    <li key={item.id}>
                      {checked.includes(item.id) ? "Ready: " : "Next: "}
                      {item.label}
                    </li>
                  ))}
                </ul>
                <p>Confirm current program requirements and submit through the selected faculty’s admissions process.</p>
                <p className="fine">This result is generated in your browser only. It is not sent, stored, or submitted as an application.</p>
              </div>
            ) : null}
          </form>
          <aside className="journey">
            <p className="eyebrow">What happens after preparation</p>
            <ol>
              <li>
                <strong>Confirm the current call.</strong> Check the chosen faculty’s active intake, fee schedule, eligibility, and document list.
              </li>
              <li>
                <strong>Apply through the faculty.</strong> The faculty or university makes admission decisions and sets its official submission route.
              </li>
              <li>
                <strong>Complete pre-arrival steps.</strong> Follow the institution’s enrollment instructions and verify immigration, insurance, and housing requirements for your case.
              </li>
            </ol>
            <p>Cigma Educational Consultants does not receive or track applications through this website.</p>
          </aside>
        </div>
      </div>
    </section>
  );
}
