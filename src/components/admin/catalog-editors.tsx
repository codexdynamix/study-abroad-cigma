import { useEffect, useMemo, useState } from "react";
import { ExternalLink, Plus, RotateCcw, Save, Search, Trash2, X } from "lucide-react";
import {
  formatPricesAsUsd,
  getAnnualTuitionNumeric,
  getCompactTuition,
  getCountry,
  getRecordVerificationLabel,
  hasPublishedTuition,
  rsdAmount,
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
  const [cityFilter, setCityFilter] = useState("all");
  const [visibilityFilter, setVisibilityFilter] = useState<"all" | "published" | "hidden">("all");
  const [sortBy, setSortBy] = useState<"default" | "faculty" | "university" | "city">("default");
  const [activeId, setActiveId] = useState<string>("");
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const cities = useMemo(
    () => [...new Set(items.map((i) => i.city).filter(Boolean))].sort(),
    [items],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLocaleLowerCase();
    const list = items.filter((item) => {
      if (cityFilter !== "all" && item.city !== cityFilter) return false;
      const isVisible = item.visible !== false;
      if (visibilityFilter === "published" && !isVisible) return false;
      if (visibilityFilter === "hidden" && isVisible) return false;
      if (!q) return true;
      return `${item.university} ${item.faculty} ${item.city} ${item.address}`
        .toLocaleLowerCase()
        .includes(q);
    });
    if (sortBy === "default") return list;
    return [...list].sort((a, b) => {
      if (sortBy === "faculty") return a.faculty.localeCompare(b.faculty);
      if (sortBy === "university") return a.university.localeCompare(b.university);
      return a.city.localeCompare(b.city) || a.faculty.localeCompare(b.faculty);
    });
  }, [items, search, cityFilter, visibilityFilter, sortBy]);

  const active = items.find((i) => i.id === activeId) ?? null;

  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setActiveId("");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active]);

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
    setConfirmDeleteId(null);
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
          <select
            className="adm-select"
            aria-label="Filter by city"
            value={cityFilter}
            onChange={(e) => setCityFilter(e.target.value)}
          >
            <option value="all">All cities ({items.length})</option>
            {cities.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <select
            className="adm-select"
            aria-label="Filter by visibility"
            value={visibilityFilter}
            onChange={(e) =>
              setVisibilityFilter(e.target.value as "all" | "published" | "hidden")
            }
          >
            <option value="all">All statuses</option>
            <option value="published">Published</option>
            <option value="hidden">Hidden</option>
          </select>
          <select
            className="adm-select"
            aria-label="Sort institutions"
            value={sortBy}
            onChange={(e) =>
              setSortBy(e.target.value as "default" | "faculty" | "university" | "city")
            }
          >
            <option value="default">Directory order</option>
            <option value="faculty">Faculty (A–Z)</option>
            <option value="university">University (A–Z)</option>
            <option value="city">City (A–Z)</option>
          </select>
          <button type="button" className="btn btn-line adm-btn-sm" onClick={addInstitution}>
            <Plus aria-hidden="true" />
            Add institution
          </button>
          {confirmReset ? (
            <div className="adm-confirm-inline">
              <span>Restore defaults?</span>
              <button
                type="button"
                className="btn btn-line adm-btn-sm"
                onClick={() => setConfirmReset(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-line adm-btn-sm adm-danger-text"
                disabled={saving}
                onClick={() => {
                  setConfirmReset(false);
                  void onReset("institutions");
                }}
              >
                Confirm reset
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="btn btn-line adm-btn-sm"
              disabled={saving}
              onClick={() => setConfirmReset(true)}
            >
              <RotateCcw aria-hidden="true" />
              Reset defaults
            </button>
          )}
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

      <div className="adm-table-card">
        {filtered.length === 0 ? (
          <div className="adm-empty">
            <p>No institutions match your current filter.</p>
            <button
              type="button"
              className="btn btn-line adm-btn-sm"
              onClick={() => {
                setSearch("");
                setCityFilter("all");
                setVisibilityFilter("all");
              }}
            >
              Clear filters
            </button>
          </div>
        ) : (
          <div className="table-wrap adm-table-wrap">
            <table className="adm-table">
              <thead>
                <tr>
                  <th>Faculty &amp; University</th>
                  <th>City &amp; Address</th>
                  <th>Official Portal</th>
                  <th>Visibility</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((inst) => (
                  <tr key={inst.id} className={active?.id === inst.id ? "is-selected" : undefined}>
                    <td>
                      <button
                        type="button"
                        className="adm-row-link"
                        onClick={() => setActiveId(inst.id)}
                      >
                        <strong>{inst.faculty}</strong>
                      </button>
                      <span className="adm-sub">{inst.university}</span>
                    </td>
                    <td>
                      <strong>{inst.city}</strong>
                      <span className="adm-sub">{inst.address || "Address pending"}</span>
                    </td>
                    <td>
                      {inst.officialUrl ? (
                        <a
                          href={inst.officialUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="table-link-btn"
                          style={{ display: "inline-flex", alignItems: "center", gap: "0.3rem" }}
                        >
                          Portal
                          <ExternalLink aria-hidden="true" style={{ width: "0.8rem", height: "0.8rem" }} />
                        </a>
                      ) : (
                        <span className="adm-sub">Not linked</span>
                      )}
                    </td>
                    <td>
                      <button
                        type="button"
                        className="adm-chip-btn"
                        onClick={() =>
                          updateItem(inst.id, { visible: inst.visible === false })
                        }
                      >
                        {inst.visible !== false ? "Published" : "Hidden"}
                      </button>
                    </td>
                    <td>
                      {confirmDeleteId === inst.id ? (
                        <div className="adm-row-actions">
                          <button
                            type="button"
                            className="table-link-btn adm-danger-text"
                            onClick={() => removeInstitution(inst.id)}
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            className="table-link-btn"
                            onClick={() => setConfirmDeleteId(null)}
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <div className="adm-row-actions">
                          <button
                            type="button"
                            className="table-link-btn"
                            onClick={() => setActiveId(inst.id)}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="adm-icon-btn adm-danger-text"
                            aria-label={`Delete ${inst.faculty}`}
                            onClick={() => setConfirmDeleteId(inst.id)}
                          >
                            <Trash2 aria-hidden="true" />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {active ? (
        <div
          className="adm-drawer-backdrop"
          role="presentation"
          onClick={() => setActiveId("")}
        >
          <aside
            className="adm-drawer"
            role="dialog"
            aria-modal="true"
            aria-label={`Edit institution ${active.faculty}`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="adm-drawer-head">
              <div>
                <p className="eyebrow" style={{ margin: 0 }}>
                  Institution record · {active.city}
                </p>
                <h2>{active.faculty}</h2>
              </div>
              <button
                type="button"
                className="adm-icon-btn"
                aria-label="Close institution drawer"
                onClick={() => setActiveId("")}
              >
                <X aria-hidden="true" />
              </button>
            </div>

            <div className="adm-drawer-body">
              <div className="adm-stack">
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
            </div>

            <div className="adm-drawer-foot">
              {confirmDeleteId === active.id ? (
                <div className="adm-confirm-inline">
                  <span>Delete this institution?</span>
                  <button
                    type="button"
                    className="btn btn-line adm-btn-sm"
                    onClick={() => setConfirmDeleteId(null)}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    className="btn btn-line adm-btn-sm adm-danger-text"
                    onClick={() => removeInstitution(active.id)}
                  >
                    Confirm delete
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  className="btn btn-line adm-btn-sm adm-danger-text"
                  onClick={() => setConfirmDeleteId(active.id)}
                >
                  <Trash2 aria-hidden="true" />
                  Delete institution
                </button>
              )}

              <div className="adm-actions">
                <button
                  type="button"
                  className="btn btn-line adm-btn-sm"
                  onClick={() => setActiveId("")}
                >
                  Done
                </button>
                <button
                  type="button"
                  className="btn btn-primary adm-btn-sm"
                  disabled={saving}
                  onClick={() => void onSave("institutions", items)}
                >
                  <Save aria-hidden="true" />
                  {saving ? "Publishing..." : "Publish institutions"}
                </button>
              </div>
            </div>
          </aside>
        </div>
      ) : null}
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
  const [fieldFilter, setFieldFilter] = useState<string>("all");
  const [cityFilter, setCityFilter] = useState<string>("all");
  const [tuitionFilter, setTuitionFilter] = useState<"all" | "stated" | "missing">("all");
  const [visibilityFilter, setVisibilityFilter] = useState<"all" | "visible" | "hidden">("all");
  const [sortBy, setSortBy] = useState<"default" | "faculty" | "price-asc" | "price-desc" | "city">("default");
  const [activeId, setActiveId] = useState<string>("");
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const cities = useMemo(
    () =>
      [
        ...new Set(
          items
            .filter((p) => countryFilter === "all" || getCountry(p) === countryFilter)
            .map((p) => p.city)
            .filter(Boolean),
        ),
      ].sort(),
    [items, countryFilter],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLocaleLowerCase();
    const list = items.filter((p) => {
      if (countryFilter !== "all" && getCountry(p) !== countryFilter) return false;
      if (fieldFilter !== "all" && p.field !== fieldFilter) return false;
      if (cityFilter !== "all" && p.city !== cityFilter) return false;
      const stated = hasPublishedTuition(p);
      if (tuitionFilter === "stated" && !stated) return false;
      if (tuitionFilter === "missing" && stated) return false;
      const isVisible = p.visible !== false;
      if (visibilityFilter === "visible" && !isVisible) return false;
      if (visibilityFilter === "hidden" && isVisible) return false;
      if (!q) return true;
      return `${p.faculty} ${p.university} ${p.city} ${p.description} ${p.details.join(" ")}`
        .toLocaleLowerCase()
        .includes(q);
    });
    if (sortBy === "default") return list;
    return [...list].sort((a, b) => {
      if (sortBy === "faculty") return a.faculty.localeCompare(b.faculty);
      if (sortBy === "city") return a.city.localeCompare(b.city) || a.faculty.localeCompare(b.faculty);
      const pa = getAnnualTuitionNumeric(a);
      const pb = getAnnualTuitionNumeric(b);
      if (pa === null && pb === null) return 0;
      if (pa === null) return 1;
      if (pb === null) return -1;
      return sortBy === "price-asc" ? pa - pb : pb - pa;
    });
  }, [items, search, countryFilter, fieldFilter, cityFilter, tuitionFilter, visibilityFilter, sortBy]);

  const active = items.find((p) => p.id === activeId) ?? null;

  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setActiveId("");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active]);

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
    setConfirmDeleteId(null);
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
          <button type="button" className="btn btn-line adm-btn-sm" onClick={addProgram}>
            <Plus aria-hidden="true" />
            Add program
          </button>
          {confirmReset ? (
            <div className="adm-confirm-inline">
              <span>Restore defaults?</span>
              <button
                type="button"
                className="btn btn-line adm-btn-sm"
                onClick={() => setConfirmReset(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-line adm-btn-sm adm-danger-text"
                disabled={saving}
                onClick={() => {
                  setConfirmReset(false);
                  void onReset("programs");
                }}
              >
                Confirm reset
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="btn btn-line adm-btn-sm"
              disabled={saving}
              onClick={() => setConfirmReset(true)}
            >
              <RotateCcw aria-hidden="true" />
              Reset defaults
            </button>
          )}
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

      <div className="adm-toolbar">
        <div className="adm-toolbar-controls">
          <select
            className="adm-select"
            aria-label="Filter by country"
            value={countryFilter}
            onChange={(e) => {
              setCountryFilter(e.target.value as "all" | "Serbia" | "Georgia");
              setCityFilter("all");
            }}
          >
            <option value="all">All countries ({items.length})</option>
            <option value="Serbia">Serbia</option>
            <option value="Georgia">Georgia</option>
          </select>
          <select
            className="adm-select"
            aria-label="Filter by city"
            value={cityFilter}
            onChange={(e) => setCityFilter(e.target.value)}
          >
            <option value="all">All cities</option>
            {cities.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <select
            className="adm-select"
            aria-label="Filter by field"
            value={fieldFilter}
            onChange={(e) => setFieldFilter(e.target.value)}
          >
            <option value="all">All fields</option>
            {Object.entries(FIELD_LABELS).map(([k, lbl]) => (
              <option key={k} value={k}>
                {lbl}
              </option>
            ))}
          </select>
          <select
            className="adm-select"
            aria-label="Filter by tuition status"
            value={tuitionFilter}
            onChange={(e) =>
              setTuitionFilter(e.target.value as "all" | "stated" | "missing")
            }
          >
            <option value="all">All tuition</option>
            <option value="stated">Tuition stated</option>
            <option value="missing">Tuition not stated</option>
          </select>
          <select
            className="adm-select"
            aria-label="Filter by visibility"
            value={visibilityFilter}
            onChange={(e) =>
              setVisibilityFilter(e.target.value as "all" | "visible" | "hidden")
            }
          >
            <option value="all">All visibility</option>
            <option value="visible">Visible</option>
            <option value="hidden">Hidden</option>
          </select>
          <select
            className="adm-select"
            aria-label="Sort programs"
            value={sortBy}
            onChange={(e) =>
              setSortBy(
                e.target.value as "default" | "faculty" | "price-asc" | "price-desc" | "city",
              )
            }
          >
            <option value="default">Directory order</option>
            <option value="faculty">Faculty (A–Z)</option>
            <option value="city">City (A–Z)</option>
            <option value="price-asc">Tuition: Low to High</option>
            <option value="price-desc">Tuition: High to Low</option>
          </select>
        </div>
        <span className="adm-sub">
          Showing {filtered.length} of {items.length} programs
        </span>
      </div>

      <div className="adm-table-card">
        {filtered.length === 0 ? (
          <div className="adm-empty">
            <p>No programs match your current filter.</p>
            <button
              type="button"
              className="btn btn-line adm-btn-sm"
              onClick={() => {
                setSearch("");
                setCountryFilter("all");
                setCityFilter("all");
                setFieldFilter("all");
                setTuitionFilter("all");
                setVisibilityFilter("all");
              }}
            >
              Clear filters
            </button>
          </div>
        ) : (
          <div className="table-wrap adm-table-wrap">
            <table className="adm-table">
              <thead>
                <tr>
                  <th>Faculty &amp; University</th>
                  <th>Field</th>
                  <th>City &amp; Country</th>
                  <th>Annual Tuition</th>
                  <th>Visibility</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((prog) => (
                  <tr key={prog.id} className={active?.id === prog.id ? "is-selected" : undefined}>
                    <td>
                      <button
                        type="button"
                        className="adm-row-link"
                        onClick={() => setActiveId(prog.id)}
                      >
                        <strong>{prog.faculty}</strong>
                      </button>
                      <span className="adm-sub">{prog.university}</span>
                    </td>
                    <td>{FIELD_LABELS[prog.field] ?? prog.label}</td>
                    <td>
                      {prog.city}, {getCountry(prog)}
                    </td>
                    <td className="adm-mono">
                      <strong>{formatPricesAsUsd(getCompactTuition(prog))}</strong>
                      <span className="adm-sub">
                        {prog.verificationLabel ?? getRecordVerificationLabel(prog)}
                      </span>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="adm-chip-btn"
                        onClick={() =>
                          updateProgram(prog.id, { visible: prog.visible === false })
                        }
                      >
                        {prog.visible !== false ? "Visible" : "Hidden"}
                      </button>
                    </td>
                    <td>
                      {confirmDeleteId === prog.id ? (
                        <div className="adm-row-actions">
                          <button
                            type="button"
                            className="table-link-btn adm-danger-text"
                            onClick={() => deleteProgram(prog.id)}
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            className="table-link-btn"
                            onClick={() => setConfirmDeleteId(null)}
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <div className="adm-row-actions">
                          <button
                            type="button"
                            className="table-link-btn"
                            onClick={() => setActiveId(prog.id)}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="adm-icon-btn adm-danger-text"
                            aria-label={`Delete ${prog.faculty}`}
                            onClick={() => setConfirmDeleteId(prog.id)}
                          >
                            <Trash2 aria-hidden="true" />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {active ? (
        <div
          className="adm-drawer-backdrop"
          role="presentation"
          onClick={() => setActiveId("")}
        >
          <aside
            className="adm-drawer"
            role="dialog"
            aria-modal="true"
            aria-label={`Edit program ${active.faculty}`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="adm-drawer-head">
              <div>
                <p className="eyebrow" style={{ margin: 0 }}>
                  Program &amp; Pricing · {active.city}, {getCountry(active)}
                </p>
                <h2>{active.faculty}</h2>
              </div>
              <button
                type="button"
                className="adm-icon-btn"
                aria-label="Close program drawer"
                onClick={() => setActiveId("")}
              >
                <X aria-hidden="true" />
              </button>
            </div>

            <div className="adm-drawer-body">
              <div className="adm-stack">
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
                      onChange={(e) =>
                        updateProgram(active.id, { verificationLabel: e.target.value })
                      }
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
            </div>

            <div className="adm-drawer-foot">
              {confirmDeleteId === active.id ? (
                <div className="adm-confirm-inline">
                  <span>Delete this program?</span>
                  <button
                    type="button"
                    className="btn btn-line adm-btn-sm"
                    onClick={() => setConfirmDeleteId(null)}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    className="btn btn-line adm-btn-sm adm-danger-text"
                    onClick={() => deleteProgram(active.id)}
                  >
                    Confirm delete
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  className="btn btn-line adm-btn-sm adm-danger-text"
                  onClick={() => setConfirmDeleteId(active.id)}
                >
                  <Trash2 aria-hidden="true" />
                  Delete program
                </button>
              )}

              <div className="adm-actions">
                <button
                  type="button"
                  className="btn btn-line adm-btn-sm"
                  onClick={() => setActiveId("")}
                >
                  Done
                </button>
                <button
                  type="button"
                  className="btn btn-primary adm-btn-sm"
                  disabled={saving}
                  onClick={() => void onSave("programs", items)}
                >
                  <Save aria-hidden="true" />
                  {saving ? "Publishing..." : "Publish programs"}
                </button>
              </div>
            </div>
          </aside>
        </div>
      ) : null}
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
  const [search, setSearch] = useState("");
  const [countryFilter, setCountryFilter] = useState<"all" | "Serbia" | "Georgia">("all");
  const [sortBy, setSortBy] = useState<"default" | "city" | "total-asc" | "total-desc">("default");

  const indexedFiltered = useMemo(() => {
    const q = search.trim().toLocaleLowerCase();
    const list = rows
      .map((row, idx) => ({ row, idx }))
      .filter(({ row }) => {
        if (countryFilter !== "all" && row.country !== countryFilter) return false;
        if (!q) return true;
        return `${row.city} ${row.country} ${row.note}`.toLocaleLowerCase().includes(q);
      });
    if (sortBy === "default") return list;
    return [...list].sort((a, b) => {
      if (sortBy === "city") return a.row.city.localeCompare(b.row.city);
      const ta = rsdAmount(a.row.total) ?? 0;
      const tb = rsdAmount(b.row.total) ?? 0;
      return sortBy === "total-asc" ? ta - tb : tb - ta;
    });
  }, [rows, search, countryFilter, sortBy]);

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

      <div className="adm-toolbar">
        <label className="adm-search">
          <Search aria-hidden="true" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter cities or footnotes..."
          />
        </label>
        <div className="adm-toolbar-controls">
          <select
            className="adm-select"
            aria-label="Filter expenses by country"
            value={countryFilter}
            onChange={(e) => setCountryFilter(e.target.value as "all" | "Serbia" | "Georgia")}
          >
            <option value="all">All countries ({rows.length})</option>
            <option value="Serbia">Serbia</option>
            <option value="Georgia">Georgia</option>
          </select>
          <select
            className="adm-select"
            aria-label="Sort expenses"
            value={sortBy}
            onChange={(e) =>
              setSortBy(e.target.value as "default" | "city" | "total-asc" | "total-desc")
            }
          >
            <option value="default">Default order</option>
            <option value="city">City (A–Z)</option>
            <option value="total-asc">Monthly Total: Low to High</option>
            <option value="total-desc">Monthly Total: High to Low</option>
          </select>
        </div>
      </div>

      <div className="adm-table-card">
        {indexedFiltered.length === 0 ? (
          <div className="adm-empty">
            <p>No city cost rows match your filter.</p>
            <button
              type="button"
              className="btn btn-line adm-btn-sm"
              onClick={() => {
                setSearch("");
                setCountryFilter("all");
              }}
            >
              Clear filters
            </button>
          </div>
        ) : (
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
                {indexedFiltered.map(({ row, idx }) => (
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
        )}
      </div>
    </div>
  );
}
