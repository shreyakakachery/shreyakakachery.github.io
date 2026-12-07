import { useEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";
import profileData from "../../data/profile.json";
import EducationCard from "../EducationCard/EducationCard.tsx";
import ExperienceCard from "../ExperienceCard/ExperienceCard.tsx";
import Backdrop from "./Backdrop.tsx";
import FairyLights from "./FairyLights.tsx";
import "./Timeline.scss";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// Scroll distance (and ruler height) per month
const TICK_PX = 28;

// "Sep 2025" -> a number that increases by one per month
function toMonthIndex(date: string): number {
  const [month, year] = date.split(" ");
  return Number(year) * 12 + MONTHS.indexOf(month);
}

const today = new Date();
const currentMonth = today.getFullYear() * 12 + today.getMonth();

// Newest first, so the entries around an active one are its neighbours in time
const education = profileData.education
  .map((item) => ({
    item,
    start: toMonthIndex(item.start),
    end: toMonthIndex(item.end),
    bubble: {
      key: item.program,
      label: `${item.program}, ${item.institution}`,
      logo: item.logoPath,
      initial: item.institution[0],
    },
  }))
  .sort((a, b) => b.start - a.start);

const work = profileData.experience
  .map((item) => ({
    item,
    start: toMonthIndex(item.start),
    end: item.end === "Present" ? currentMonth : toMonthIndex(item.end),
    bubble: {
      key: `${item.role}-${item.start}`,
      label: `${item.role}, ${item.location1}`,
      logo: item.logoUrl,
      initial: item.location1[0],
    },
  }))
  .sort((a, b) => b.start - a.start);

interface BubbleInfo {
  key: string;
  label: string;
  logo: string | null | undefined;
  initial: string;
}

// A small round logo hinting at the previous or next entry
function Bubble({ info }: { info?: BubbleInfo }) {
  if (!info) return <span className="timeline__bubble timeline__bubble--empty" />;

  return (
    <span className="timeline__bubble" title={info.label} aria-label={info.label}>
      {info.logo ? <img src={info.logo} alt="" /> : info.initial}
    </span>
  );
}

const oldest = Math.min(...education.map((e) => e.start), ...work.map((w) => w.start));
const newest = Math.max(currentMonth, ...education.map((e) => e.end), ...work.map((w) => w.start));
const monthCount = newest - oldest + 1;

// The education that began most recently by `month` (the earliest one before any began)
function pickEducation(month: number) {
  const started = education.filter((e) => e.start <= month);
  if (started.length === 0) return education.reduce((a, b) => (b.start < a.start ? b : a));
  return started.reduce((a, b) => (b.start > a.start ? b : a));
}

// Among work underway at `month`, the one that began most recently; if nothing
// is underway, the one that began most recently before it
function pickWork(month: number) {
  const started = work.filter((w) => w.start <= month);
  const underway = started.filter((w) => w.end >= month);
  const pool = underway.length > 0 ? underway : started;
  return pool.reduce((a, b) => (b.start > a.start ? b : a));
}

export default function Timeline() {
  const [month, setMonth] = useState(newest);
  const stickyRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLOListElement>(null);

  // The month under the fixed marker follows the scroll position
  useEffect(() => {
    let frame = 0;

    const update = () => {
      frame = 0;
      const sticky = stickyRef.current;
      const list = listRef.current;
      if (!sticky || !list) return;

      const { top, height } = sticky.getBoundingClientRect();
      const markerY = top + height / 2;
      const row = Math.floor((markerY - list.getBoundingClientRect().top) / TICK_PX);
      setMonth(newest - Math.min(monthCount - 1, Math.max(0, row)));
    };

    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };

    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    schedule();

    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      cancelAnimationFrame(frame);
    };
  }, []);

  const activeEducation = pickEducation(month);
  const activeWork = pickWork(month);

  const educationAt = education.indexOf(activeEducation);
  const workAt = work.indexOf(activeWork);
  // previous = newer, next = older (the direction you scroll towards)
  const educationBubbles = [education[educationAt - 1]?.bubble, education[educationAt + 1]?.bubble];
  const workBubbles = [work[workAt - 1]?.bubble, work[workAt + 1]?.bubble];

  const rows = Array.from({ length: monthCount }, (_, row) => {
    const index = newest - row;
    const inEducation = index >= activeEducation.start && index <= activeEducation.end;
    const inWork = index >= activeWork.start && index <= activeWork.end;
    const showYear = row === 0 || index % 12 === 11;

    return (
      <li
        key={index}
        className={`timeline__row${index % 12 === 0 ? " timeline__row--january" : ""}${
          showYear ? " timeline__row--year" : ""
        }`}
      >
        {showYear && <span className="timeline__year">{Math.floor(index / 12)}</span>}
        {inEducation && <span className="timeline__span timeline__span--education" />}
        {inWork && <span className="timeline__span timeline__span--work" />}
        <span className="timeline__tick" />
      </li>
    );
  });

  return (
    <section id="timeline" className="info-container timeline">
      <Backdrop>
        <FairyLights />
      </Backdrop>
      <h2 className="section-title">Timeline</h2>

      <div className="timeline__stage" style={{ "--tick": `${TICK_PX}px` } as CSSProperties}>
        <div className="timeline__sticky" ref={stickyRef}>
          <div className="timeline__slot timeline__slot--left">
            <span className="timeline__label">Education</span>
            <div className="timeline__stack">
              <div key={activeEducation.item.program} className="timeline__card timeline__card--left">
                <EducationCard {...activeEducation.item} />
              </div>
              <div className="timeline__bubbles">
                {educationBubbles.map((info, i) => (
                  <Bubble key={info?.key ?? `empty-${i}`} info={info} />
                ))}
              </div>
            </div>
          </div>

          <div className="timeline__marker" aria-live="polite">
            <span className="timeline__marker-month">{MONTHS[month % 12]}</span>
            <span className="timeline__marker-year">{Math.floor(month / 12)}</span>
          </div>

          <div className="timeline__slot timeline__slot--right">
            <span className="timeline__label">Work</span>
            <div className="timeline__stack">
              <div className="timeline__bubbles">
                {workBubbles.map((info, i) => (
                  <Bubble key={info?.key ?? `empty-${i}`} info={info} />
                ))}
              </div>
              <div key={activeWork.bubble.key} className="timeline__card timeline__card--right">
                <ExperienceCard {...activeWork.item} />
              </div>
            </div>
          </div>
        </div>

        <div className="timeline__ruler" aria-hidden="true">
          <ol className="timeline__list" ref={listRef}>
            {rows}
          </ol>
        </div>
      </div>
    </section>
  );
}
