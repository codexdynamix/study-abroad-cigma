import { useEffect, useState } from "react";
import { Check, Copy, Mail, MapPin, Phone, Send } from "lucide-react";
import { getCountry, programs } from "@/lib/directory";
import { submitInquiry, type InquiryReceipt } from "@/lib/inquiries";

const RECEIPT_STORAGE_KEY = "cigma_inquiry_receipt_v1";

export function Inquiry({ selectedProgramId = "" }: { selectedProgramId?: string }) {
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
      const found = programs.find((item) => item.id === selectedProgramId);
      if (found) {
        setDestination(getCountry(found));
      }
    }
  }, [selectedProgramId]);

  const selectedProgram = programs.find((item) => item.id === programId);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (questions.trim().length < 10) {
      setError("Please share your questions or study goals (at least 10 characters).");
      return;
    }

    setSubmitting(true);
    try {
      const result = await submitInquiry({
        data: {
          destination,
          programId,
          programTitle: selectedProgram
            ? `${selectedProgram.faculty} — ${selectedProgram.university} (${selectedProgram.city})`
            : "",
          intakePlan,
          preferredChannel,
          contactHandle,
          questions,
        },
      });
      setReceipt(result);
      setQuestions("");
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
      `Destination: ${receipt.destination}`,
      `Program: ${receipt.programTitle}`,
      `Intake plan: ${receipt.intakePlan}`,
      `Preferred follow-up: ${receipt.preferredChannel}`,
      `Submitted: ${new Date(receipt.submittedAt).toLocaleString()}`,
    ].join("\n");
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
            Log your destination, program questions, and preferred follow-up method to receive a saved reference ID while official direct contact channels are being finalized.
          </p>
        </div>

        <div className="inquiry-grid">
          <div className="inquiry-panel">
            {receipt ? (
              <div className="inquiry-receipt" aria-live="polite">
                <p className="eyebrow">Inquiry recorded</p>
                <h3>Reference {receipt.referenceCode}</h3>
                <p className="aside">
                  Your study guidance request has been saved. Keep this reference code handy when official email and phone channels open.
                </p>
                <dl className="budget-rows">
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
                      const found = programs.find((item) => item.id === next);
                      if (found) setDestination(getCountry(found));
                    }}
                  >
                    <option value="">General question / undecided</option>
                    {programs.map((item) => (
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
                      placeholder="Optional — or share later with reference ID"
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
              <h3>Contact details arriving soon</h3>
              <p className="aside">
                Direct advisor phone numbers, office hours, and official agency email addresses will be published here once finalized.
              </p>
            </div>

            <div className="channel-list">
              <div className="channel-row">
                <Mail aria-hidden="true" />
                <div>
                  <strong>Advisory email</strong>
                  <span>Pending publication · Use inquiry queue meanwhile</span>
                </div>
              </div>
              <div className="channel-row">
                <Phone aria-hidden="true" />
                <div>
                  <strong>Phone &amp; WhatsApp</strong>
                  <span>Pending publication · Will be added prior to launch</span>
                </div>
              </div>
              <div className="channel-row">
                <MapPin aria-hidden="true" />
                <div>
                  <strong>Registered office &amp; jurisdiction</strong>
                  <span>Details to be published before accepting documents or fees</span>
                </div>
              </div>
            </div>

            <div className="channel-notice">
              <strong>Before paying any fee:</strong> Always verify current tuition directly on the university’s official website and obtain a signed written agency agreement stating scope, currency, and refund rules.
            </div>
          </aside>
        </div>
      </div>
    </section>
  );
}
