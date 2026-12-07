"use client";

import { useState } from "react";
import { FiArrowUpRight, FiNavigation, FiSearch } from "react-icons/fi";
import {
  demoCities,
  formatDemoSlug,
  headingDifference,
  qiblaBearing,
  searchPortfolio,
} from "./skill-demos";
import { WorldLink } from "../shell/Shell";

export type DemoId = "frontend" | "mobile" | "tools";

export const demos = {
  frontend: {
    title: "Typo-tolerant search",
    project: "Searchivo",
    id: "searchivo",
    description:
      "Search the portfolio and compare exact matches with typo correction.",
  },
  mobile: {
    title: "Offline compass",
    project: "Qeblah",
    id: "qeblah",
    description: "Choose a city and turn a simulated device toward the Qibla.",
  },
  tools: {
    title: "Live slug formatter",
    project: "Extra Pipe",
    id: "extra-pipe",
    description:
      "Turn text into a slug and see how separators and accents affect the result.",
  },
} as const;

function SearchDemo() {
  const [query, setQuery] = useState("angluar");
  const [allowTypos, setAllowTypos] = useState(true);
  const results = searchPortfolio(query, allowTypos);
  return (
    <div className="demo-controls">
      <label className="demo-field">
        <span>Search projects</span>
        <span className="demo-search">
          <FiSearch aria-hidden="true" />
          <input
            type="search"
            maxLength={80}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </span>
      </label>
      <label className="demo-check">
        <input
          type="checkbox"
          checked={allowTypos}
          onChange={(event) => setAllowTypos(event.target.checked)}
        />{" "}
        Allow typos
      </label>
      <p className="demo-result-count" role="status">
        {!query.trim()
          ? "Enter a project name or technology."
          : results.length
            ? `${results.length} ${results.length === 1 ? "result" : "results"}`
            : "No matching projects."}
      </p>
      {results.length > 0 && (
        <ul className="demo-results">
          {results.map(({ project, corrections }) => (
            <li key={project.id}>
              <WorldLink href={`/projects#${project.id}`}>
                <span>
                  <strong>{project.name}</strong>
                  <small>{project.technologies.slice(0, 3).join(" · ")}</small>
                </span>
                <span className="demo-match">
                  {corrections ? "Typo match" : "Exact match"}
                </span>
                <FiArrowUpRight aria-hidden="true" />
              </WorldLink>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function CompassDemo() {
  const [cityIndex, setCityIndex] = useState(0);
  const [heading, setHeading] = useState(45);
  const bearing = Math.round(qiblaBearing(demoCities[cityIndex])) % 360;
  const turn = headingDifference(heading, bearing);
  return (
    <div className="demo-compass-layout">
      <div className="demo-compass" aria-hidden="true">
        <div
          className="demo-compass-dial"
          style={{ transform: `rotate(${-heading}deg)` }}
        >
          <span>N</span>
          <span>E</span>
          <span>S</span>
          <span>W</span>
        </div>
        <i style={{ transform: `rotate(${turn}deg)` }}>
          <FiNavigation />
        </i>
      </div>
      <div className="demo-controls">
        <label className="demo-field">
          <span>City</span>
          <select
            value={cityIndex}
            onChange={(event) => setCityIndex(Number(event.target.value))}
          >
            {demoCities.map(({ name }, i) => (
              <option key={name} value={i}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <label className="demo-field">
          <span>Device heading</span>
          <input
            type="range"
            min={0}
            max={359}
            value={heading}
            aria-valuetext={`${heading} degrees`}
            onChange={(event) => setHeading(Number(event.target.value))}
          />
        </label>
        <dl className="demo-readings">
          <div>
            <dt>Heading</dt>
            <dd>{heading}°</dd>
          </div>
          <div>
            <dt>Qibla bearing</dt>
            <dd>{bearing}°</dd>
          </div>
        </dl>
        <output className="demo-output">
          {Math.abs(turn) <= 4
            ? "Aligned"
            : `Turn ${Math.abs(turn)}° ${turn < 0 ? "left" : "right"}`}
        </output>
      </div>
    </div>
  );
}

function SlugDemo() {
  const [input, setInput] = useState("Café & Code");
  const [separator, setSeparator] = useState<"-" | "_">("-");
  const [foldAccents, setFoldAccents] = useState(false);
  const slug = formatDemoSlug(input, separator, foldAccents);
  return (
    <div className="demo-controls">
      <label className="demo-field">
        <span>Source text</span>
        <input
          maxLength={100}
          value={input}
          onChange={(event) => setInput(event.target.value)}
        />
      </label>
      <div className="demo-options">
        <label className="demo-field">
          <span>Separator</span>
          <select
            value={separator}
            onChange={(event) =>
              setSeparator(event.target.value === "_" ? "_" : "-")
            }
          >
            <option value="-">Hyphen (-)</option>
            <option value="_">Underscore (_)</option>
          </select>
        </label>
        <label className="demo-check">
          <input
            type="checkbox"
            checked={foldAccents}
            onChange={(event) => setFoldAccents(event.target.checked)}
          />{" "}
          Fold accents
        </label>
      </div>
      <div className="demo-field">
        <span>Formatted slug</span>
        <output className="demo-output">
          {slug || "Enter text to generate a slug."}
        </output>
      </div>
    </div>
  );
}

const instruments = {
  frontend: SearchDemo,
  mobile: CompassDemo,
  tools: SlugDemo,
};

export default function SkillInstrument({ id }: { id: DemoId }) {
  const Instrument = instruments[id];
  return <Instrument />;
}
