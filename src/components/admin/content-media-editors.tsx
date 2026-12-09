import { useState } from "react";
import { Plus, RotateCcw, Save, Trash2, Upload } from "lucide-react";
import {
  BUILTIN_GALLERY_IMAGES,
  type CmsPlace,
  type CmsSectionKey,
  type ContactChannels,
  type LivingConditionsContent,
  type MediaSlots,
} from "@/lib/cms-types";

export function ContactsDisclosuresEditor({
  contactChannels,
  siteInfo,
  saving,
  onSave,
  onReset,
}: {
  contactChannels: ContactChannels;
  siteInfo: Record<string, string>;
  saving: boolean;
  onSave: (sectionKey: CmsSectionKey, payload: unknown) => Promise<void>;
  onReset: (sectionKey: CmsSectionKey) => Promise<void>;
}) {
  const [channels, setChannels] = useState<ContactChannels>(contactChannels);
  const [info, setInfo] = useState<Record<string, string>>(siteInfo);

  async function saveAll() {
    await onSave("contactChannels", channels);
    await onSave("siteInfo", info);
  }

  return (
    <div className="adm-stack">
      <div className="adm-toolbar">
        <p className="aside">
          Manage official Cigma email, phone/WhatsApp, registered office address, pre-launch publication statuses, and legal/fee disclosures.
        </p>
        <div className="adm-toolbar-controls">
          <button
            type="button"
            className="btn btn-line adm-btn-sm"
            disabled={saving}
            onClick={() => onReset("contactChannels")}
          >
            <RotateCcw aria-hidden="true" />
            Reset contacts
          </button>
          <button type="button" className="btn btn-primary adm-btn-sm" disabled={saving} onClick={saveAll}>
            <Save aria-hidden="true" />
            {saving ? "Saving..." : "Publish contacts & disclosures"}
          </button>
        </div>
      </div>

      <div className="adm-card adm-stack">
        <h3>Direct Consultation Channels</h3>
        <div className="adm-grid-2">
          <label className="adm-field">
            <span>Advisory email (leave blank for pending notice)</span>
            <input
              type="email"
              value={channels.advisoryEmail}
              onChange={(e) => setChannels({ ...channels, advisoryEmail: e.target.value })}
              placeholder="e.g., admissions@cigma.example"
            />
          </label>
          <label className="adm-field">
            <span>Email helper note</span>
            <input
              type="text"
              value={channels.emailNote}
              onChange={(e) => setChannels({ ...channels, emailNote: e.target.value })}
            />
          </label>
          <label className="adm-field">
            <span>Phone &amp; WhatsApp number</span>
            <input
              type="text"
              value={channels.phoneWhatsapp}
              onChange={(e) => setChannels({ ...channels, phoneWhatsapp: e.target.value })}
              placeholder="e.g., +381 11 000 0000"
            />
          </label>
          <label className="adm-field">
            <span>Phone / WhatsApp note</span>
            <input
              type="text"
              value={channels.phoneNote}
              onChange={(e) => setChannels({ ...channels, phoneNote: e.target.value })}
            />
          </label>
          <label className="adm-field">
            <span>Registered office address</span>
            <input
              type="text"
              value={channels.officeAddress}
              onChange={(e) => setChannels({ ...channels, officeAddress: e.target.value })}
              placeholder="Street, city, country"
            />
          </label>
          <label className="adm-field">
            <span>Office hours / pending message</span>
            <input
              type="text"
              value={channels.officeHours}
              onChange={(e) => setChannels({ ...channels, officeHours: e.target.value })}
            />
          </label>
        </div>
        <label className="adm-field">
          <span>Contact card intro &amp; jurisdiction note</span>
          <textarea
            rows={2}
            value={channels.jurisdictionNote}
            onChange={(e) => setChannels({ ...channels, jurisdictionNote: e.target.value })}
          />
        </label>
        <label className="adm-field">
          <span>Payment verification notice</span>
          <textarea
            rows={2}
            value={channels.verificationNotice}
            onChange={(e) => setChannels({ ...channels, verificationNotice: e.target.value })}
          />
        </label>
      </div>

      <div className="adm-card adm-stack">
        <div className="adm-inline-head">
          <h3>About Cigma Status Strip (4 cells)</h3>
          <button
            type="button"
            className="table-link-btn"
            onClick={() =>
              setChannels({
                ...channels,
                statusItems: [...channels.statusItems, { label: "Item", value: "Status" }],
              })
            }
          >
            + Add cell
          </button>
        </div>
        <div className="adm-grid-2">
          {channels.statusItems.map((cell, idx) => (
            <div key={idx} className="adm-subpanel">
              <label className="adm-field">
                <span>Label</span>
                <input
                  type="text"
                  value={cell.label}
                  onChange={(e) => {
                    const next = [...channels.statusItems];
                    next[idx] = { ...cell, label: e.target.value };
                    setChannels({ ...channels, statusItems: next });
                  }}
                />
              </label>
              <label className="adm-field">
                <span>Value</span>
                <input
                  type="text"
                  value={cell.value}
                  onChange={(e) => {
                    const next = [...channels.statusItems];
                    next[idx] = { ...cell, value: e.target.value };
                    setChannels({ ...channels, statusItems: next });
                  }}
                />
              </label>
            </div>
          ))}
        </div>
      </div>

      <div className="adm-card adm-stack">
        <h3>Agency Governance &amp; Legal Disclosures</h3>
        <div className="adm-grid-2">
          {(
            [
              ["agencyOverview", "Agency overview summary"],
              ["agencyRole", "Role & institutional relationships"],
              ["agencyIntake", "Admissions & intake scope"],
              ["agencyFees", "Agency fees & commissions"],
              ["agencyFeesNext", "Written quote & refund terms"],
              ["agencyPrivacy", "Privacy & application data note"],
              ["agencyLegal", "Legal entity & controller note"],
              ["agencySources", "Data sources & verification note"],
              ["agencyContact", "Outbound links & testimonial policy"],
            ] as const
          ).map(([key, label]) => (
            <label key={key} className="adm-field">
              <span>{label}</span>
              <textarea
                rows={3}
                value={info[key] ?? ""}
                onChange={(e) => setInfo({ ...info, [key]: e.target.value })}
              />
            </label>
          ))}
        </div>
      </div>
    </div>
  );
}

export function LivingConditionsEditor({
  livingConditions,
  saving,
  onSave,
  onReset,
}: {
  livingConditions: LivingConditionsContent;
  saving: boolean;
  onSave: (sectionKey: CmsSectionKey, payload: LivingConditionsContent) => Promise<void>;
  onReset: (sectionKey: CmsSectionKey) => Promise<void>;
}) {
  const [data, setData] = useState<LivingConditionsContent>(livingConditions);
  const [subTab, setSubTab] = useState<"life" | "arrival" | "why" | "communities" | "catalog">(
    "life",
  );

  return (
    <div className="adm-stack">
      <div className="adm-toolbar">
        <div className="seg-tabs" role="tablist">
          {(
            [
              ["life", "Everyday Life"],
              ["arrival", "Arrival & Visa"],
              ["why", "Why Study Here"],
              ["communities", "Communities"],
              ["catalog", "Catalog & Steps"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={subTab === id}
              className={subTab === id ? "seg-tab is-on" : "seg-tab"}
              onClick={() => setSubTab(id)}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="adm-toolbar-controls">
          <button
            type="button"
            className="btn btn-line adm-btn-sm"
            disabled={saving}
            onClick={() => onReset("livingConditions")}
          >
            <RotateCcw aria-hidden="true" />
            Reset defaults
          </button>
          <button
            type="button"
            className="btn btn-primary adm-btn-sm"
            disabled={saving}
            onClick={() => onSave("livingConditions", data)}
          >
            <Save aria-hidden="true" />
            {saving ? "Saving..." : "Publish living guides"}
          </button>
        </div>
      </div>

      {subTab === "life" ? (
        <div className="adm-card adm-stack">
          <div className="adm-inline-head">
            <h3>Everyday Life &amp; Living Conditions Cards</h3>
            <button
              type="button"
              className="table-link-btn"
              onClick={() =>
                setData({
                  ...data,
                  lifeCards: [
                    ...data.lifeCards,
                    {
                      number: String(data.lifeCards.length + 1).padStart(2, "0"),
                      title: "New Topic",
                      text: "",
                    },
                  ],
                })
              }
            >
              + Add card
            </button>
          </div>
          {data.lifeCards.map((card, idx) => (
            <div key={idx} className="adm-subpanel">
              <div className="adm-grid-2">
                <label className="adm-field">
                  <span>Number</span>
                  <input
                    type="text"
                    value={card.number}
                    onChange={(e) => {
                      const next = [...data.lifeCards];
                      next[idx] = { ...card, number: e.target.value };
                      setData({ ...data, lifeCards: next });
                    }}
                  />
                </label>
                <label className="adm-field">
                  <span>Heading</span>
                  <input
                    type="text"
                    value={card.title}
                    onChange={(e) => {
                      const next = [...data.lifeCards];
                      next[idx] = { ...card, title: e.target.value };
                      setData({ ...data, lifeCards: next });
                    }}
                  />
                </label>
              </div>
              <label className="adm-field">
                <span>Body</span>
                <textarea
                  rows={2}
                  value={card.text}
                  onChange={(e) => {
                    const next = [...data.lifeCards];
                    next[idx] = { ...card, text: e.target.value };
                    setData({ ...data, lifeCards: next });
                  }}
                />
              </label>
            </div>
          ))}
        </div>
      ) : null}

      {subTab === "arrival" ? (
        <div className="adm-grid-2">
          {(["serbia", "georgia"] as const).map((countryKey) => {
            const guide = data.arrivalGuides[countryKey];
            return (
              <div key={countryKey} className="adm-card adm-stack">
                <h3>{guide.label} Arrival &amp; Visa Steps</h3>
                <label className="adm-field">
                  <span>Country footnote</span>
                  <textarea
                    rows={2}
                    value={guide.note}
                    onChange={(e) =>
                      setData({
                        ...data,
                        arrivalGuides: {
                          ...data.arrivalGuides,
                          [countryKey]: { ...guide, note: e.target.value },
                        },
                      })
                    }
                  />
                </label>
                {guide.items.map((item, idx) => (
                  <div key={idx} className="adm-subpanel">
                    <div className="adm-grid-2">
                      <label className="adm-field">
                        <span>Stage</span>
                        <input
                          type="text"
                          value={item.stage}
                          onChange={(e) => {
                            const items = [...guide.items];
                            items[idx] = { ...item, stage: e.target.value };
                            setData({
                              ...data,
                              arrivalGuides: {
                                ...data.arrivalGuides,
                                [countryKey]: { ...guide, items },
                              },
                            });
                          }}
                        />
                      </label>
                      <label className="adm-field">
                        <span>Title</span>
                        <input
                          type="text"
                          value={item.title}
                          onChange={(e) => {
                            const items = [...guide.items];
                            items[idx] = { ...item, title: e.target.value };
                            setData({
                              ...data,
                              arrivalGuides: {
                                ...data.arrivalGuides,
                                [countryKey]: { ...guide, items },
                              },
                            });
                          }}
                        />
                      </label>
                    </div>
                    <label className="adm-field">
                      <span>Instructions</span>
                      <textarea
                        rows={2}
                        value={item.text}
                        onChange={(e) => {
                          const items = [...guide.items];
                          items[idx] = { ...item, text: e.target.value };
                          setData({
                            ...data,
                            arrivalGuides: {
                              ...data.arrivalGuides,
                              [countryKey]: { ...guide, items },
                            },
                          });
                        }}
                      />
                    </label>
                  </div>
                ))}
              </div>
            );
          })}
        </div>
      ) : null}

      {subTab === "why" ? (
        <div className="adm-card adm-stack">
          <h3>Why Study Here Cards</h3>
          {data.benefitsCards.map((card, idx) => (
            <div key={idx} className="adm-subpanel">
              <div className="adm-grid-2">
                <label className="adm-field">
                  <span>Number</span>
                  <input
                    type="text"
                    value={card.number}
                    onChange={(e) => {
                      const next = [...data.benefitsCards];
                      next[idx] = { ...card, number: e.target.value };
                      setData({ ...data, benefitsCards: next });
                    }}
                  />
                </label>
                <label className="adm-field">
                  <span>Title</span>
                  <input
                    type="text"
                    value={card.title}
                    onChange={(e) => {
                      const next = [...data.benefitsCards];
                      next[idx] = { ...card, title: e.target.value };
                      setData({ ...data, benefitsCards: next });
                    }}
                  />
                </label>
              </div>
              <label className="adm-field">
                <span>Text</span>
                <textarea
                  rows={2}
                  value={card.text}
                  onChange={(e) => {
                    const next = [...data.benefitsCards];
                    next[idx] = { ...card, text: e.target.value };
                    setData({ ...data, benefitsCards: next });
                  }}
                />
              </label>
            </div>
          ))}
        </div>
      ) : null}

      {subTab === "communities" ? (
        <div className="adm-card adm-stack">
          <h3>Student Communities</h3>
          {data.communityCards.map((card, idx) => (
            <div key={idx} className="adm-subpanel">
              <label className="adm-field">
                <span>Title</span>
                <input
                  type="text"
                  value={card.title}
                  onChange={(e) => {
                    const next = [...data.communityCards];
                    next[idx] = { ...card, title: e.target.value };
                    setData({ ...data, communityCards: next });
                  }}
                />
              </label>
              <label className="adm-field">
                <span>Paragraphs (one per line)</span>
                <textarea
                  rows={4}
                  value={card.paragraphs.join("\n")}
                  onChange={(e) => {
                    const next = [...data.communityCards];
                    next[idx] = {
                      ...card,
                      paragraphs: e.target.value.split("\n").filter((p) => p.trim().length > 0),
                    };
                    setData({ ...data, communityCards: next });
                  }}
                />
              </label>
            </div>
          ))}
        </div>
      ) : null}

      {subTab === "catalog" ? (
        <div className="adm-grid-2">
          <div className="adm-card adm-stack">
            <h3>National Catalog Snapshot Lists</h3>
            {data.catalogAdditions.map((group, idx) => (
              <label key={idx} className="adm-field">
                <span>{group.title} (one program per line)</span>
                <textarea
                  rows={6}
                  value={group.items.join("\n")}
                  onChange={(e) => {
                    const next = [...data.catalogAdditions];
                    next[idx] = {
                      ...group,
                      items: e.target.value.split("\n").filter((l) => l.trim().length > 0),
                    };
                    setData({ ...data, catalogAdditions: next });
                  }}
                />
              </label>
            ))}
          </div>
          <div className="adm-card adm-stack">
            <h3>Readiness Checklist &amp; 3-Step Guide</h3>
            {data.steps.map((st, idx) => (
              <div key={idx} className="adm-subpanel">
                <label className="adm-field">
                  <span>Step {st.number} title</span>
                  <input
                    type="text"
                    value={st.title}
                    onChange={(e) => {
                      const next = [...data.steps];
                      next[idx] = { ...st, title: e.target.value };
                      setData({ ...data, steps: next });
                    }}
                  />
                </label>
                <label className="adm-field">
                  <span>Step text</span>
                  <textarea
                    rows={2}
                    value={st.text}
                    onChange={(e) => {
                      const next = [...data.steps];
                      next[idx] = { ...st, text: e.target.value };
                      setData({ ...data, steps: next });
                    }}
                  />
                </label>
              </div>
            ))}
            <div className="adm-field">
              <span>Checklist items (one ID|label per line)</span>
              <textarea
                rows={6}
                value={data.readinessItems.map((i) => `${i.id}|${i.label}`).join("\n")}
                onChange={(e) => {
                  const items = e.target.value
                    .split("\n")
                    .map((line) => line.trim())
                    .filter(Boolean)
                    .map((line, i) => {
                      const [id, ...rest] = line.split("|");
                      return {
                        id: (id || `item-${i}`).trim(),
                        label: rest.join("|").trim() || line,
                      };
                    });
                  setData({ ...data, readinessItems: items });
                }}
              />
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function MediaAndSiteInfoEditor({
  siteInfo,
  places,
  mediaSlots,
  saving,
  onSave,
  onReset,
}: {
  siteInfo: Record<string, string>;
  places: CmsPlace[];
  mediaSlots: MediaSlots;
  saving: boolean;
  onSave: (sectionKey: CmsSectionKey, payload: unknown) => Promise<void>;
  onReset: (sectionKey: CmsSectionKey) => Promise<void>;
}) {
  const [info, setInfo] = useState<Record<string, string>>(siteInfo);
  const [slides, setSlides] = useState<CmsPlace[]>(places);
  const [slots, setSlots] = useState<MediaSlots>(mediaSlots);
  const [activeSlideIdx, setActiveSlideIdx] = useState(0);

  const activeSlide = slides[activeSlideIdx] ?? slides[0];

  function handleFileUpload(
    event: React.ChangeEvent<HTMLInputElement>,
    onLoadDataUrl: (url: string) => void,
  ) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!/^image\/(png|jpeg|jpg|webp|gif)$/i.test(file.type)) {
      return;
    }
    if (file.size > 1_500_000) {
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        onLoadDataUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  }

  async function saveAllMediaAndInfo() {
    await onSave("siteInfo", info);
    await onSave("places", slides);
    await onSave("mediaSlots", slots);
  }

  return (
    <div className="adm-stack">
      <div className="adm-toolbar">
        <p className="aside">
          Update basic site headlines, hero banner photos, City Explorer locations, and section imagery. Select from the built-in gallery, paste an image URL, or upload a PNG/JPG/WebP file (max 1.5 MB).
        </p>
        <div className="adm-toolbar-controls">
          <button
            type="button"
            className="btn btn-line adm-btn-sm"
            disabled={saving}
            onClick={() => onReset("places")}
          >
            <RotateCcw aria-hidden="true" />
            Reset photos
          </button>
          <button
            type="button"
            className="btn btn-primary adm-btn-sm"
            disabled={saving}
            onClick={saveAllMediaAndInfo}
          >
            <Save aria-hidden="true" />
            {saving ? "Saving..." : "Publish pictures & basic info"}
          </button>
        </div>
      </div>

      <div className="adm-card adm-stack">
        <h3>Basic Site Information &amp; Headlines</h3>
        <div className="adm-grid-2">
          {(
            [
              ["siteTitle", "Browser tab title"],
              ["brandName", "Header brand wordmark"],
              ["agencyName", "Agency name"],
              ["heroEyebrow", "Hero eyebrow text"],
              ["heroDescription", "Hero main summary"],
              ["heroNote", "Hero legal note"],
              ["livingOverview", "Living & costs intro"],
              ["budgetSource", "Budget data & USD source note"],
              ["housingNote", "Dormitory & apartment note"],
              ["lifeOverview", "Everyday life intro"],
              ["benefitsOverview", "Why study here intro"],
              ["communityOverview", "Communities intro"],
              ["closingTitle", "Bottom banner headline"],
              ["closingText", "Bottom banner text"],
              ["footerTagline", "Footer tagline"],
              ["footerNote", "Footer legal & currency note"],
            ] as const
          ).map(([key, label]) => (
            <label key={key} className="adm-field">
              <span>{label}</span>
              <textarea
                rows={2}
                value={info[key] ?? ""}
                onChange={(e) => setInfo({ ...info, [key]: e.target.value })}
              />
            </label>
          ))}
        </div>
      </div>

      <div className="adm-split">
        <div className="adm-card adm-stack">
          <div className="adm-inline-head">
            <h3>Hero Slides &amp; City Explorer Pictures</h3>
            <button
              type="button"
              className="table-link-btn"
              onClick={() => {
                const created: CmsPlace = {
                  id: `place-${Date.now().toString(36)}`,
                  name: "New City",
                  country: "Georgia",
                  kicker: "Georgia · Campus",
                  line: "City headline",
                  body: "Describe student life and universities in this city.",
                  image: BUILTIN_GALLERY_IMAGES[0].src,
                  alt: "University city view",
                  credit: "",
                  creditHref: "",
                  license: "",
                  licenseHref: "",
                  showInHero: true,
                  showInExplorer: true,
                };
                setSlides((prev) => [...prev, created]);
                setActiveSlideIdx(slides.length);
              }}
            >
              <Plus aria-hidden="true" />
              Add city slide
            </button>
          </div>
          <div className="adm-slide-list">
            {slides.map((sl, idx) => (
              <button
                key={sl.id}
                type="button"
                className={idx === activeSlideIdx ? "adm-slide-item is-on" : "adm-slide-item"}
                onClick={() => setActiveSlideIdx(idx)}
              >
                <img src={sl.image} alt="" />
                <div>
                  <strong>{sl.name}</strong>
                  <span>
                    {sl.kicker} · {sl.showInHero ? "Hero" : ""}{" "}
                    {sl.showInExplorer ? "Explorer" : ""}
                  </span>
                </div>
              </button>
            ))}
          </div>
        </div>

        {activeSlide ? (
          <div className="adm-card adm-stack">
            <div className="adm-card-head">
              <h3>Edit Slide: {activeSlide.name}</h3>
              {slides.length > 1 ? (
                <button
                  type="button"
                  className="adm-icon-btn adm-danger-text"
                  aria-label="Remove slide"
                  onClick={() => {
                    setSlides((prev) => prev.filter((_, i) => i !== activeSlideIdx));
                    setActiveSlideIdx(0);
                  }}
                >
                  <Trash2 aria-hidden="true" />
                </button>
              ) : null}
            </div>

            <div className="adm-preview-box">
              <img src={activeSlide.image} alt={activeSlide.alt} />
            </div>

            <div className="adm-grid-2">
              <label className="adm-field">
                <span>Choose from site gallery</span>
                <select
                  value={
                    BUILTIN_GALLERY_IMAGES.some((g) => g.src === activeSlide.image)
                      ? activeSlide.image
                      : ""
                  }
                  onChange={(e) => {
                    if (!e.target.value) return;
                    const next = [...slides];
                    next[activeSlideIdx] = { ...activeSlide, image: e.target.value };
                    setSlides(next);
                  }}
                >
                  <option value="">Custom / uploaded image</option>
                  {BUILTIN_GALLERY_IMAGES.map((img) => (
                    <option key={img.src} value={img.src}>
                      {img.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="adm-field">
                <span>Upload PNG / JPG / WebP</span>
                <span className="adm-upload-btn">
                  <Upload aria-hidden="true" />
                  Select image file
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    className="sr-only"
                    onChange={(e) =>
                      handleFileUpload(e, (url) => {
                        const next = [...slides];
                        next[activeSlideIdx] = { ...activeSlide, image: url };
                        setSlides(next);
                      })
                    }
                  />
                </span>
              </label>
            </div>

            <label className="adm-field">
              <span>Or enter image path / URL</span>
              <input
                type="text"
                value={activeSlide.image}
                onChange={(e) => {
                  const next = [...slides];
                  next[activeSlideIdx] = { ...activeSlide, image: e.target.value };
                  setSlides(next);
                }}
              />
            </label>

            <div className="adm-grid-2">
              <label className="adm-field">
                <span>City name</span>
                <input
                  type="text"
                  value={activeSlide.name}
                  onChange={(e) => {
                    const next = [...slides];
                    next[activeSlideIdx] = { ...activeSlide, name: e.target.value };
                    setSlides(next);
                  }}
                />
              </label>
              <label className="adm-field">
                <span>Country</span>
                <select
                  value={activeSlide.country}
                  onChange={(e) => {
                    const next = [...slides];
                    next[activeSlideIdx] = {
                      ...activeSlide,
                      country: e.target.value as "Serbia" | "Georgia",
                    };
                    setSlides(next);
                  }}
                >
                  <option value="Serbia">Serbia</option>
                  <option value="Georgia">Georgia</option>
                </select>
              </label>
              <label className="adm-field">
                <span>Kicker label</span>
                <input
                  type="text"
                  value={activeSlide.kicker}
                  onChange={(e) => {
                    const next = [...slides];
                    next[activeSlideIdx] = { ...activeSlide, kicker: e.target.value };
                    setSlides(next);
                  }}
                />
              </label>
              <label className="adm-field">
                <span>Slide caption headline</span>
                <input
                  type="text"
                  value={activeSlide.line}
                  onChange={(e) => {
                    const next = [...slides];
                    next[activeSlideIdx] = { ...activeSlide, line: e.target.value };
                    setSlides(next);
                  }}
                />
              </label>
            </div>

            <label className="adm-field">
              <span>City description</span>
              <textarea
                rows={3}
                value={activeSlide.body}
                onChange={(e) => {
                  const next = [...slides];
                  next[activeSlideIdx] = { ...activeSlide, body: e.target.value };
                  setSlides(next);
                }}
              />
            </label>

            <div className="adm-grid-2">
              <label className="adm-field">
                <span>Image alt text</span>
                <input
                  type="text"
                  value={activeSlide.alt}
                  onChange={(e) => {
                    const next = [...slides];
                    next[activeSlideIdx] = { ...activeSlide, alt: e.target.value };
                    setSlides(next);
                  }}
                />
              </label>
              <label className="adm-field">
                <span>Photographer credit (optional)</span>
                <input
                  type="text"
                  value={activeSlide.credit}
                  onChange={(e) => {
                    const next = [...slides];
                    next[activeSlideIdx] = { ...activeSlide, credit: e.target.value };
                    setSlides(next);
                  }}
                />
              </label>
            </div>

            <div className="adm-grid-2">
              <label className="check">
                <input
                  type="checkbox"
                  checked={activeSlide.showInHero !== false}
                  onChange={(e) => {
                    const next = [...slides];
                    next[activeSlideIdx] = { ...activeSlide, showInHero: e.target.checked };
                    setSlides(next);
                  }}
                />
                <span>Include in Hero carousel</span>
              </label>
              <label className="check">
                <input
                  type="checkbox"
                  checked={activeSlide.showInExplorer !== false}
                  onChange={(e) => {
                    const next = [...slides];
                    next[activeSlideIdx] = { ...activeSlide, showInExplorer: e.target.checked };
                    setSlides(next);
                  }}
                />
                <span>Include in City Explorer tabs</span>
              </label>
            </div>
          </div>
        ) : null}
      </div>

      <div className="adm-card adm-stack">
        <h3>Feature Section Banners</h3>
        <div className="adm-grid-2">
          <div className="adm-subpanel">
            <label className="adm-field">
              <span>Everyday Life campus photo URL / gallery</span>
              <select
                value={
                  BUILTIN_GALLERY_IMAGES.some((g) => g.src === slots.lifeSectionImage)
                    ? slots.lifeSectionImage
                    : ""
                }
                onChange={(e) => {
                  if (e.target.value) setSlots({ ...slots, lifeSectionImage: e.target.value });
                }}
              >
                <option value="">Custom URL</option>
                {BUILTIN_GALLERY_IMAGES.map((img) => (
                  <option key={img.src} value={img.src}>
                    {img.label}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={slots.lifeSectionImage}
                onChange={(e) => setSlots({ ...slots, lifeSectionImage: e.target.value })}
              />
            </label>
            <label className="adm-field">
              <span>Caption</span>
              <input
                type="text"
                value={slots.lifeSectionCaption}
                onChange={(e) => setSlots({ ...slots, lifeSectionCaption: e.target.value })}
              />
            </label>
          </div>

          <div className="adm-subpanel">
            <label className="adm-field">
              <span>Closing Banner photo URL / gallery</span>
              <select
                value={
                  BUILTIN_GALLERY_IMAGES.some((g) => g.src === slots.closerImage)
                    ? slots.closerImage
                    : ""
                }
                onChange={(e) => {
                  if (e.target.value) setSlots({ ...slots, closerImage: e.target.value });
                }}
              >
                <option value="">Custom URL</option>
                {BUILTIN_GALLERY_IMAGES.map((img) => (
                  <option key={img.src} value={img.src}>
                    {img.label}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={slots.closerImage}
                onChange={(e) => setSlots({ ...slots, closerImage: e.target.value })}
              />
            </label>
            <label className="adm-field">
              <span>Closing image alt text</span>
              <input
                type="text"
                value={slots.closerAlt}
                onChange={(e) => setSlots({ ...slots, closerAlt: e.target.value })}
              />
            </label>
          </div>
        </div>
      </div>
    </div>
  );
}
