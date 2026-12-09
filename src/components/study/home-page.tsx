import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, ChevronLeft, ChevronRight, Menu, X } from "lucide-react";
import { logVisitorEvent } from "@/lib/client-tracker";
import {
  formatPricesAsUsd,
  getAnnualTuitionNumeric,
  getCityCountry,
  getCountry,
  getDefaultCmsContent,
  rsdAmount,
  type SiteContentPayload,
} from "@/lib/cms-types";
import { Inquiry } from "@/components/study/inquiry";
import { Programs } from "@/components/study/programs";
import { Readiness } from "@/components/study/readiness";

const nav = [
  { href: "#programs", label: "Programs" },
  { href: "#cities", label: "Destinations & Costs" },
  { href: "#apply-ready", label: "Readiness" },
  { href: "#agency-information", label: "Guide & About" },
  { href: "#contact-cigma", label: "Contact" },
];

const usdFormat = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

export function HomePage({ content: incomingContent }: { content?: SiteContentPayload }) {
  const content = useMemo(() => incomingContent ?? getDefaultCmsContent(), [incomingContent]);
  const site = content.siteInfo;
  const programs = useMemo(
    () => content.programs.filter((p) => p.visible !== false),
    [content.programs],
  );
  const cityBudgets = content.cityBudgets;
  const places = useMemo(() => {
    const heroOnes = content.places.filter((p) => p.showInHero !== false);
    return heroOnes.length > 0 ? heroOnes : content.places;
  }, [content.places]);
  const destinationPlaces = useMemo(() => {
    const expOnes = content.places.filter((p) => p.showInExplorer !== false);
    return expOnes.length > 0 ? expOnes : content.places;
  }, [content.places]);
  const general = content.livingConditions;
  const maxBudget = useMemo(
    () => Math.max(1, ...cityBudgets.map((budget) => rsdAmount(budget.total) ?? 0)),
    [cityBudgets],
  );

  const trackedVisitRef = useRef(false);
  const [frame, setFrame] = useState(0);
  const [paused, setPaused] = useState(false);
  const [menu, setMenu] = useState(false);
  const [solid, setSolid] = useState(false);
  const [activeNav, setActiveNav] = useState<string>("#programs");
  const [place, setPlace] = useState(0);
  const [cityTab, setCityTab] = useState<"explorer" | "budgets" | "calculator">("explorer");
  const [budgetCountry, setBudgetCountry] = useState<"all" | "Serbia" | "Georgia">("all");
  const [calcProgramId, setCalcProgramId] = useState<string>(
    programs.find((p) => getAnnualTuitionNumeric(p) !== null)?.id ?? programs[0]?.id ?? "",
  );
  const [housingMode, setHousingMode] = useState<"shared" | "private" | "dorm">("shared");
  const [stayMonths, setStayMonths] = useState<10 | 12>(10);
  const [includeArrivalBuffer, setIncludeArrivalBuffer] = useState(true);
  const [guideSection, setGuideSection] = useState<"life" | "why" | "communities" | "agency">("life");
  const [plannedProgramId, setPlannedProgramId] = useState("");

  const slide = places[frame % Math.max(1, places.length)] ?? places[0];
  const story = destinationPlaces[place % Math.max(1, destinationPlaces.length)] ?? destinationPlaces[0];
  const activeCityBudget = cityBudgets.find((b) => b.city === story?.name);

  const visibleBudgets = useMemo(() => {
    if (budgetCountry === "all") return cityBudgets;
    return cityBudgets.filter(
      (budget) => (budget.country || getCityCountry(budget.city)) === budgetCountry,
    );
  }, [budgetCountry, cityBudgets]);

  const calcProgram = programs.find((p) => p.id === calcProgramId) ?? programs[0];
  const calcCountry = calcProgram ? getCountry(calcProgram) : "Serbia";
  const calcCityName =
    calcProgram?.city.includes("Kragujevac") ? "Kragujevac" : calcProgram?.city ?? "Belgrade";
  const calcCityBudget =
    cityBudgets.find((b) => b.city === calcCityName) ??
    cityBudgets.find((b) => b.city.includes(calcCityName)) ??
    cityBudgets[0];

  const calcTuition = calcProgram ? getAnnualTuitionNumeric(calcProgram) : null;
  const baseLivingMonthly = calcCityBudget ? (rsdAmount(calcCityBudget.monthlyBaseline) ?? 678) : 678;
  const fullRentMonthly = calcCityBudget ? (rsdAmount(calcCityBudget.apartmentRent) ?? 380) : 380;
  const monthlyHousingCost =
    housingMode === "private"
      ? fullRentMonthly
      : housingMode === "shared"
        ? Math.round(fullRentMonthly * 0.55)
        : Math.round(fullRentMonthly * 0.35);
  const yearlyLivingTotal = (baseLivingMonthly + monthlyHousingCost) * stayMonths;
  const arrivalBufferAmount = includeArrivalBuffer ? (calcCountry === "Georgia" ? 1400 : 350) : 0;
  const estimatedYearOneTotal = (calcTuition ?? 0) + yearlyLivingTotal + arrivalBufferAmount;

  useEffect(() => {
    if (!trackedVisitRef.current) {
      trackedVisitRef.current = true;
      logVisitorEvent("page_view", site.siteTitle || "Study Abroad Home");
    }
  }, [site.siteTitle]);

  useEffect(() => {
    const onScroll = () => setSolid(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const ids = ["programs", "cities", "apply-ready", "agency-information", "contact-cigma"];
    const elements = ids
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => Boolean(el));
    if (elements.length === 0 || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (visible?.target?.id) {
          setActiveNav(`#${visible.target.id}`);
        }
      },
      { rootMargin: "-25% 0px -55% 0px", threshold: [0.1, 0.35] },
    );
    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (paused || places.length === 0) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) return;
    const timer = window.setInterval(() => {
      setFrame((current) => (current + 1) % places.length);
    }, 6200);
    return () => window.clearInterval(timer);
  }, [paused, places.length]);

  return (
    <>
      <a className="skip" href="#main-content">
        Skip to main content
      </a>
      <header className={solid || menu ? "site-header is-solid" : "site-header"}>
        <div className="wrap header-inner">
          <a className="brand" href="#top" aria-label="Study Abroad home">
            <span className="mark" aria-hidden="true">
              {(site.brandName || "S").slice(0, 1).toUpperCase()}
            </span>
            <span className="brand-name">{site.brandName || "Study Abroad"}</span>
          </a>
          <nav className="desk-nav" aria-label="Main navigation">
            {nav.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className={activeNav === item.href ? "is-active" : undefined}
              >
                {item.label}
              </a>
            ))}
          </nav>
          <div className="header-actions">
            <a className="btn btn-primary header-cta" href="#apply-ready">
              Plan application
              <ArrowRight aria-hidden="true" />
            </a>
            <button
              type="button"
              className="menu-btn"
              aria-expanded={menu}
              aria-controls="mobile-nav"
              onClick={() => setMenu((open) => !open)}
            >
              {menu ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
              <span className="sr-only">{menu ? "Close menu" : "Open menu"}</span>
            </button>
          </div>
        </div>
      </header>
      {menu ? (
        <div className="mobile-nav" id="mobile-nav">
          {nav.map((item) => (
            <a key={item.href} href={item.href} onClick={() => setMenu(false)}>
              {item.label}
            </a>
          ))}
          <a className="btn btn-primary" href="#apply-ready" onClick={() => setMenu(false)}>
            Plan application
            <ArrowRight aria-hidden="true" />
          </a>
        </div>
      ) : null}

      <main id="main-content">
        <section className="hero" id="top">
          <div className="hero-media" aria-hidden="true">
            {places.map((item, index) => (
              <img
                key={item.id}
                src={item.image}
                alt=""
                referrerPolicy="no-referrer"
                className={index === frame ? "hero-frame is-on" : "hero-frame"}
                fetchPriority={index === 0 ? "high" : "auto"}
                loading={index === 0 ? "eager" : "lazy"}
              />
            ))}
          </div>
          <div className="hero-shade" />
          <div className="hero-copy wrap">
            <p className="eyebrow light">
              {site.agencyName} · {site.heroEyebrow}
            </p>
            <h1>
              Choose your future
              <span> abroad.</span>
            </h1>
            <p className="lede">{site.heroDescription}</p>
            <div className="hero-actions">
              <a className="btn btn-primary" href="#programs">
                Explore directory
                <ArrowRight aria-hidden="true" />
              </a>
              <a className="btn btn-ghost" href="#cities">
                Compare cities &amp; costs
              </a>
            </div>
            <p className="hero-note">{site.heroNote}</p>
          </div>
          <div className="hero-meta wrap">
            <p>
              <strong>{slide.name}</strong>
              <span>{slide.line}</span>
            </p>
            <div className="hero-controls">
              <button
                type="button"
                className="hero-nav-btn"
                aria-label="Previous slide"
                onClick={() => {
                  setPaused(true);
                  setFrame((current) => (current - 1 + places.length) % places.length);
                }}
              >
                <ChevronLeft aria-hidden="true" />
              </button>
              <div className="hero-dots" role="group" aria-label="Choose hero slide">
                {places.map((item, index) => (
                  <button
                    key={item.id}
                    type="button"
                    className={index === frame ? "dot is-on" : "dot"}
                    aria-label={`Show ${item.name}: ${item.kicker}`}
                    aria-pressed={index === frame}
                    onClick={() => {
                      setPaused(true);
                      setFrame(index);
                    }}
                  />
                ))}
              </div>
              <button
                type="button"
                className="hero-nav-btn"
                aria-label="Next slide"
                onClick={() => {
                  setPaused(true);
                  setFrame((current) => (current + 1) % places.length);
                }}
              >
                <ChevronRight aria-hidden="true" />
              </button>
              <span className="hero-counter" aria-live="polite">
                {String(frame + 1).padStart(2, "0")} / {String(places.length).padStart(2, "0")}
              </span>
            </div>
          </div>
        </section>

        <div className="scope-ribbon">
          <div className="wrap scope-ribbon-inner">
            <p className="scope-item">
              <span>Destinations</span>
              <strong>Serbia &amp; Georgia · Belgrade, Tbilisi, Batumi, Novi Sad, Niš, Kragujevac &amp; Subotica</strong>
            </p>
            <p className="scope-item">
              <span>Directory &amp; Currency</span>
              <strong>{programs.length} Selected Records · All Fees in US Dollars ($)</strong>
            </p>
            <p className="scope-item">
              <span>Privacy</span>
              <strong>Browser-Only Planner &amp; Cost Estimator</strong>
            </p>
          </div>
        </div>

        <Programs
          programsList={content.programs}
          institutionsList={content.institutions}
          catalogAdditionsList={content.livingConditions.catalogAdditions}
          onPlanProgram={(id) => setPlannedProgramId(id)}
          onEstimateProgram={(id) => {
            setCalcProgramId(id);
            setCityTab("calculator");
            const p = programs.find((item) => item.id === id);
            if (p) {
              logVisitorEvent("calculator_use", `${p.faculty} (${p.city})`, getCountry(p));
            }
          }}
        />

        <section className="section band cities" id="cities">
          <div className="wrap">
            <div className="section-head hub-head">
              <div>
                <p className="eyebrow">Destinations &amp; living costs</p>
                <h2>
                  Different cities.
                  <em> Clear monthly budgets.</em>
                </h2>
              </div>
              <div className="hub-head-right">
                <p className="aside">
                  Explore student cities across Serbia and Georgia, compare monthly living costs, or estimate your combined first-year budget in US dollars.
                </p>
                <div className="seg-tabs" role="tablist" aria-label="Destination views">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={cityTab === "explorer"}
                    className={cityTab === "explorer" ? "seg-tab is-on" : "seg-tab"}
                    onClick={() => setCityTab("explorer")}
                  >
                    City Explorer
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={cityTab === "budgets"}
                    className={cityTab === "budgets" ? "seg-tab is-on" : "seg-tab"}
                    onClick={() => setCityTab("budgets")}
                  >
                    All-City Cost Table
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={cityTab === "calculator"}
                    className={cityTab === "calculator" ? "seg-tab is-on" : "seg-tab"}
                    onClick={() => {
                      setCityTab("calculator");
                      if (calcProgram) {
                        logVisitorEvent(
                          "calculator_use",
                          `${calcProgram.faculty} (${calcProgram.city})`,
                          calcCountry,
                        );
                      }
                    }}
                  >
                    Year-1 Cost Calculator
                  </button>
                </div>
              </div>
            </div>

            {cityTab === "explorer" ? (
              <div className="stage">
                <figure className="stage-photo">
                  <img
                    key={story.id}
                    src={story.image}
                    alt={story.alt}
                    referrerPolicy="no-referrer"
                  />
                  <div className="stage-scrim" aria-hidden="true" />
                  <figcaption>
                    <span className="stage-kicker">{story.kicker}</span>
                    <strong>{story.name}</strong>
                    {story.credit ? (
                      <small>
                        Photo{" "}
                        <a href={story.creditHref} target="_blank" rel="noopener noreferrer">
                          {story.credit}
                        </a>
                        {" · "}
                        <a href={story.licenseHref} target="_blank" rel="noopener noreferrer">
                          {story.license}
                        </a>
                      </small>
                    ) : null}
                  </figcaption>
                </figure>

                <div className="stage-copy">
                  <div className="place-tabs" role="tablist" aria-label="Student cities">
                    {destinationPlaces.map((item, index) => (
                      <button
                        key={item.id}
                        type="button"
                        role="tab"
                        aria-selected={index === place}
                        className={index === place ? "place-tab is-on" : "place-tab"}
                        onClick={() => setPlace(index)}
                      >
                        <img src={item.image} alt="" loading="lazy" referrerPolicy="no-referrer" />
                        <span className="place-tab-text">
                          <small>{item.kicker}</small>
                          <strong>{item.name}</strong>
                        </span>
                      </button>
                    ))}
                  </div>

                  <div className="stage-narrative">
                    <h3>{story.line}</h3>
                    <p>{story.body}</p>
                  </div>

                  {activeCityBudget ? (
                    <div className="city-budget-inline">
                      <p className="eyebrow">Indicative monthly living estimate · {activeCityBudget.city}</p>
                      <dl className="budget-rows">
                        <div className="budget-row">
                          <dt>Everyday costs, excluding rent</dt>
                          <dd>{formatPricesAsUsd(activeCityBudget.monthlyBaseline)}</dd>
                        </div>
                        <div className="budget-row">
                          <dt>One-bedroom rent outside centre</dt>
                          <dd>{formatPricesAsUsd(activeCityBudget.apartmentRent)}</dd>
                        </div>
                        <div className="budget-row budget-total">
                          <dt>Indicative monthly total</dt>
                          <dd>{formatPricesAsUsd(activeCityBudget.total)}</dd>
                        </div>
                      </dl>
                      <p className="fine">{activeCityBudget.note}</p>
                    </div>
                  ) : null}

                  <div className="regional-note">
                    <strong>Also in the directory:</strong> Čačak, Jagodina, and Valjevo (smaller Serbian regional cities — confirm housing locally before budgeting).
                  </div>
                </div>
              </div>
            ) : cityTab === "budgets" ? (
              <div className="budgets-table-panel" id="living-costs">
                <div className="chips" role="group" aria-label="Filter city budgets by country">
                  {(["all", "Serbia", "Georgia"] as const).map((option) => (
                    <button
                      key={option}
                      type="button"
                      className={budgetCountry === option ? "chip is-on" : "chip"}
                      aria-pressed={budgetCountry === option}
                      onClick={() => setBudgetCountry(option)}
                    >
                      {option === "all" ? "All countries" : option}
                    </button>
                  ))}
                </div>
                <div className="table-wrap">
                  <table>
                    <caption>
                      Indicative monthly spending and private one-bedroom rent outside the city centre. Tuition is listed separately in each program record.
                    </caption>
                    <thead>
                      <tr>
                        <th scope="col">City</th>
                        <th scope="col">Country</th>
                        <th scope="col">Everyday Costs (excl. rent)</th>
                        <th scope="col">1BR Rent (outside centre)</th>
                        <th scope="col">Indicative Monthly Total</th>
                        <th scope="col">Relative Scale</th>
                      </tr>
                    </thead>
                    <tbody>
                      {visibleBudgets.map((budget) => {
                        const total = rsdAmount(budget.total);
                        const width = total && maxBudget ? Math.max(8, Math.round((total / maxBudget) * 100)) : 0;
                        return (
                          <tr key={budget.city}>
                            <th scope="row">
                              <strong>{budget.city}</strong>
                              <span className="table-sub">{budget.note}</span>
                            </th>
                            <td>{budget.country || getCityCountry(budget.city)}</td>
                            <td>{formatPricesAsUsd(budget.monthlyBaseline)}</td>
                            <td>{formatPricesAsUsd(budget.apartmentRent)}</td>
                            <td className="cost-strong">{formatPricesAsUsd(budget.total)}</td>
                            <td>
                              {width > 0 ? (
                                <div className="bar-track table-bar" aria-hidden="true">
                                  <div className="bar-fill" style={{ width: `${width}%` }} />
                                </div>
                              ) : (
                                <span className="fine">Sample too thin</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <div className="budget-notes">
                  <p className="fine">{site.budgetSource}</p>
                  <p className="fine">{site.housingNote}</p>
                </div>
              </div>
            ) : (
              <div className="calculator-panel" id="cost-calculator">
                <div className="calc-controls">
                  <label className="filter">
                    <span>Program &amp; city</span>
                    <select
                      value={calcProgramId}
                      onChange={(event) => setCalcProgramId(event.target.value)}
                    >
                      {programs.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.faculty} — {item.city}, {getCountry(item)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="filter">
                    <span>Housing option</span>
                    <select
                      value={housingMode}
                      onChange={(event) =>
                        setHousingMode(event.target.value as "shared" | "private" | "dorm")
                      }
                    >
                      <option value="shared">Shared student apartment (~55% of 1BR rent)</option>
                      <option value="private">Private 1BR apartment outside centre</option>
                      <option value="dorm">Budget shared room / dorm estimate (~35% of 1BR)</option>
                    </select>
                  </label>
                  <label className="filter">
                    <span>Academic stay length</span>
                    <select
                      value={String(stayMonths)}
                      onChange={(event) => setStayMonths(Number(event.target.value) as 10 | 12)}
                    >
                      <option value="10">10 months (academic year)</option>
                      <option value="12">12 months (full calendar year)</option>
                    </select>
                  </label>
                  <label className="check calc-toggle">
                    <input
                      type="checkbox"
                      checked={includeArrivalBuffer}
                      onChange={(event) => setIncludeArrivalBuffer(event.target.checked)}
                    />
                    <span>
                      Include indicative arrival, translation &amp; residence buffer (
                      {calcCountry === "Georgia" ? "$1,400" : "$350"})
                    </span>
                  </label>
                </div>

                <div className="calc-summary">
                  <p className="eyebrow">
                    Indicative Year-1 Estimate · {calcCityName}, {calcCountry}
                  </p>
                  <div className="calc-total-line">
                    <span>Estimated Year-1 Total</span>
                    <strong>
                      {calcTuition !== null
                        ? `$${usdFormat.format(estimatedYearOneTotal)}`
                        : `$${usdFormat.format(estimatedYearOneTotal)} + tuition`}
                    </strong>
                  </div>
                  <dl className="budget-rows">
                    <div className="budget-row">
                      <dt>Annual tuition ({calcProgram?.faculty})</dt>
                      <dd>
                        {calcTuition !== null
                          ? `$${usdFormat.format(calcTuition)}`
                          : "Unconfirmed — verify directly"}
                      </dd>
                    </div>
                    <div className="budget-row">
                      <dt>
                        Living &amp; housing ({stayMonths} mos × $
                        {usdFormat.format(baseLivingMonthly + monthlyHousingCost)}/mo)
                      </dt>
                      <dd>${usdFormat.format(yearlyLivingTotal)}</dd>
                    </div>
                    <div className="budget-row">
                      <dt>One-time visa, recognition &amp; arrival buffer</dt>
                      <dd>${usdFormat.format(arrivalBufferAmount)}</dd>
                    </div>
                  </dl>
                  <p className="fine">
                    Planning estimate only: combines directory tuition figures (where stated) with city-level Numbeo living estimates in US dollars. Verify official university invoices, housing leases, and consular fees before paying.
                  </p>
                </div>
              </div>
            )}
          </div>
        </section>

        <Readiness
          selectedProgramId={plannedProgramId}
          programsList={content.programs}
          stepsList={content.livingConditions.steps}
          readinessItemsList={content.livingConditions.readinessItems}
          arrivalGuides={content.livingConditions.arrivalGuides}
          onProgramChange={(id) => setPlannedProgramId(id)}
        />

        <section className="section" id="agency-information">
          <div className="wrap">
            <div className="section-head hub-head">
              <div>
                <p className="eyebrow">Student guide &amp; disclosures</p>
                <h2>
                  Everyday life, context,
                  <br />
                  and <em>Cigma governance.</em>
                </h2>
              </div>
              <div className="hub-head-right">
                <p className="aside">
                  Switch between student life across Serbia and Georgia, key study advantages, community context, and Cigma’s agency role and fee disclosures.
                </p>
                <div className="seg-tabs" role="tablist" aria-label="Student guide sections">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={guideSection === "life"}
                    className={guideSection === "life" ? "seg-tab is-on" : "seg-tab"}
                    onClick={() => setGuideSection("life")}
                  >
                    Everyday Life
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={guideSection === "why"}
                    className={guideSection === "why" ? "seg-tab is-on" : "seg-tab"}
                    onClick={() => setGuideSection("why")}
                  >
                    Why Study Here
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={guideSection === "communities"}
                    className={guideSection === "communities" ? "seg-tab is-on" : "seg-tab"}
                    onClick={() => setGuideSection("communities")}
                  >
                    Communities
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={guideSection === "agency"}
                    className={guideSection === "agency" ? "seg-tab is-on" : "seg-tab"}
                    onClick={() => setGuideSection("agency")}
                  >
                    About Cigma
                  </button>
                </div>
              </div>
            </div>

            {guideSection === "life" ? (
              <div className="life-grid">
                <figure className="life-figure">
                  <div className="life-img-wrap">
                    <img
                      src={content.mediaSlots.lifeSectionImage}
                      alt={content.mediaSlots.lifeSectionAlt}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                    />
                  </div>
                  <figcaption>
                    {content.mediaSlots.lifeSectionCaption}
                  </figcaption>
                </figure>
                <div className="editorial-list-panel">
                  <p className="aside">{site.lifeOverview}</p>
                  <ol className="editorial-list">
                    {general.lifeCards.map((card) => (
                      <li key={card.number}>
                        <span className="card-index">{card.number}</span>
                        <div>
                          <h3>{card.title}</h3>
                          <p>{card.text}</p>
                        </div>
                      </li>
                    ))}
                  </ol>
                </div>
              </div>
            ) : null}

            {guideSection === "why" ? (
              <div className="editorial-panel">
                <p className="aside panel-intro">{site.benefitsOverview}</p>
                <div className="editorial-grid-2">
                  {general.benefitsCards.map((card) => (
                    <article key={card.number} className="editorial-cell">
                      <span className="card-index">{card.number}</span>
                      <h3>{card.title}</h3>
                      <p>{card.text}</p>
                    </article>
                  ))}
                </div>
              </div>
            ) : null}

            {guideSection === "communities" ? (
              <div className="editorial-panel">
                <p className="aside panel-intro">{site.communityOverview}</p>
                <div className="editorial-grid-2">
                  {general.communityCards.map((card) => (
                    <article key={card.title} className="editorial-cell">
                      <h3>{card.title}</h3>
                      {card.paragraphs.map((paragraph) => (
                        <p key={paragraph}>{paragraph}</p>
                      ))}
                    </article>
                  ))}
                </div>
              </div>
            ) : null}

            {guideSection === "agency" ? (
              <div className="editorial-panel">
                <p className="aside panel-intro">{site.agencyOverview}</p>
                <div className="agency-status-bar" aria-label="Cigma publication and verification status">
                  {content.contactChannels.statusItems.map((item) => (
                    <div key={item.label} className="agency-status-cell">
                      <span>{item.label}</span>
                      <strong>{item.value}</strong>
                    </div>
                  ))}
                </div>
                <div className="editorial-grid-2">
                  <article className="editorial-cell">
                    <h3>Role and institutional relationships</h3>
                    <p>{site.agencyRole}</p>
                    <p>{site.agencyIntake}</p>
                  </article>
                  <article className="editorial-cell">
                    <h3>Agency fees and refunds</h3>
                    <p>{site.agencyFees}</p>
                    <p>{site.agencyFeesNext}</p>
                  </article>
                  <article className="editorial-cell">
                    <h3>Privacy and application data</h3>
                    <p>{site.agencyPrivacy}</p>
                    <p>{site.agencyLegal}</p>
                  </article>
                  <article className="editorial-cell">
                    <h3>Sources, updates, and language</h3>
                    <p>{site.agencySources}</p>
                    <p>{site.agencyContact}</p>
                  </article>
                </div>
              </div>
            ) : null}
          </div>
        </section>

        <Inquiry
          selectedProgramId={plannedProgramId}
          programsList={content.programs}
          contactChannels={content.contactChannels}
        />

        <section className="closer">
          <img
            src={content.mediaSlots.closerImage}
            alt={content.mediaSlots.closerAlt}
            loading="lazy"
            referrerPolicy="no-referrer"
          />
          <div className="hero-shade" />
          <div className="wrap closer-copy">
            <h2>{site.closingTitle}</h2>
            <p>{site.closingText}</p>
            <div className="hero-actions">
              <a className="btn btn-primary" href="#apply-ready">
                Build a readiness checklist
                <ArrowRight aria-hidden="true" />
              </a>
              <a className="btn btn-ghost" href="#contact-cigma">
                Request study guidance
              </a>
            </div>
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <div className="wrap footer-top">
          <a className="brand" href="#top">
            <span className="mark" aria-hidden="true">
              {(site.brandName || "S").slice(0, 1).toUpperCase()}
            </span>
            <span>
              <strong className="brand-name">{site.brandName || "Study Abroad"}</strong>
              <small>{site.agencyName}</small>
            </span>
          </a>
          <p>{site.footerTagline}</p>
          <div className="footer-links">
            <Link className="footer-top-link" to="/admin">
              Backoffice
            </Link>
            <a className="footer-top-link" href="#top">
              Back to top
            </a>
          </div>
        </div>
        <div className="wrap credits">
          <p>Photographs, in order of appearance</p>
          <ul>
            {places
              .filter((item) => Boolean(item.credit))
              .map((item) => (
                <li key={item.id}>
                  {item.name}:{" "}
                  <a href={item.creditHref} target="_blank" rel="noopener noreferrer">
                    {item.credit}
                  </a>{" "}
                  ·{" "}
                  <a href={item.licenseHref} target="_blank" rel="noopener noreferrer">
                    {item.license}
                  </a>
                </li>
              ))}
          </ul>
        </div>
        <div className="wrap fine footer-note">{site.footerNote}</div>
      </footer>
    </>
  );
}
