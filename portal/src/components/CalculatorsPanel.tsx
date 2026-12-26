"use client";

import React, { useState } from "react";
import { Calculator, Save, CheckCircle2, Ruler, BookOpen } from "lucide-react";
import type { JobRecord } from "@/lib/types";

interface CalculatorsPanelProps {
  jobs: JobRecord[];
  onSavedMeasurement: () => void;
}

export function CalculatorsPanel({
  jobs,
  onSavedMeasurement,
}: CalculatorsPanelProps) {
  const [lenFt, setLenFt] = useState("18");
  const [lenIn, setLenIn] = useState("6");
  const [widFt, setWidFt] = useState("14");
  const [widIn, setWidIn] = useState("4");
  const [wastePct, setWastePct] = useState("10");
  const [areaJobId, setAreaJobId] = useState(jobs[0]?.id ?? "");
  const [areaLabel, setAreaLabel] = useState("");
  const [areaSaved, setAreaSaved] = useState(false);

  const [cLen, setCLen] = useState("20");
  const [cWid, setCWid] = useState("12");
  const [cDepthIn, setCDepthIn] = useState("4");
  const [concJobId, setConcJobId] = useState(jobs[0]?.id ?? "");
  const [concLabel, setConcLabel] = useState("");
  const [concSaved, setConcSaved] = useState(false);

  const lFeet = (parseFloat(lenFt) || 0) + (parseFloat(lenIn) || 0) / 12;
  const wFeet = (parseFloat(widFt) || 0) + (parseFloat(widIn) || 0) / 12;
  const waste = parseFloat(wastePct) || 0;
  const netSqFt = lFeet * wFeet;
  const totalSqFt = netSqFt * (1 + waste / 100);
  const sheets4x8 = Math.ceil(totalSqFt / 32);
  const squares = totalSqFt / 100;

  const cuFt =
    (parseFloat(cLen) || 0) *
    (parseFloat(cWid) || 0) *
    ((parseFloat(cDepthIn) || 0) / 12);
  const cuYd = cuFt / 27;
  const cuYdOrder = cuYd * 1.1;
  const bags80 = Math.ceil(cuFt / 0.6);

  async function saveAreaToJob() {
    const targetJob = areaJobId || jobs[0]?.id;
    if (!targetJob || netSqFt <= 0) return;
    await fetch("/api/measurements", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        job_id: targetJob,
        area: "Field Takeoff",
        label: areaLabel.trim() || `Area Takeoff (${lenFt}'${lenIn}" x ${widFt}'${widIn}")`,
        value: `${totalSqFt.toFixed(1)}`,
        unit: "sq ft",
        category: "takeoff",
        notes: `Net ${netSqFt.toFixed(1)} sq ft + ${waste}% waste (${sheets4x8} sheets 4x8 / ${squares.toFixed(2)} roofing squares)`,
      }),
    });
    setAreaSaved(true);
    setTimeout(() => setAreaSaved(false), 3000);
    onSavedMeasurement();
  }

  async function saveConcreteToJob() {
    const targetJob = concJobId || jobs[0]?.id;
    if (!targetJob || cuYd <= 0) return;
    await fetch("/api/measurements", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        job_id: targetJob,
        area: "Concrete / Site",
        label: concLabel.trim() || `Concrete Pour (${cLen}' x ${cWid}' x ${cDepthIn}")`,
        value: `${cuYdOrder.toFixed(2)}`,
        unit: "cu yd",
        category: "site",
        notes: `Exact ${cuYd.toFixed(2)} cu yd + 10% waste (~${bags80} bags 80 lb mix)`,
      }),
    });
    setConcSaved(true);
    setTimeout(() => setConcSaved(false), 3000);
    onSavedMeasurement();
  }

  return (
    <div className="space-y-6">
      <div className="cw-card rounded-[26px] p-5">
        <h1 className="text-2xl font-extrabold tracking-tight text-[#0B1628]">
          Field Calculators &amp; Quick Reference
        </h1>
        <p className="mt-0.5 text-sm text-slate-500">
          Fast jobsite math built for phones and tablets — save any takeoff straight into a job folder.
        </p>
      </div>

      <div className="grid min-w-0 gap-5 lg:grid-cols-2">
        {/* Area + Waste */}
        <div className="cw-card min-w-0 overflow-hidden rounded-[28px] p-5 sm:p-6">
          <div className="mb-5 flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#F7F0DF] text-[#9E7B34]">
              <Ruler className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-lg font-extrabold text-[#0B1628]">
                Area &amp; Waste Takeoff
              </h2>
              <p className="text-xs font-medium text-slate-500">
                Feet &amp; inches → sq ft, 4×8 sheets, roofing squares
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            {[
              { label: "Len (ft)", val: lenFt, set: setLenFt },
              { label: "Len (in)", val: lenIn, set: setLenIn },
              { label: "Wid (ft)", val: widFt, set: setWidFt },
              { label: "Wid (in)", val: widIn, set: setWidIn },
              { label: "Waste %", val: wastePct, set: setWastePct },
            ].map((field, i) => (
              <div key={field.label} className={i === 4 ? "col-span-2 sm:col-span-1" : ""}>
                <label className="mb-1.5 block text-xs font-bold text-slate-500">
                  {field.label}
                </label>
                <input
                  type="number"
                  value={field.val}
                  onChange={(e) => field.set(e.target.value)}
                  className="font-mono-num h-13 w-full rounded-2xl bg-[#F3F0EA] px-3.5 text-lg font-bold text-[#0B1628] focus:bg-white focus:ring-2 focus:ring-[#C49D4E] focus:outline-none"
                />
              </div>
            ))}
          </div>

          <div className="cw-hero-surface mt-5 grid grid-cols-2 gap-4 rounded-[22px] p-5 text-white sm:grid-cols-4">
            <div>
              <div className="text-xs text-white/60">Net Area</div>
              <div className="font-mono-num mt-1 text-2xl font-extrabold">
                {netSqFt.toFixed(1)}
                <span className="ml-1 text-xs font-normal text-white/60">sf</span>
              </div>
            </div>
            <div>
              <div className="text-xs font-semibold text-[#E8C97F]">+{waste}% Waste</div>
              <div className="font-mono-num mt-1 text-2xl font-extrabold text-[#F7E5B7]">
                {totalSqFt.toFixed(1)}
                <span className="ml-1 text-xs font-normal text-[#E8C97F]">sf</span>
              </div>
            </div>
            <div>
              <div className="text-xs text-white/60">4×8 Sheets</div>
              <div className="font-mono-num mt-1 text-2xl font-extrabold">{sheets4x8}</div>
            </div>
            <div>
              <div className="text-xs text-white/60">Squares</div>
              <div className="font-mono-num mt-1 text-2xl font-extrabold">
                {squares.toFixed(2)}
              </div>
            </div>
          </div>

          {jobs.length > 0 && (
            <div className="mt-4 flex flex-col gap-2.5 sm:flex-row">
              <select
                value={areaJobId || jobs[0]?.id}
                onChange={(e) => setAreaJobId(e.target.value)}
                className="h-11 min-w-0 flex-1 truncate rounded-2xl bg-[#F3F0EA] px-3.5 text-sm font-semibold text-[#0B1628]"
              >
                {jobs.map((j) => (
                  <option key={j.id} value={j.id}>
                    {j.name}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={areaLabel}
                onChange={(e) => setAreaLabel(e.target.value)}
                placeholder="Label (e.g. Oak Floor)"
                className="h-11 min-w-0 flex-1 rounded-2xl bg-[#F3F0EA] px-3.5 text-sm font-medium text-[#0B1628]"
              />
              <button
                type="button"
                onClick={saveAreaToJob}
                className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-2xl bg-[#0B1628] px-5 text-sm font-bold text-white transition hover:bg-[#152A4A]"
              >
                {areaSaved ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                ) : (
                  <Save className="h-4 w-4 text-[#E0BE74]" />
                )}
                {areaSaved ? "Saved" : "Save"}
              </button>
            </div>
          )}
        </div>

        {/* Concrete Calculator */}
        <div className="cw-card min-w-0 overflow-hidden rounded-[28px] p-5 sm:p-6">
          <div className="mb-5 flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#F7F0DF] text-[#9E7B34]">
              <Calculator className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-lg font-extrabold text-[#0B1628]">
                Concrete &amp; Gravel Volume
              </h2>
              <p className="text-xs font-medium text-slate-500">
                Slabs, pads, footings → cubic yards &amp; 80 lb bags
              </p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            {[
              { label: "Length (ft)", val: cLen, set: setCLen },
              { label: "Width (ft)", val: cWid, set: setCWid },
              { label: "Depth (in)", val: cDepthIn, set: setCDepthIn },
            ].map((field) => (
              <div key={field.label}>
                <label className="mb-1.5 block text-xs font-bold text-slate-500">
                  {field.label}
                </label>
                <input
                  type="number"
                  value={field.val}
                  onChange={(e) => field.set(e.target.value)}
                  className="font-mono-num h-13 w-full rounded-2xl bg-[#F3F0EA] px-3.5 text-lg font-bold text-[#0B1628] focus:bg-white focus:ring-2 focus:ring-[#C49D4E] focus:outline-none"
                />
              </div>
            ))}
          </div>

          <div className="cw-hero-surface mt-5 grid grid-cols-3 gap-4 rounded-[22px] p-5 text-white">
            <div>
              <div className="text-xs text-white/60">Exact</div>
              <div className="font-mono-num mt-1 text-2xl font-extrabold">
                {cuYd.toFixed(2)}
                <span className="ml-1 text-xs font-normal text-white/60">yd³</span>
              </div>
            </div>
            <div>
              <div className="text-xs font-semibold text-[#E8C97F]">Order (+10%)</div>
              <div className="font-mono-num mt-1 text-2xl font-extrabold text-[#F7E5B7]">
                {cuYdOrder.toFixed(2)}
                <span className="ml-1 text-xs font-normal text-[#E8C97F]">yd³</span>
              </div>
            </div>
            <div>
              <div className="text-xs text-white/60">80 lb Bags</div>
              <div className="font-mono-num mt-1 text-2xl font-extrabold">~{bags80}</div>
            </div>
          </div>

          {jobs.length > 0 && (
            <div className="mt-4 flex flex-col gap-2.5 sm:flex-row">
              <select
                value={concJobId || jobs[0]?.id}
                onChange={(e) => setConcJobId(e.target.value)}
                className="h-11 min-w-0 flex-1 truncate rounded-2xl bg-[#F3F0EA] px-3.5 text-sm font-semibold text-[#0B1628]"
              >
                {jobs.map((j) => (
                  <option key={j.id} value={j.id}>
                    {j.name}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={concLabel}
                onChange={(e) => setConcLabel(e.target.value)}
                placeholder="Label (e.g. Patio Slab)"
                className="h-11 min-w-0 flex-1 rounded-2xl bg-[#F3F0EA] px-3.5 text-sm font-medium text-[#0B1628]"
              />
              <button
                type="button"
                onClick={saveConcreteToJob}
                className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-2xl bg-[#0B1628] px-5 text-sm font-bold text-white transition hover:bg-[#152A4A]"
              >
                {concSaved ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                ) : (
                  <Save className="h-4 w-4 text-[#E0BE74]" />
                )}
                {concSaved ? "Saved" : "Save"}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Reference Cards */}
      <div className="grid gap-4 md:grid-cols-3">
        {[
          {
            title: "Lumber Actual Sizes",
            rows: [
              ["2×4", '1-1/2" × 3-1/2"'],
              ["2×6", '1-1/2" × 5-1/2"'],
              ["2×8", '1-1/2" × 7-1/4"'],
              ["2×10", '1-1/2" × 9-1/4"'],
              ["2×12", '1-1/2" × 11-1/4"'],
            ],
          },
          {
            title: "IRC Stairs & Rough Openings",
            rows: [
              ["Max Riser", '7-3/4" (≤3/8" var)'],
              ["Min Tread", '10" · Head 6\'-8"'],
              ["Int. Door RO", 'Slab + 2" × +2-1/2"'],
              ["Ext. Door RO", 'Unit + 2-1/2" × +2-1/2"'],
              ["PA Frost Line", '36" min (42" Bucks)'],
            ],
          },
          {
            title: "Roof Pitch Multipliers",
            rows: [
              ["4/12 · 5/12", "1.054 · 1.083"],
              ["6/12 · 7/12", "1.118 · 1.158"],
              ["8/12 · 9/12", "1.202 · 1.250"],
              ["10/12 · 12/12", "1.302 · 1.414"],
              ["1 Square", "100 sq ft (3 bundles)"],
            ],
          },
        ].map((card) => (
          <div key={card.title} className="cw-card rounded-[24px] p-5">
            <div className="mb-3.5 flex items-center gap-2 text-sm font-extrabold text-[#0B1628]">
              <BookOpen className="h-4 w-4 text-[#9E7B34]" />
              {card.title}
            </div>
            <dl className="space-y-2.5 text-sm">
              {card.rows.map(([k, v]) => (
                <div
                  key={k}
                  className="flex items-center justify-between gap-2 rounded-xl bg-[#F8F6F1] px-3 py-2"
                >
                  <dt className="font-medium text-slate-500">{k}</dt>
                  <dd className="font-mono-num font-bold text-[#0B1628]">{v}</dd>
                </div>
              ))}
            </dl>
          </div>
        ))}
      </div>
    </div>
  );
}
