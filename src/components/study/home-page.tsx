import { useEffect, useState } from "react";
import {
  ArrowRight,
  Compass,
  GraduationCap,
  Landmark,
  Menu,
  Pause,
  Play,
  X,
} from "lucide-react";
import {
  cityBudgets,
  formatPricesAsUsd,
  general,
  places,
  rsdAmount,
  site,
  steps,
  destinationPlaces,
} from "@/lib/directory";
import { Programs } from "@/components/study/programs";
import { Readiness } from "@/components/study/readiness";

const nav = [
  { href: "#cities", label: "Destinations" },
  { href: "#programs", label: "Programs" },
  { href: "#living-costs", label: "Living costs" },
  { href: "#arrival-guide", label: "Arrival" },
  { href: "#agency-information", label: "About Cigma" },
];

const maxBudget = Math.max(
  ...cityBudgets.map((budget) => rsdAmount(budget.total) ?? 0),
);

export function HomePage() {
  const [frame, setFrame] = useState(0);
  const [paused, setPaused] = useState(false);
  const [menu, setMenu] = useState(false);
  const [solid, setSolid] = useState(false);
  const [place, setPlace] = useState(0);
  const slide = places[frame];
  const story = destinationPlaces[place] ?? destinationPlaces[0];

  useEffect(() => {
    const onScroll = () => setSolid(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) return;

    const targets = document.querySelectorAll(
      ".step, .smaller article, .benefits article, .agency article, .budget, .program, .timeline li, .life-cards article, .columns article",
    );
    targets.forEach((target) => target.classList.add("reveal"));
    document.body.classList.add("reveal-ready");

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-reveal-visible");
            observer.unobserve(entry.target);
          }
        });
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.12 },
    );

    targets.forEach((target) => observer.observe(target));
    return () => {
      observer.disconnect();
      document.body.classList.remove("reveal-ready");
    };
  }, []);

  useEffect(() => {
    if (paused) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) return;
    const timer = window.setInterval(() => {
      setFrame((current) => (current + 1) % places.length);
    }, 6200);
    return () => window.clearInterval(timer);
  }, [paused]);

  return (
    <>
      <a className="skip" href="#main-content">
        Skip to main content
      </a>
      <header className={solid || menu ? "site-header is-solid" : "site-header"}>
        <a className="brand" href="#top" aria-label="Study Abroad home">
          <span className="mark" aria-hidden="true">
            S
          </span>
          <span>
            <strong>Study Abroad</strong>
            <small>Cigma Educational Consultants</small>
          </span>
        </a>
        <nav className="desk-nav" aria-label="Main navigation">
          {nav.map((item) => (
            <a key={item.href} href={item.href}>
              {item.label}
            </a>
          ))}
          <a className="btn btn-primary" href="#apply-ready">
            Plan your application
            <ArrowRight aria-hidden="true" />
          </a>
        </nav>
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
      </header>
      {menu ? (
        <div className="mobile-nav" id="mobile-nav">
          {nav.map((item) => (
            <a key={item.href} href={item.href} onClick={() => setMenu(false)}>
              {item.label}
            </a>
          ))}
          <a className="btn btn-primary" href="#apply-ready" onClick={() => setMenu(false)}>
            Plan your application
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
                className={index === frame ? "hero-frame is-on" : "hero-frame"}
                fetchPriority={index === 0 ? "high" : "auto"}
                loading={index === 0 ? "eager" : "lazy"}
              />
            ))}
          </div>
          <div className="hero-shade" />
          <div className="hero-copy wrap">
            <p className="eyebrow light">
              <span className="pulse" aria-hidden="true" />
              {site.heroEyebrow}
            </p>
            <h1>
              Choose your future
              <span> abroad.</span>
            </h1>
            <p className="lede">{site.heroDescription}</p>
            <div className="hero-actions">
              <a className="btn btn-primary" href="#programs">
                Find a program
                <ArrowRight aria-hidden="true" />
              </a>
              <a className="btn btn-ghost" href="#cities">
                Watch the cities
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
              <button
                type="button"
                className="pause"
                onClick={() => setPaused((value) => !value)}
                aria-pressed={paused}
              >
                {paused ? <Play aria-hidden="true" /> : <Pause aria-hidden="true" />}
                {paused ? "Play" : "Pause"}
              </button>
            </div>
          </div>
        </section>

        <div className="ticker" aria-hidden="true">
          <div className="ticker-track">
            {[0, 1].map((copy) => (
              <p key={copy}>
                Belgrade · Novi Sad · Niš · Subotica · Kragujevac · Tbilisi · Study · Discover · Belong ·
              </p>
            ))}
          </div>
        </div>

        <section className="section" id="how-it-works">
          <div className="wrap">
            <div className="section-head">
              <div>
                <p className="eyebrow">A clear place to begin</p>
                <h2>
                  Your application,
                  <br />
                  in three steps.
                </h2>
              </div>
              <p className="aside">{site.admissionsOverview}</p>
            </div>
            <div className="steps">
              {steps.map((step) => (
                <article key={step.number} className="step">
                  <span>{step.number}</span>
                  <h3>{step.title}</h3>
                  <p>{step.text}</p>
                </article>
              ))}
            </div>
            <p className="fine">
              Program availability, fees, and admissions rules can change. Many details shown are from the 2026/27 cycle; confirm the next intake and current requirements before acting.
            </p>
          </div>
        </section>

        <section className="section cities" id="cities">
          <div className="wrap">
            <div className="section-head">
              <div>
                <p className="eyebrow">Find your place</p>
                <h2>
                  Different cities.
                  <em> One new chapter.</em>
                </h2>
              </div>
              <p className="aside">
                From Serbian capitals and regional university cities to Tbilisi’s hillside streets, the destinations in this directory each offer a different student experience. Explore the cities and compare them with the programs.
              </p>
            </div>
            <div className="stage">
              <figure className="stage-photo">
                <img key={story.id} src={story.image} alt={story.alt} />
                <figcaption>
                  <span>{story.kicker}</span>
                  <strong>{story.name}</strong>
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
                      <img src={item.image} alt="" loading="lazy" />
                      <span>
                        <small>{item.kicker}</small>
                        {item.name}
                      </span>
                    </button>
                  ))}
                </div>
                <h3>{story.line}</h3>
                <p>{story.body}</p>
                <a className="text-link" href="#programs">
                  See programs in the directory
                  <ArrowRight aria-hidden="true" />
                </a>
              </div>
            </div>
            <div className="smaller">
              <article>
                <Landmark aria-hidden="true" />
                <h3>Kragujevac</h3>
                <p>A nineteenth-century Serbian capital, and still an important university and industrial centre in Šumadija.</p>
              </article>
              <article>
                <Compass aria-hidden="true" />
                <h3>Čačak, Jagodina, Valjevo</h3>
                <p>Smaller-city living with access to central and western Serbia. Check housing locally — city-level rent samples are too thin to quote.</p>
              </article>
              <article>
                <GraduationCap aria-hidden="true" />
                <h3>Tbilisi</h3>
                <p>Georgia’s capital offers historic neighbourhoods, medical and dental study options, and a distinct visa and recognition process. Confirm current fees and university requirements before applying.</p>
              </article>
            </div>
          </div>
        </section>

        <Programs />
        <Readiness />

        <section className="section" id="living-costs">
          <div className="wrap">
            <div className="section-head">
              <div>
                <p className="eyebrow">Plan beyond tuition</p>
                <h2>
                  Monthly costs
                  <br />
                  by student city.
                </h2>
              </div>
              <p className="aside">
                Compare everyday spending with a separate housing estimate. Tuition is program-specific and is listed in each institution’s full program details; it is not included in these monthly figures.
              </p>
            </div>
            <div className="budgets">
              {cityBudgets.map((budget) => {
                const total = rsdAmount(budget.total);
                const width = total && maxBudget ? Math.max(8, Math.round((total / maxBudget) * 100)) : 0;
                return (
                  <article key={budget.city} className="budget">
                    <h3>{budget.city}</h3>
                    <p>
                      <span>Everyday costs, excluding rent</span>
                      <strong>{formatPricesAsUsd(budget.monthlyBaseline)}</strong>
                    </p>
                    <p>
                      <span>One-bedroom rent outside centre</span>
                      <strong>{formatPricesAsUsd(budget.apartmentRent)}</strong>
                    </p>
                    <p className="budget-total">
                      <span>Indicative monthly total</span>
                      <strong>{formatPricesAsUsd(budget.total)}</strong>
                    </p>
                    {width > 0 ? (
                      <div className="bar-track" aria-hidden="true">
                        <div className="bar-fill" style={{ width: `${width}%` }} />
                      </div>
                    ) : null}
                    <small>{budget.note}</small>
                  </article>
                );
              })}
            </div>
            <p className="fine">{site.budgetSource}</p>
            <p className="fine">{site.housingNote}</p>
          </div>
        </section>

        <section className="section band" id="arrival-guide">
          <div className="wrap">
            <div className="section-head">
              <div>
                <p className="eyebrow">From offer to arrival</p>
                <h2>
                  A practical arrival
                  <br />
                  guide.
                </h2>
              </div>
              <p className="aside">{site.arrivalOverview}</p>
            </div>
            <ol className="timeline">
              {general.arrivalCards.map((card, index) => (
                <li key={card.title}>
                  <span>{String(index + 1).padStart(2, "0")}</span>
                  <small>{card.stage}</small>
                  <h3>{card.title}</h3>
                  <p>{card.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="section life" id="life-in-serbia">
          <div className="wrap life-grid">
            <figure>
              <img
                src="/media/students-studying.jpg"
                alt="Three students sharing a laptop as they study together"
                loading="lazy"
              />
              <figcaption>
                <a href="https://unsplash.com/license" target="_blank" rel="noopener noreferrer">
                  Photo via Unsplash
                </a>
              </figcaption>
            </figure>
            <div>
              <p className="eyebrow">A home as well as a campus</p>
              <h2>
                Everyday life
                <br />
                across Serbia and Georgia.
              </h2>
              <p className="aside">{site.lifeOverview}</p>
              <div className="life-cards">
                {general.lifeCards.map((card) => (
                  <article key={card.number}>
                    <span>{card.number}</span>
                    <h3>{card.title}</h3>
                    <p>{card.text}</p>
                  </article>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section className="section" id="international-communities">
          <div className="wrap">
            <div className="section-head">
              <div>
                <p className="eyebrow">A long-standing crossroads</p>
                <h2>
                  International communities
                  <br />
                  and shared histories.
                </h2>
              </div>
              <p className="aside">{site.communityOverview}</p>
            </div>
            <div className="columns">
              {general.communityCards.map((card) => (
                <article key={card.title}>
                  <h3>{card.title}</h3>
                  {card.paragraphs.map((paragraph) => (
                    <p key={paragraph}>{paragraph}</p>
                  ))}
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="section band" id="why-serbia">
          <div className="wrap">
            <div className="section-head">
              <div>
                <p className="eyebrow">Why study abroad</p>
                <h2>
                  Study with room
                  <br />
                  to build your path.
                </h2>
              </div>
              <p className="aside">{site.benefitsOverview}</p>
            </div>
            <div className="benefits">
              {general.benefitsCards.map((card) => (
                <article key={card.number}>
                  <span>{card.number}</span>
                  <h3>{card.title}</h3>
                  <p>{card.text}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="section" id="agency-information">
          <div className="wrap">
            <div className="section-head">
              <div>
                <p className="eyebrow">Clear information before you proceed</p>
                <h2>
                  About Cigma
                  <br />
                  Educational Consultants.
                </h2>
              </div>
              <p className="aside">{site.agencyOverview}</p>
            </div>
            <div className="agency">
              <article>
                <h3>Role and institutional relationships</h3>
                <p>{site.agencyRole}</p>
                <p>{site.agencyIntake}</p>
              </article>
              <article>
                <h3>Agency fees and refunds</h3>
                <p>{site.agencyFees}</p>
                <p>{site.agencyFeesNext}</p>
              </article>
              <article>
                <h3>Privacy and application data</h3>
                <p>{site.agencyPrivacy}</p>
                <p>{site.agencyLegal}</p>
              </article>
              <article>
                <h3>Sources, updates, and language</h3>
                <p>{site.agencySources}</p>
                <p>{site.agencyContact}</p>
              </article>
            </div>
          </div>
        </section>

        <section className="closer">
          <img src="/media/belgrade-saint-sava.jpg" alt="" />
          <div className="hero-shade" />
          <div className="wrap closer-copy">
            <h2>{site.closingTitle}</h2>
            <p>{site.closingText}</p>
            <a className="btn btn-primary" href="#apply-ready">
              Build a readiness checklist
              <ArrowRight aria-hidden="true" />
            </a>
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <div className="wrap footer-top">
          <a className="brand" href="#top">
            <span className="mark" aria-hidden="true">
              S
            </span>
            <span>
              <strong>Study Abroad</strong>
              <small>Cigma Educational Consultants</small>
            </span>
          </a>
          <p>{site.footerTagline}</p>
          <a href="#top">Back to top</a>
        </div>
        <div className="wrap credits">
          <p>Photographs, in order of appearance</p>
          <ul>
            {destinationPlaces.map((item) => (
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
            <li>
              Study scene:{" "}
              <a href="https://unsplash.com/license" target="_blank" rel="noopener noreferrer">
                Unsplash License
              </a>
            </li>
          </ul>
        </div>
        <div className="wrap fine">{site.footerNote}</div>
      </footer>
    </>
  );
}
