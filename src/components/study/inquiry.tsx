import { useEffect, useState } from "react";
import { Check, Copy, Mail, MapPin, Phone, Send } from "lucide-react";
import { getVisitorSessionId, logVisitorEvent } from "@/lib/client-tracker";
import {
  getCountry,
  getDefaultCmsContent,
  type CmsProgram,
  type ContactChannels,
} from "@/lib/cms-types";
import { submitInquiry, type InquiryReceipt } from "@/lib/inquiries";

const RECEIPT_STORAGE_KEY = "cigma_inquiry_receipt_v1";

export function Inquiry({
  selectedProgramId = "",
  programsList,
  contactChannels,
}: {
  selectedProgramId?: string;
  programsList?: CmsProgram[];
  contactChannels?: ContactChannels;
}) {
  const fallback = getDefaultCmsContent();
  const visiblePrograms = (programsList ?? fallback.programs).filter(
    (item) => item.visible !== false,
  );
  const channels = contactChannels ?? fallback.contactChannels;

  const [leadName, setLeadName] = useState("");
  const [countryOfOrigin, setCountryOfOrigin] = useState("");
  const [destination, setDestination] = useState<"Serbia" | "Georgia" | "Both">("Both");
  const [programId, setProgramId] = useState(selectedProgramId);
  const [intakePlan, setIntakePlan] = useState("2027/28 academic year");
  const [preferredChannel, setPreferredChannel] = useState<"email" | "whatsapp" | "phone">("email");
  const [contactHandle, setContactHandle] = useState("");
  const [questions, setQuestions] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<InquiryReceipt | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(RECEIPT_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as InquiryReceipt;
        if (parsed && typeof parsed.referenceCode === "string") {
          setReceipt(parsed);
        }
      }
    } catch {
      // Ignore storage read issues
    }
  }, []);

  useEffect(() => {
    if (selectedProgramId) {
      setProgramId(selectedProgramId);
      const found = visiblePrograms.find((item) => item.id === selectedProgramId);
      if (found) {
        setDestination(getCountry(found));
      }
    }
  }, [selectedProgramId, visiblePrograms]);

  const selectedProgram = visiblePrograms.find((item) => item.id === programId);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (questions.trim().length < 10) {
      setError("Please share your questions or study goals (at least 10 characters).");
      return;
    }

    setSubmitting(true);
    try {
      const programTitle = selectedProgram
        ? `${selectedProgram.faculty} — ${selectedProgram.university} (${selectedProgram.city})`
        : "";
      const result = await submitInquiry({
        data: {
          leadName,
          countryOfOrigin,
          destination,
          programId,
          programTitle,
          intakePlan,
          preferredChannel,
          contactHandle,
          visitorSessionId: getVisitorSessionId(),
          questions,
        },
      });
      setReceipt(result);
      setQuestions("");
      logVisitorEvent(
        "inquiry_submit",
        programTitle || `General (${destination})`,
        destination,
      );
      try {
        window.localStorage.setItem(RECEIPT_STORAGE_KEY, JSON.stringify(result));
      } catch {
        // Ignore storage write issues
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to record your inquiry right now. Please try again.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  function handleCopyReceipt() {
    if (!receipt || typeof window === "undefined") return;
    const summary = [
      `Cigma Study Abroad Inquiry Reference: ${receipt.referenceCode}`,
      receipt.leadName ? `Applicant: ${receipt.leadName}` : "",
      `Destination: ${receipt.destination}`,
      `Program: ${receipt.programTitle}`,
      `Intake plan: ${receipt.intakePlan}`,
      `Preferred follow-up: ${receipt.preferredChannel}`,
      `Submitted: ${new Date(receipt.submittedAt).toLocaleString()}`,
    ]
      .filter(Boolean)
      .join("\n");
    window.navigator.clipboard?.writeText(summary).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2400);
  }

  return (
    <section className="section band" id="contact-cigma">
      <div className="wrap">
        <div className="section-head">
          <div>
            <p className="eyebrow">Guidance inquiry &amp; contact desk</p>
            <h2>
              Ask a question.
              <em> Plan next steps.</em>
            </h2>
          </div>
          <p className="aside">
            Log your destination, program questions, and preferred follow-up method to receive a saved reference ID and connect with Cigma advisors.
          </p>
        </div>

        <div className="inquiry-grid">
          <div className="inquiry-panel">
            {receipt ? (
              <div className="inquiry-receipt" aria-live="polite">
                <p className="eyebrow">Inquiry recorded</p>
                <h3>Reference {receipt.referenceCode}</h3>
                <p className="aside">
                  Your study guidance request has been saved. Keep this reference code handy when speaking with an advisor.
                </p>
                <dl className="budget-rows">
                  {receipt.leadName ? (
                    <div className="budget-row">
                      <dt>Applicant</dt>
                      <dd>{receipt.leadName}</dd>
                    </div>
                  ) : null}
                  <div className="budget-row">
                    <dt>Destination</dt>
                    <dd>{receipt.destination}</dd>
                  </div>
                  <div className="budget-row">
                    <dt>Program focus</dt>
                    <dd>{receipt.programTitle}</dd>
                  </div>
                  <div className="budget-row">
                    <dt>Target intake</dt>
                    <dd>{receipt.intakePlan}</dd>
                  </div>
                  <div className="budget-row">
                    <dt>Preferred reply channel</dt>
                    <dd>{receipt.preferredChannel}</dd>
                  </div>
                </dl>
                <div className="ready-actions">
                  <button type="button" className="btn btn-primary" onClick={handleCopyReceipt}>
                    {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
                    {copied ? "Receipt copied" : "Copy reference receipt"}
                  </button>
                  <button
                    type="button"
                    className="btn btn-line"
                    onClick={() => {
                      setReceipt(null);
                      try {
                        window.localStorage.removeItem(RECEIPT_STORAGE_KEY);
                      } catch {
                        // Ignore
                      }
                    }}
                  >
                    Submit another inquiry
                  </button>
                </div>
              </div>
            ) : (
              <form className="inquiry-form" onSubmit={handleSubmit}>
                <div className="ready-selects">
                  <label className="filter">
                    <span>Your name (optional)</span>
                    <input
                      type="text"
                      className="text-input"
                      value={leadName}
                      onChange={(event) => setLeadName(event.target.value)}
                      placeholder="Full name"
                    />
                  </label>
                  <label className="filter">
                    <span>Nationality / current city (optional)</span>
                    <input
                      type="text"
                      className="text-input"
                      value={countryOfOrigin}
                      onChange={(event) => setCountryOfOrigin(event.target.value)}
                      placeholder="e.g., Lagos, Mumbai, Cairo"
                    />
                  </label>
                </div>

                <div className="ready-selects">
                  <label className="filter">
                    <span>Target destination</span>
                    <select
                      value={destination}
                      onChange={(event) =>
                        setDestination(event.target.value as "Serbia" | "Georgia" | "Both")
                      }
                    >
                      <option value="Both">Both Serbia &amp; Georgia</option>
                      <option value="Serbia">Serbia</option>
                      <option value="Georgia">Georgia</option>
                    </select>
                  </label>
                  <label className="filter">
                    <span>Intended intake</span>
                    <select
                      value={intakePlan}
                      onChange={(event) => setIntakePlan(event.target.value)}
                    >
                      <option value="2027/28 academic year">2027/28 academic year</option>
                      <option value="Next available intake">Next available intake</option>
                      <option value="Early research (12+ months)">Early research (12+ months)</option>
                    </select>
                  </label>
                </div>

                <label className="filter">
                  <span>Program of interest (optional)</span>
                  <select
                    value={programId}
                    onChange={(event) => {
                      const next = event.target.value;
                      setProgramId(next);
                      const found = visiblePrograms.find((item) => item.id === next);
                      if (found) setDestination(getCountry(found));
                    }}
                  >
                    <option value="">General question / undecided</option>
                    {visiblePrograms.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.faculty} — {item.city}, {getCountry(item)}
                      </option>
                    ))}
                  </select>
                </label>

                <div className="ready-selects">
                  <label className="filter">
                    <span>Preferred reply channel</span>
                    <select
                      value={preferredChannel}
                      onChange={(event) =>
                        setPreferredChannel(event.target.value as "email" | "whatsapp" | "phone")
                      }
                    >
                      <option value="email">Email</option>
                      <option value="whatsapp">WhatsApp</option>
                      <option value="phone">Phone call</option>
                    </select>
                  </label>
                  <label className="filter">
                    <span>Reply email or handle (optional)</span>
                    <input
                      type="text"
                      className="text-input"
                      value={contactHandle}
                      onChange={(event) => setContactHandle(event.target.value)}
                      placeholder="Email address or WhatsApp number"
                    />
                  </label>
                </div>

                <label className="filter ready-notes-field">
                  <span>Questions, background, or program goals</span>
                  <textarea
                    required
                    rows={4}
                    value={questions}
                    onChange={(event) => setQuestions(event.target.value)}
                    placeholder="Ask about tuition confirmation, document legalization, visa steps, or city living budgets. Do not include passport or ID numbers."
                  />
                </label>

                {error ? (
                  <p className="form-error" role="alert">
                    {error}
                  </p>
                ) : null}

                <div className="ready-actions">
                  <button type="submit" className="btn btn-primary" disabled={submitting}>
                    <Send aria-hidden="true" />
                    {submitting ? "Recording inquiry..." : "Request guidance"}
                  </button>
                </div>

                <p className="fine">
                  Advisory inquiries are logged for consultation follow-up; do not submit passport scans, government IDs, or payment information here.
                </p>
              </form>
            )}
          </div>

          <aside className="contact-channels">
            <div>
              <p className="eyebrow">Cigma direct channels</p>
              <h3>
                {channels.advisoryEmail || channels.phoneWhatsapp || channels.officeAddress
                  ? "Direct consultation channels"
                  : "Contact details arriving soon"}
              </h3>
              <p className="aside">{channels.jurisdictionNote}</p>
            </div>

            <div className="channel-list">
              <div className="channel-row">
                <Mail aria-hidden="true" />
                <div>
                  <strong>Advisory email</strong>
                  {channels.advisoryEmail ? (
                    <span>
                      <a href={`mailto:${channels.advisoryEmail}`}>{channels.advisoryEmail}</a>
                      {channels.emailNote ? ` · ${channels.emailNote}` : ""}
                    </span>
                  ) : (
                    <span>{channels.emailNote}</span>
                  )}
                </div>
              </div>
              <div className="channel-row">
                <Phone aria-hidden="true" />
                <div>
                  <strong>Phone &amp; WhatsApp</strong>
                  {channels.phoneWhatsapp ? (
                    <span>
                      {channels.phoneWhatsapp}
                      {channels.phoneNote ? ` · ${channels.phoneNote}` : ""}
                    </span>
                  ) : (
                    <span>{channels.phoneNote}</span>
                  )}
                </div>
              </div>
              <div className="channel-row">
                <MapPin aria-hidden="true" />
                <div>
                  <strong>Registered office &amp; hours</strong>
                  {channels.officeAddress ? (
                    <span>
                      {channels.officeAddress}
                      {channels.officeHours ? ` · ${channels.officeHours}` : ""}
                    </span>
                  ) : (
                    <span>{channels.officeHours}</span>
                  )}
                </div>
              </div>
            </div>

            <div className="channel-notice">{channels.verificationNotice}</div>
          </aside>
        </div>
      </div>
    </section>
  );
}
