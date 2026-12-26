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
  // Area + Waste calculator
  const [lenFt, setLenFt] = useState("18");
  const [lenIn, setLenIn] = useState("6");
  const [widFt, setWidFt] = useState("14");
  const [widIn, setWidIn] = useState("4");
  const [wastePct, setWastePct] = useState("10");
  const [areaJobId, setAreaJobId] = useState(jobs[0]?.id ?? "");
  const [areaLabel, setAreaLabel] = useState("");
  const [areaSaved, setAreaSaved] = useState(false);

  // Concrete calculator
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
      <div>
        <p className="text-[11px] font-bold tracking-[0.2em] text-[#A9873F] uppercase">
          Jobsite Math &amp; Quick Reference
        </p>
        <h2 className="font-display text-3xl text-[#0F1D33]">
          Field Calculators &amp; Builder Specs
        </h2>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        {/* Area + Waste */}
        <div className="rounded-md border border-[#DED6C3] bg-[#FDFCF9] p-5 shadow-sm">
          <div className="mb-4 flex items-center gap-2 border-b border-[#ECE6D8] pb-3">
            <Ruler className="h-5 w-5 text-[#A9873F]" />
            <h3 className="font-display text-2xl text-[#0F1D33]">
              Feet &amp; Inches Area + Waste
            </h3>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-[#5A5546] uppercase">
                Length (ft)
              </label>
              <input
                type="number"
                value={lenFt}
                onChange={(e) => setLenFt(e.target.value)}
                className="w-full rounded border border-[#CFC6B2] bg-white px-3 py-2 text-base font-semibold"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-[#5A5546] uppercase">
                Length (in)
              </label>
              <input
                type="number"
                value={lenIn}
                onChange={(e) => setLenIn(e.target.value)}
                className="w-full rounded border border-[#CFC6B2] bg-white px-3 py-2 text-base font-semibold"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-[#5A5546] uppercase">
                Width (ft)
              </label>
              <input
                type="number"
                value={widFt}
                onChange={(e) => setWidFt(e.target.value)}
                className="w-full rounded border border-[#CFC6B2] bg-white px-3 py-2 text-base font-semibold"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-[#5A5546] uppercase">
                Width (in)
              </label>
              <input
                type="number"
                value={widIn}
                onChange={(e) => setWidIn(e.target.value)}
                className="w-full rounded border border-[#CFC6B2] bg-white px-3 py-2 text-base font-semibold"
              />
            </div>
            <div className="col-span-2 sm:col-span-1">
              <label className="mb-1 block text-[11px] font-semibold text-[#5A5546] uppercase">
                Waste %
              </label>
              <input
                type="number"
                value={wastePct}
                onChange={(e) => setWastePct(e.target.value)}
                className="w-full rounded border border-[#CFC6B2] bg-white px-3 py-2 text-base font-semibold"
              />
            </div>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3 rounded border border-[#ECE6D8] bg-[#F7F4EE] p-4 sm:grid-cols-4">
            <div>
              <div className="text-[10.5px] font-semibold tracking-wider text-[#6B6350] uppercase">
                Net Area
              </div>
              <div className="mt-0.5 text-xl font-bold text-[#0F1D33]">
                {netSqFt.toFixed(1)} <span className="text-xs font-normal">sq ft</span>
              </div>
            </div>
            <div>
              <div className="text-[10.5px] font-semibold tracking-wider text-[#A9873F] uppercase">
                With {waste}% Waste
              </div>
              <div className="mt-0.5 text-xl font-bold text-[#0F1D33]">
                {totalSqFt.toFixed(1)} <span className="text-xs font-normal">sq ft</span>
              </div>
            </div>
            <div>
              <div className="text-[10.5px] font-semibold tracking-wider text-[#6B6350] uppercase">
                4×8 Sheets
              </div>
              <div className="mt-0.5 text-xl font-bold text-[#0F1D33]">{sheets4x8}</div>
            </div>
            <div>
              <div className="text-[10.5px] font-semibold tracking-wider text-[#6B6350] uppercase">
                Roof Squares
              </div>
              <div className="mt-0.5 text-xl font-bold text-[#0F1D33]">
                {squares.toFixed(2)}
              </div>
            </div>
          </div>

          {jobs.length > 0 && (
            <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#ECE6D8] pt-4">
              <select
                value={areaJobId || jobs[0]?.id}
                onChange={(e) => setAreaJobId(e.target.value)}
                className="flex-1 rounded border border-[#CFC6B2] bg-white px-2.5 py-2 text-sm"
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
                placeholder="Label (e.g. Dining Oak Floor)"
                className="flex-1 rounded border border-[#CFC6B2] bg-white px-2.5 py-2 text-sm"
              />
              <button
                type="button"
                onClick={saveAreaToJob}
                className="inline-flex items-center gap-1.5 rounded bg-[#0F1D33] px-4 py-2 text-xs font-bold tracking-[0.14em] text-[#FDFCF9] uppercase hover:bg-[#16305B]"
              >
                {areaSaved ? (
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                ) : (
                  <Save className="h-3.5 w-3.5 text-[#C4A055]" />
                )}
                {areaSaved ? "Saved!" : "Save to Job"}
              </button>
            </div>
          )}
        </div>

        {/* Concrete Calculator */}
        <div className="rounded-md border border-[#DED6C3] bg-[#FDFCF9] p-5 shadow-sm">
          <div className="mb-4 flex items-center gap-2 border-b border-[#ECE6D8] pb-3">
            <Calculator className="h-5 w-5 text-[#A9873F]" />
            <h3 className="font-display text-2xl text-[#0F1D33]">
              Concrete &amp; Gravel Volume
            </h3>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-[#5A5546] uppercase">
                Length (ft)
              </label>
              <input
                type="number"
                value={cLen}
                onChange={(e) => setCLen(e.target.value)}
                className="w-full rounded border border-[#CFC6B2] bg-white px-3 py-2 text-base font-semibold"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-[#5A5546] uppercase">
                Width (ft)
              </label>
              <input
                type="number"
                value={cWid}
                onChange={(e) => setCWid(e.target.value)}
                className="w-full rounded border border-[#CFC6B2] bg-white px-3 py-2 text-base font-semibold"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-[#5A5546] uppercase">
                Depth (inches)
              </label>
              <input
                type="number"
                value={cDepthIn}
                onChange={(e) => setCDepthIn(e.target.value)}
                className="w-full rounded border border-[#CFC6B2] bg-white px-3 py-2 text-base font-semibold"
              />
            </div>
          </div>

          <div className="mt-4 grid grid-cols-3 gap-3 rounded border border-[#ECE6D8] bg-[#F7F4EE] p-4">
            <div>
              <div className="text-[10.5px] font-semibold tracking-wider text-[#6B6350] uppercase">
                Exact Yards
              </div>
              <div className="mt-0.5 text-xl font-bold text-[#0F1D33]">
                {cuYd.toFixed(2)} <span className="text-xs font-normal">cu yd</span>
              </div>
            </div>
            <div>
              <div className="text-[10.5px] font-semibold tracking-wider text-[#A9873F] uppercase">
                Order (+10%)
              </div>
              <div className="mt-0.5 text-xl font-bold text-[#0F1D33]">
                {cuYdOrder.toFixed(2)} <span className="text-xs font-normal">cu yd</span>
              </div>
            </div>
            <div>
              <div className="text-[10.5px] font-semibold tracking-wider text-[#6B6350] uppercase">
                80 lb Bags
              </div>
              <div className="mt-0.5 text-xl font-bold text-[#0F1D33]">~{bags80}</div>
            </div>
          </div>

          {jobs.length > 0 && (
            <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#ECE6D8] pt-4">
              <select
                value={concJobId || jobs[0]?.id}
                onChange={(e) => setConcJobId(e.target.value)}
                className="flex-1 rounded border border-[#CFC6B2] bg-white px-2.5 py-2 text-sm"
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
                placeholder="Label (e.g. Patio Slab Pour)"
                className="flex-1 rounded border border-[#CFC6B2] bg-white px-2.5 py-2 text-sm"
              />
              <button
                type="button"
                onClick={saveConcreteToJob}
                className="inline-flex items-center gap-1.5 rounded bg-[#0F1D33] px-4 py-2 text-xs font-bold tracking-[0.14em] text-[#FDFCF9] uppercase hover:bg-[#16305B]"
              >
                {concSaved ? (
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                ) : (
                  <Save className="h-3.5 w-3.5 text-[#C4A055]" />
                )}
                {concSaved ? "Saved!" : "Save to Job"}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Quick Builder Reference Cards */}
      <div className="grid gap-4 md:grid-cols-3">
        <div className="rounded-md border border-[#DED6C3] bg-[#FDFCF9] p-4">
          <div className="mb-2 flex items-center gap-2 text-xs font-bold tracking-[0.16em] text-[#A9873F] uppercase">
            <BookOpen className="h-4 w-4" />
            Lumber: Nominal vs. Actual
          </div>
          <ul className="space-y-1 text-sm text-[#242C3A]">
            <li><strong>2×4:</strong> 1-1/2&quot; × 3-1/2&quot;</li>
            <li><strong>2×6:</strong> 1-1/2&quot; × 5-1/2&quot;</li>
            <li><strong>2×8:</strong> 1-1/2&quot; × 7-1/4&quot;</li>
            <li><strong>2×10:</strong> 1-1/2&quot; × 9-1/4&quot;</li>
            <li><strong>2×12:</strong> 1-1/2&quot; × 11-1/4&quot;</li>
          </ul>
        </div>

        <div className="rounded-md border border-[#DED6C3] bg-[#FDFCF9] p-4">
          <div className="mb-2 flex items-center gap-2 text-xs font-bold tracking-[0.16em] text-[#A9873F] uppercase">
            <BookOpen className="h-4 w-4" />
            IRC Stairs &amp; Rough Openings
          </div>
          <ul className="space-y-1 text-sm text-[#242C3A]">
            <li><strong>Max Stair Riser:</strong> 7-3/4&quot; (≤3/8&quot; variance)</li>
            <li><strong>Min Stair Tread:</strong> 10&quot; · <strong>Headroom:</strong> 6&apos;-8&quot;</li>
            <li><strong>Interior Door RO:</strong> Slab + 2&quot; W × + 2-1/2&quot; H</li>
            <li><strong>Exterior Door RO:</strong> Unit + 2-1/2&quot; W × + 2-1/2&quot; H</li>
            <li><strong>PA Frost Depth:</strong> 36&quot; min (42&quot; common Bucks Co.)</li>
          </ul>
        </div>

        <div className="rounded-md border border-[#DED6C3] bg-[#FDFCF9] p-4">
          <div className="mb-2 flex items-center gap-2 text-xs font-bold tracking-[0.16em] text-[#A9873F] uppercase">
            <BookOpen className="h-4 w-4" />
            Roof Pitch Multipliers
          </div>
          <ul className="space-y-1 text-sm text-[#242C3A]">
            <li><strong>4/12:</strong> 1.054 · <strong>5/12:</strong> 1.083</li>
            <li><strong>6/12:</strong> 1.118 · <strong>7/12:</strong> 1.158</li>
            <li><strong>8/12:</strong> 1.202 · <strong>9/12:</strong> 1.250</li>
            <li><strong>10/12:</strong> 1.302 · <strong>12/12:</strong> 1.414</li>
            <li><strong>1 Square:</strong> 100 sq ft (3 bundles typical)</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
