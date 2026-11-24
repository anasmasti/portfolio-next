"use client";

import { useState } from "react";
import { phoneError } from "../../lib/contact-validation";
import { capabilities, projects } from "../../lib/portfolio";

type ModuleId = (typeof capabilities)[number]["id"];
const presets = {
  frontend: {
    label: "Viewport width",
    initial: 360,
    min: 240,
    max: 600,
    unit: "px",
  },
  mobile: { label: "Device heading", initial: 45, min: 0, max: 359, unit: "°" },
  backend: { label: "Query limit", initial: 3, min: 1, max: 5, unit: " rows" },
  design: {
    label: "Text brightness",
    initial: 180,
    min: 0,
    max: 255,
    unit: "",
  },
};

export default function SkillInstrument({ id }: { id: ModuleId }) {
  const preset = id in presets ? presets[id as keyof typeof presets] : null;
  const [value, setValue] = useState(preset?.initial ?? 0);
  const [input, setInput] = useState(
    id === "ai"
      ? "offline compass"
      : id === "quality"
        ? "+212 612 345 678"
        : "Hello from orbit"
  );
  const [upper, setUpper] = useState(false);
  let screen;
  if (id === "frontend") {
    screen = (
      <div className="lab-browser" style={{ width: `${value / 6}%` }}>
        <div className="lab-browser-bar">
          <i />
          <i />
          <i />
        </div>
        <div
          className="lab-browser-blocks"
          style={{
            gridTemplateColumns: `repeat(${value < 320 ? 1 : value < 480 ? 2 : 3},1fr)`,
          }}
        >
          {Array.from({ length: 6 }, (_, i) => (
            <i key={i} />
          ))}
        </div>
      </div>
    );
  } else if (id === "mobile") {
    screen = (
      <div className="lab-compass" aria-label={`Heading ${value} degrees`}>
        <span>N</span>
        <i style={{ transform: `rotate(${value}deg)` }} />
        <b />
      </div>
    );
  } else if (id === "backend") {
    screen = (
      <div className="lab-records">
        <code>projects.slice(0, {value})</code>
        {projects.slice(0, value).map((p, i) => (
          <span key={p.id}>
            <b>{i + 1}</b>
            {p.name}
          </span>
        ))}
      </div>
    );
  } else if (id === "tools") {
    const slug = input
      .normalize("NFKD")
      .replace(/\p{M}/gu, "")
      .toLowerCase()
      .trim()
      .replace(/[^\p{L}\p{N}]+/gu, "-")
      .replace(/^-|-$/g, "");
    screen = (
      <div className="lab-transform">
        <small>String transform</small>
        <output>{(upper ? input.toUpperCase() : slug) || "—"}</output>
        <button type="button" onClick={() => setUpper(!upper)}>
          {upper ? "Use slug case" : "Use uppercase"}
        </button>
      </div>
    );
  } else if (id === "quality") {
    const error = phoneError(input);
    screen = (
      <div className="lab-transform" data-fail={!!error}>
        <small>Contact form · phone check</small>
        <output>{error ? "FAIL" : "PASS"}</output>
        <span>
          {error ||
            (input.trim() ? "Accepted by the validator" : "Optional field")}
        </span>
      </div>
    );
  } else if (id === "design") {
    const s = value / 255;
    const luminance = s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    screen = (
      <div className="lab-specimen">
        <b style={{ color: `rgb(${value} ${value} ${value})` }}>Aa</b>
        <output>{((luminance + 0.05) / 0.05).toFixed(2)} : 1</output>
      </div>
    );
  } else {
    const words = [...new Set(input.toLowerCase().match(/[a-z0-9]+/g) ?? [])];
    const matches = projects
      .map((project) => {
        const doc = [project.name, project.description, ...project.technologies]
          .join(" ")
          .toLowerCase();
        return {
          project,
          score: words.filter((word) => doc.includes(word)).length,
        };
      })
      .filter((x) => x.score)
      .sort((a, b) => b.score - a.score)
      .slice(0, 3);
    screen = (
      <div className="lab-records">
        <code>Keyword retrieval · project catalog</code>
        {matches.length ? (
          matches.map(({ project }, i) => (
            <span key={project.id}>
              <b>{i + 1}</b>
              {project.name}
            </span>
          ))
        ) : (
          <span>No matching projects</span>
        )}
      </div>
    );
  }
  return (
    <div className="skill-instrument">
      <div className="instrument-screen">{screen}</div>
      <label className="instrument-control">
        {preset ? (
          <>
            <span>
              {preset.label}
              <output>
                {value}
                {preset.unit}
              </output>
            </span>
            <input
              type="range"
              min={preset.min}
              max={preset.max}
              value={value}
              aria-label={preset.label}
              onChange={(e) => setValue(Number(e.target.value))}
            />
          </>
        ) : (
          <>
            <span>
              {id === "ai"
                ? "Search the catalog"
                : id === "quality"
                  ? "Test a phone number"
                  : "Source text"}
            </span>
            <input
              type="text"
              value={input}
              maxLength={100}
              onChange={(e) => setInput(e.target.value)}
            />
          </>
        )}
      </label>
    </div>
  );
}
