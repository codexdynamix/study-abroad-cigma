import { useMemo, useState } from "react";
import { Plus, RotateCcw, Save, Search, Trash2, X } from "lucide-react";
import {
  formatPricesAsUsd,
  getCompactTuition,
  getCountry,
  getRecordVerificationLabel,
  type CmsCityBudget,
  type CmsInstitution,
  type CmsProgram,
  type CmsSectionKey,
} from "@/lib/cms-types";

export function InstitutionsEditor({
  institutions,
  saving,
  onSave,
  onReset,
}: {
  institutions: CmsInstitution[];
  saving: boolean;
  onSave: (sectionKey: CmsSectionKey, payload: CmsInstitution[]) => Promise<void>;
  onReset: (sectionKey: CmsSectionKey) => Promise<void>;
}) {
  const [items, setItems] = useState<CmsInstitution[]>(institutions);
  const [search, setSearch] = useState("");
  const [activeId, setActiveId] = useState<string>(institutions[0]?.id ?? "");

  const filtered = useMemo(() => {
    const q = search.trim().toLocaleLowerCase();
    if (!q) return items;
    return items.filter((item) =>
      `${item.university} ${item.faculty} ${item.city} ${item.address}`.toLocaleLowerCase().includes(q),
    );
  }, [items, search]);

  const active = items.find((i) => i.id === activeId) ?? filtered[0] ?? null;

  function updateItem(id: string, patch: Partial<CmsInstitution>) {
    setItems((prev) => prev.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  }

  function addInstitution() {
    const id = `institution-${Date.now().toString(36)}`;
    const created: CmsInstitution = {
      id,
      university: "New University",
      faculty: "New Faculty",
      city: "Belgrade",
      address: "",
      history: "",
      highlight: "",
      accommodation: "",
      officialUrl: "",
      visible: true,
    };
    setItems((prev) => [created, ...prev]);
    setActiveId(id);
  }

  function removeInstitution(id: string) {
    setItems((prev) => prev.filter((item) => item.id !== id));
    if (activeId === id) setActiveId("");
  }

  return (
    <div className="adm-stack">
      <div className="adm-toolbar">
        <label className="adm-search">
          <Search aria-hidden="true" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter institutions by university, faculty, or city..."
          />
        </label>
        <div className="adm-toolbar-controls">
          <button type="button" className="btn btn-line adm-btn-sm" onClick={addInstitution}>
            <Plus aria-hidden="true" />
            Add institution
          </button>
          <button
            type="button"
            className="btn btn-line adm-btn-sm"
            disabled={saving}
            onClick={() => onReset("institutions")}
          >
            <RotateCcw aria-hidden="true" />
            Reset defaults
          </button>
          <button
            type="button"
            className="btn btn-primary adm-btn-sm"
            disabled={saving}
            onClick={() => onSave("institutions", items)}
          >
            <Save aria-hidden="true" />
            {saving ? "Saving..." : "Publish institutions"}
          </button>
        </div>
      </div>

      <div className="adm-split">
        <div className="adm-table-card">
          <div className="table-wrap adm-table-wrap">
            <table className="adm-table">
              <thead>
                <tr>
                  <th>Faculty &amp; University</th>
                  <th>City</th>
                  <th>Visible</th>
                  <th>Edit</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((inst) => (
                  <tr key={inst.id} className={active?.id === inst.id ? "is-selected" : undefined}>
                    <td>
                      <strong>{inst.faculty}</strong>
                      <span className="adm-sub">{inst.university}</span>
                    </td>
                    <td>{inst.city}</td>
                    <td>{inst.visible !== false ? "Published" : "Hidden"}</td>
                    <td>
                      <button
                        type="button"
                        className="table-link-btn"
                        onClick={() => setActiveId(inst.id)}
                      >
                        Edit
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {active ? (
          <div className="adm-card adm-inspector">
            <div className="adm-card-head">
              <div>
                <p className="eyebrow">Institution record</p>
                <h3>{active.faculty}</h3>
              </div>
              <button
                type="button"
                className="adm-icon-btn adm-danger-text"
                aria-label="Delete institution"
                onClick={() => removeInstitution(active.id)}
              >
                <Trash2 aria-hidden="true" />
              </button>
            </div>

            <div className="adm-grid-2">
              <label className="adm-field">
                <span>University name</span>
                <input
                  type="text"
                  value={active.university}
                  onChange={(e) => updateItem(active.id, { university: e.target.value })}
                />
              </label>
              <label className="adm-field">
                <span>Faculty / department</span>
                <input
                  type="text"
                  value={active.faculty}
                  onChange={(e) => updateItem(active.id, { faculty: e.target.value })}
                />
              </label>
              <label className="adm-field">
                <span>City</span>
                <input
                  type="text"
                  value={active.city}
                  onChange={(e) => updateItem(active.id, { city: e.target.value })}
                />
              </label>
              <label className="adm-field">
                <span>Campus address</span>
                <input
                  type="text"
                  value={active.address}
                  onChange={(e) => updateItem(active.id, { address: e.target.value })}
                />
              </label>
            </div>

            <label className="adm-field">
              <span>Official website URL</span>
              <input
                type="url"
                value={active.officialUrl ?? ""}
                onChange={(e) => updateItem(active.id, { officialUrl: e.target.value })}
                placeholder="https://..."
              />
            </label>

            <label className="adm-field">
              <span>Institutional history &amp; founding</span>
              <textarea
                rows={3}
                value={active.history}
                onChange={(e) => updateItem(active.id, { history: e.target.value })}
              />
            </label>

            <label className="adm-field">
              <span>Academic &amp; clinical highlights</span>
              <textarea
                rows={3}
                value={active.highlight}
                onChange={(e) => updateItem(active.id, { highlight: e.target.value })}
              />
            </label>

            <label className="adm-field">
              <span>Housing / dormitory details</span>
              <textarea
                rows={2}
                value={active.accommodation}
                onChange={(e) => updateItem(active.id, { accommodation: e.target.value })}
                placeholder="Leave blank if unconfirmed"
              />
            </label>

            <label className="check">
              <input
                type="checkbox"
                checked={active.visible !== false}
                onChange={(e) => updateItem(active.id, { visible: e.target.checked })}
              />
              <span>Visible on public directory</span>
            </label>
          </div>
        ) : null}
      </div>
    </div>
  );
}

const FIELD_LABELS: Record<string, string> = {
  health: "Medicine & health",
  business: "Business",
  engineering: "Engineering & IT",
  science: "Science & humanities",
};

export function ProgramsEditor({
  programs,
  institutions,
  saving,
  onSave,
  onReset,
}: {
  programs: CmsProgram[];
  institutions: CmsInstitution[];
  saving: boolean;
  onSave: (sectionKey: CmsSectionKey, payload: CmsProgram[]) => Promise<void>;
  onReset: (sectionKey: CmsSectionKey) => Promise<void>;
}) {
  const [items, setItems] = useState<CmsProgram[]>(programs);
  const [search, setSearch] = useState("");
  const [countryFilter, setCountryFilter] = useState<"all" | "Serbia" | "Georgia">("all");
  const [activeId, setActiveId] = useState<string>(programs[0]?.id ?? "");

  const filtered = useMemo(() => {
    const q = search.trim().toLocaleLowerCase();
    return items.filter((p) => {
      if (countryFilter !== "all" && getCountry(p) !== countryFilter) return false;
      if (!q) return true;
      return `${p.faculty} ${p.university} ${p.city} ${p.description} ${p.details.join(" ")}`
        .toLocaleLowerCase()
        .includes(q);
    });
  }, [items, search, countryFilter]);

  const active = items.find((p) => p.id === activeId) ?? filtered[0] ?? null;

  function updateProgram(id: string, patch: Partial<CmsProgram>) {
    setItems((prev) => prev.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  }

  function addProgram() {
    const id = `program-${Date.now().toString(36)}`;
    const created: CmsProgram = {
      id,
      field: "business",
      label: "Business",
      city: "Belgrade",
      university: institutions[0]?.university ?? "University of Belgrade",
      faculty: "New Study Program",
      description: "English-taught degree program description.",
      details: ["Duration: four years / 240 ECTS.", "Published tuition: $3,500 per academic year."],
      institutionId: institutions[0]?.id ?? "",
      officialUrl: institutions[0]?.officialUrl ?? "",
      verificationLabel: "Confirm 2027/28 fees & intake",
      visible: true,
    };
    setItems((prev) => [created, ...prev]);
    setActiveId(id);
  }

  function deleteProgram(id: string) {
    setItems((prev) => prev.filter((item) => item.id !== id));
    if (activeId === id) setActiveId("");
  }

  return (
    <div className="adm-stack">
      <div className="adm-toolbar">
        <label className="adm-search">
          <Search aria-hidden="true" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search faculty, university, city, or USD tuition..."
          />
        </label>
        <div className="adm-toolbar-controls">
          <select
            className="adm-select"
            value={countryFilter}
            onChange={(e) => setCountryFilter(e.target.value as "all" | "Serbia" | "Georgia")}
          >
            <option value="all">All countries</option>
            <option value="Serbia">Serbia</option>
            <option value="Georgia">Georgia</option>
          </select>
          <button type="button" className="btn btn-line adm-btn-sm" onClick={addProgram}>
            <Plus aria-hidden="true" />
            Add program
          </button>
          <button
            type="button"
            className="btn btn-line adm-btn-sm"
            disabled={saving}
            onClick={() => onReset("programs")}
          >
            <RotateCcw aria-hidden="true" />
            Reset defaults
          </button>
          <button
            type="button"
            className="btn btn-primary adm-btn-sm"
            disabled={saving}
            onClick={() => onSave("programs", items)}
          >
            <Save aria-hidden="true" />
            {saving ? "Saving..." : "Publish programs"}
          </button>
        </div>
      </div>

      <div className="adm-split">
        <div className="adm-table-card">
          <div className="table-wrap adm-table-wrap">
            <table className="adm-table">
              <thead>
                <tr>
                  <th>Faculty &amp; University</th>
                  <th>City</th>
                  <th>Annual Price</th>
                  <th>Status</th>
                  <th>Edit</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((prog) => (
                  <tr key={prog.id} className={active?.id === prog.id ? "is-selected" : undefined}>
                    <td>
                      <strong>{prog.faculty}</strong>
                      <span className="adm-sub">{prog.university}</span>
                    </td>
                    <td>
                      {prog.city}, {getCountry(prog)}
                    </td>
                    <td className="adm-mono">{getCompactTuition(prog)}</td>
                    <td>{prog.visible !== false ? "Visible" : "Hidden"}</td>
                    <td>
                      <button
                        type="button"
                        className="table-link-btn"
                        onClick={() => setActiveId(prog.id)}
                      >
                        Edit
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {active ? (
          <div className="adm-card adm-inspector">
            <div className="adm-card-head">
              <div>
                <p className="eyebrow">Program &amp; Pricing</p>
                <h3>{active.faculty}</h3>
              </div>
              <button
                type="button"
                className="adm-icon-btn adm-danger-text"
                aria-label="Delete program"
                onClick={() => deleteProgram(active.id)}
              >
                <Trash2 aria-hidden="true" />
              </button>
            </div>

            <div className="adm-grid-2">
              <label className="adm-field">
                <span>Faculty / Program Title</span>
                <input
                  type="text"
                  value={active.faculty}
                  onChange={(e) => updateProgram(active.id, { faculty: e.target.value })}
                />
              </label>
              <label className="adm-field">
                <span>University</span>
                <input
                  type="text"
                  value={active.university}
                  onChange={(e) => updateProgram(active.id, { university: e.target.value })}
                />
              </label>
              <label className="adm-field">
                <span>Field category</span>
                <select
                  value={active.field}
                  onChange={(e) =>
                    updateProgram(active.id, {
                      field: e.target.value,
                      label: FIELD_LABELS[e.target.value] ?? active.label,
                    })
                  }
                >
                  {Object.entries(FIELD_LABELS).map(([k, lbl]) => (
                    <option key={k} value={k}>
                      {lbl}
                    </option>
                  ))}
                </select>
              </label>
              <label className="adm-field">
                <span>City</span>
                <input
                  type="text"
                  value={active.city}
                  onChange={(e) => updateProgram(active.id, { city: e.target.value })}
                />
              </label>
            </div>

            <div className="adm-grid-2">
              <label className="adm-field">
                <span>Linked institution</span>
                <select
                  value={active.institutionId}
                  onChange={(e) => updateProgram(active.id, { institutionId: e.target.value })}
                >
                  <option value="">None / custom</option>
                  {institutions.map((inst) => (
                    <option key={inst.id} value={inst.id}>
                      {inst.faculty} — {inst.city}
                    </option>
                  ))}
                </select>
              </label>
              <label className="adm-field">
                <span>Verification status label</span>
                <input
                  type="text"
                  value={active.verificationLabel ?? getRecordVerificationLabel(active)}
                  onChange={(e) => updateProgram(active.id, { verificationLabel: e.target.value })}
                />
              </label>
            </div>

            <label className="adm-field">
              <span>Official portal URL</span>
              <input
                type="url"
                value={active.officialUrl ?? ""}
                onChange={(e) => updateProgram(active.id, { officialUrl: e.target.value })}
                placeholder="https://..."
              />
            </label>

            <label className="adm-field">
              <span>Summary description</span>
              <textarea
                rows={2}
                value={active.description}
                onChange={(e) => updateProgram(active.id, { description: e.target.value })}
              />
            </label>

            <div className="adm-field">
              <div className="adm-inline-head">
                <span>Curriculum, USD Tuition Prices &amp; Admission Items</span>
                <button
                  type="button"
                  className="table-link-btn"
                  onClick={() =>
                    updateProgram(active.id, { details: [...active.details, ""] })
                  }
                >
                  + Add line item
                </button>
              </div>
              <div className="adm-bullets">
                {active.details.map((line, idx) => (
                  <div key={idx} className="adm-bullet-row">
                    <textarea
                      rows={2}
                      value={line}
                      onChange={(e) => {
                        const next = [...active.details];
                        next[idx] = e.target.value;
                        updateProgram(active.id, { details: next });
                      }}
                    />
                    <button
                      type="button"
                      className="adm-icon-btn adm-danger-text"
                      aria-label="Remove line item"
                      onClick={() => {
                        const next = active.details.filter((_, i) => i !== idx);
                        updateProgram(active.id, { details: next });
                      }}
                    >
                      <X aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
              <span className="fine">
                Use US dollars ($) for all prices (e.g., &quot;Published tuition is $5,500 per academic year.&quot;). Live parsed tuition:{" "}
                <strong>{formatPricesAsUsd(getCompactTuition(active))}</strong>.
              </span>
            </div>

            <label className="check">
              <input
                type="checkbox"
                checked={active.visible !== false}
                onChange={(e) => updateProgram(active.id, { visible: e.target.checked })}
              />
              <span>Visible on public directory</span>
            </label>
          </div>
        ) : null}
      </div>
    </div>
  );
}

export function ExpensesEditor({
  cityBudgets,
  saving,
  onSave,
  onReset,
}: {
  cityBudgets: CmsCityBudget[];
  saving: boolean;
  onSave: (sectionKey: CmsSectionKey, payload: CmsCityBudget[]) => Promise<void>;
  onReset: (sectionKey: CmsSectionKey) => Promise<void>;
}) {
  const [rows, setRows] = useState<CmsCityBudget[]>(cityBudgets);

  function updateRow(idx: number, patch: Partial<CmsCityBudget>) {
    setRows((prev) => prev.map((r, i) => (i === idx ? { ...r, ...patch } : r)));
  }

  function addCity() {
    setRows((prev) => [
      ...prev,
      {
        city: "New City",
        country: "Serbia",
        monthlyBaseline: "$600",
        apartmentRent: "$350",
        total: "$950",
        note: "Indicative monthly student living baseline and outside-centre 1BR rent.",
      },
    ]);
  }

  function removeCity(idx: number) {
    setRows((prev) => prev.filter((_, i) => i !== idx));
  }

  return (
    <div className="adm-stack">
      <div className="adm-toolbar">
        <p className="aside">
          Edit the All-City Cost Table and Year-1 Cost Calculator baselines in US dollars ($). Changes apply immediately across city cards, the comparison table, and the Year-1 estimator.
        </p>
        <div className="adm-toolbar-controls">
          <button type="button" className="btn btn-line adm-btn-sm" onClick={addCity}>
            <Plus aria-hidden="true" />
            Add city row
          </button>
          <button
            type="button"
            className="btn btn-line adm-btn-sm"
            disabled={saving}
            onClick={() => onReset("cityBudgets")}
          >
            <RotateCcw aria-hidden="true" />
            Reset defaults
          </button>
          <button
            type="button"
            className="btn btn-primary adm-btn-sm"
            disabled={saving}
            onClick={() => onSave("cityBudgets", rows)}
          >
            <Save aria-hidden="true" />
            {saving ? "Saving..." : "Publish expenses table"}
          </button>
        </div>
      </div>

      <div className="adm-table-card">
        <div className="table-wrap adm-table-wrap">
          <table className="adm-table">
            <thead>
              <tr>
                <th>City</th>
                <th>Country</th>
                <th>Everyday Costs ($)</th>
                <th>1BR Rent ($)</th>
                <th>Monthly Total ($)</th>
                <th>Footnote</th>
                <th>Remove</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row, idx) => (
                <tr key={idx}>
                  <td>
                    <input
                      className="adm-cell-input"
                      type="text"
                      value={row.city}
                      onChange={(e) => updateRow(idx, { city: e.target.value })}
                    />
                  </td>
                  <td>
                    <select
                      className="adm-cell-input"
                      value={row.country}
                      onChange={(e) =>
                        updateRow(idx, { country: e.target.value as "Serbia" | "Georgia" })
                      }
                    >
                      <option value="Serbia">Serbia</option>
                      <option value="Georgia">Georgia</option>
                    </select>
                  </td>
                  <td>
                    <input
                      className="adm-cell-input adm-mono"
                      type="text"
                      value={row.monthlyBaseline}
                      onChange={(e) => updateRow(idx, { monthlyBaseline: e.target.value })}
                    />
                  </td>
                  <td>
                    <input
                      className="adm-cell-input adm-mono"
                      type="text"
                      value={row.apartmentRent}
                      onChange={(e) => updateRow(idx, { apartmentRent: e.target.value })}
                    />
                  </td>
                  <td>
                    <input
                      className="adm-cell-input adm-mono"
                      type="text"
                      value={row.total}
                      onChange={(e) => updateRow(idx, { total: e.target.value })}
                    />
                  </td>
                  <td>
                    <input
                      className="adm-cell-input"
                      type="text"
                      value={row.note}
                      onChange={(e) => updateRow(idx, { note: e.target.value })}
                    />
                  </td>
                  <td>
                    <button
                      type="button"
                      className="adm-icon-btn adm-danger-text"
                      aria-label={`Remove ${row.city}`}
                      onClick={() => removeCity(idx)}
                    >
                      <Trash2 aria-hidden="true" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
