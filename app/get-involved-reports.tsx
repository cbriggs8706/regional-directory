"use client";

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { UnitSectionHeading } from "./unit-section-heading";
import type { Unit } from "../lib/directory";
import { formatReportMonth, monthNames, reportComparisonColor, reportMonthPattern, reportNumber, reportPeriod } from "../lib/family-history";
import { getInvolvedMetrics, type GetInvolvedData, type GetInvolvedMetric, type GetInvolvedReport } from "../lib/get-involved";
import { pointerChartX, useChartHover } from "./chart-hover";
import { Modal } from "./editor";
import { saveGetInvolvedReport } from "./report-actions";

type Point = { value: number | null; units: number };
type ChartSeries = { name: string; wardCount: number; points: Point[] };
type ReportScope = { name: string; wards: Unit[] };

function showChartLabel(index: number, count: number, stride: number) {
  const last = count - 1;
  return index === 0 || index === last || (index % stride === 0 && last - index >= stride);
}

function GetInvolvedChart({ metric, months, series, comparing }: {
  metric: typeof getInvolvedMetrics[number]; months: string[]; series: ChartSeries[]; comparing: boolean;
}) {
  const hover = useChartHover();
  const viewport = useRef<HTMLDivElement>(null);
  const [availableWidth, setAvailableWidth] = useState(880);
  useEffect(() => {
    const container = viewport.current;
    if (!container) return;
    const observer = new ResizeObserver(([entry]) => {
      setAvailableWidth(Math.floor(entry.contentRect.width));
    });
    observer.observe(container);
    return () => observer.disconnect();
  }, []);
  const maximum = Math.max(4, ...series.flatMap(({ points }) => points.map(({ value }) => value ?? 0)));
  const magnitude = 10 ** Math.floor(Math.log10(maximum / 4));
  const unit = [1, 2, 2.5, 5, 10].find((step) => step * magnitude >= maximum / 4) ?? 10;
  const step = Math.max(1, unit * magnitude);
  const tickCount = Math.ceil(maximum / step);
  const multipleYears = months[0]?.slice(0, 4) !== months.at(-1)?.slice(0, 4);
  const minWidth = months.length > 12 ? months.length * 32 + 68 : 240;
  const width = Math.max(minWidth, availableWidth);
  const left = Math.max(38, reportNumber(step * tickCount).length * 7 + 12);
  const right = width - 30;
  const spacing = (right - left) / Math.max(1, months.length - 1);
  const monthStride = Math.max(months.length > 12 ? 2 : 1, Math.ceil((multipleYears ? 45 : 29) / spacing));
  const longestValue = Math.max(...series[0].points.map(({ value, units }) => value === null ? 0 : reportNumber(value).length + Number(units < series[0].wardCount)));
  const valueStride = Math.max(1, Math.ceil((longestValue * 7 + 4) / spacing));
  const x = (index: number) => months.length === 1 ? (left + right) / 2 : left + index * spacing;
  const y = (value: number) => 177 - value * 150 / (step * tickCount);

  return <section className="report-chart get-involved-chart">
    <h3>{metric.title}</h3>
    <p>{metric.label}</p>
    {"note" in metric && <p className="field-help">{metric.note}</p>}
    <div className="report-chart-scroll" ref={viewport} onScroll={hover.hide} onWheel={hover.hide}>
      <svg className="get-involved-line-chart" viewBox={`0 0 ${width} 209`} aria-hidden="true" style={{ minWidth }}>
        {Array.from({ length: tickCount + 1 }, (_, index) => index * step).map((tick) => <g key={tick}>
          <line x1={left} x2={right} y1={y(tick)} y2={y(tick)} className="report-gridline" />
          <text x={left - 8} y={y(tick)} dy=".32em" textAnchor="end">{reportNumber(tick)}</text>
        </g>)}
        {months.map((month, index) => {
          if (!showChartLabel(index, months.length, monthStride)) return null;
          const shortMonth = monthNames[Number(month.slice(5)) - 1].slice(0, 3).toUpperCase();
          const label = multipleYears ? `${shortMonth} ${month.slice(2, 4)}` : shortMonth;
          return <g key={month}>
            <line x1={x(index)} x2={x(index)} y1={y(step * tickCount)} y2={y(0)} className="report-gridline" />
            <text x={x(index)} y={199} textAnchor="middle">{label}</text>
          </g>;
        })}
        {series.map(({ name, points, wardCount }, seriesIndex) => {
          const color = comparing ? reportComparisonColor(seriesIndex) : metric.color;
          const details = (index: number) => {
            const { value, units } = points[index];
            return {
              name,
              context: `${formatReportMonth(months[index])} · ${metric.title}`,
              value: value === null ? "No data" : `${reportNumber(value)}${units < wardCount ? ` (${units} of ${wardCount} units)` : ""}`,
            };
          };
          return <g key={seriesIndex}>
            {points.map(({ value }, index) => {
              const previous = points[index - 1]?.value;
              if (value === null || previous == null) return null;
              const segment = { x1: x(index - 1), x2: x(index), y1: y(previous), y2: y(value) };
              return <g key={months[index]}>
                <line {...segment} stroke={color} strokeWidth={2} />
                <line {...segment} className="chart-hit-area" stroke="transparent" strokeWidth={14}
                  {...hover.bind((event) => details(pointerChartX(event) < (segment.x1 + segment.x2) / 2 ? index - 1 : index))} />
              </g>;
            })}
            {points.map(({ value, units }, index) => value !== null && <g key={months[index]}>
              <circle cx={x(index)} cy={y(value)} r={3.5} fill={comparing ? color : "white"} stroke={comparing ? "white" : color} strokeWidth={comparing ? 1 : 2} />
              <circle className="chart-hit-area" cx={x(index)} cy={y(value)} r={8} fill="transparent" {...hover.bind(details(index))} />
              {!comparing && showChartLabel(index, months.length, valueStride) && <text x={x(index)} y={y(value) - 9} className="report-point-label" textAnchor="middle">
                {reportNumber(value)}{units < wardCount ? "*" : ""}
              </text>}
            </g>)}
          </g>;
        })}
      </svg>
    </div>
    {hover.tooltip}
    {comparing && <ul className="report-legend" aria-label="Chart legend">
      {series.map(({ name }, index) => <li key={index}><span className="report-legend-line" aria-hidden="true"
        style={{ borderTopColor: reportComparisonColor(index) }} />{name}</li>)}
    </ul>}
    {series.every(({ points }) => points.every(({ value }) => value === null)) && <p className="field-help">No counts recorded for this period.</p>}
    <details className="report-chart-values">
      <summary>View monthly values</summary>
      <div className="report-table-scroll">
      <table className="report-table">
        <thead><tr><th scope="col">Month</th>{series.map(({ name }, index) => <th key={index} scope="col">{comparing ? name : metric.label}</th>)}</tr></thead>
        <tbody>{months.map((month, index) => <tr key={month}><th scope="row">{formatReportMonth(month)}</th>
          {series.map(({ points, wardCount }, seriesIndex) => {
            const { value, units } = points[index];
            return <td key={seriesIndex}>
              {value === null ? "—" : reportNumber(value)}
              {value !== null && units < wardCount && <small>{units} of {wardCount} units</small>}
            </td>;
          })}
        </tr>)}</tbody>
      </table>
      </div>
    </details>
  </section>;
}

export function GetInvolvedReports({ unit, wards, data, currentMonth, comparison, viewControls, entryDialog }: {
  unit: Unit; wards: Unit[]; data: GetInvolvedData; currentMonth: string;
  comparison?: ReportScope[];
  viewControls?: ReactNode;
  entryDialog: { open: boolean; close: () => void };
}) {
  const currentYear = currentMonth.slice(0, 4);
  const [selectedYear, setSelectedYear] = useState(currentYear);
  const [status, setStatus] = useState("");
  const comparisonScopes = comparison?.length ? comparison : undefined;
  const comparing = Boolean(comparisonScopes);
  const chartYear = comparing ? currentYear : selectedYear;
  const scopes = (comparisonScopes ?? [{ name: unit.name, wards }]).map((scope) => {
    const ids = new Set(scope.wards.map(({ id }) => id));
    const byMonth = new Map<string, GetInvolvedReport[]>();
    for (const report of data.reports) {
      if (!ids.has(report.unit_id)) continue;
      const month = report.report_month.slice(0, 7);
      const entries = byMonth.get(month) ?? [];
      entries.push(report);
      byMonth.set(month, entries);
    }
    return { name: scope.name, wardCount: ids.size, byMonth };
  });
  const savedMonths = [...new Set(scopes.flatMap(({ byMonth }) => [...byMonth.keys()]))].sort();
  const showPeriod = !comparing && savedMonths.length > 0;
  const years = [...new Set([currentYear, ...savedMonths.map((month) => month.slice(0, 4))])].sort().reverse();
  const shownMonths = savedMonths.filter((month) => month.startsWith(chartYear) && (!comparing || month <= currentMonth));
  const end = shownMonths.at(-1) ?? currentMonth;
  const serial = (month: string) => Number(month.slice(0, 4)) * 12 + Number(month.slice(5)) - 1;
  const last = serial(end);
  const first = chartYear && shownMonths.length ? serial(`${chartYear}-01`) : Math.max(serial(shownMonths[0] ?? end), last - 23);
  const months = Array.from({ length: last - first + 1 }, (_, index) => {
    const period = first + index;
    return reportPeriod(Math.floor(period / 12), period % 12);
  });

  function points(key: GetInvolvedMetric, byMonth: Map<string, GetInvolvedReport[]>) {
    return months.map((month) => {
      const counts = (byMonth.get(month) ?? []).flatMap((report) => report[key] ?? []);
      return { value: counts.length ? counts.reduce((sum, count) => sum + count, 0) : null, units: counts.length };
    });
  }

  const charts = getInvolvedMetrics.map((metric) => ({ metric, series: scopes.map(({ name, wardCount, byMonth }) => ({
    name, wardCount, points: points(metric.key, byMonth),
  })) }));
  const partial = charts.some(({ series }) => series.some(({ points, wardCount }) => points.some(({ value, units }) => value !== null && units < wardCount)));
  return <section className="family-report" aria-labelledby="get-involved-heading">
    <UnitSectionHeading id="get-involved-heading" title="Get Involved" unit={unit} />
    {status && <p className="notice" role="status">{status}</p>}
    {data.loadError ? <p className="notice error" role="alert">{data.loadError}</p> : <>
      {(shownMonths.length > 0 || showPeriod || viewControls) && <div className="report-filter-bar">
        {shownMonths.length > 0 && <p className="report-coverage">{first === last ? formatReportMonth(end)
          : `${formatReportMonth(months[0])} – ${formatReportMonth(end)}`}</p>}
        {(showPeriod || viewControls) && <div className="report-filters">
          {showPeriod && <label>Chart period
            <select value={selectedYear} onChange={(event) => setSelectedYear(event.target.value)}>
              {years.map((year) => <option key={year} value={year}>{year}</option>)}
              <option value="">Latest 24 months</option>
            </select>
          </label>}
          {viewControls}
        </div>}
      </div>}
      {partial && <p className="field-help">{comparing ? "View monthly values to see how many wards or branches contributed to partial totals."
        : "* Only some wards or branches reported a count for that month."}</p>}
      {shownMonths.length === 0 ? <p className="notice">{savedMonths.length > 0
        ? `No Get Involved counts are saved for ${chartYear}.${comparing ? "" : " Choose another chart period to see earlier counts."}`
        : "No Get Involved counts are saved for this unit."}</p> : <div className="panel report-sheet">
        {charts.map(({ metric, series }) => <GetInvolvedChart key={metric.key} metric={metric} months={months} series={series} comparing={comparing} />)}
      </div>}
    </>}
    {entryDialog.open && !data.loadError && wards.length > 0 && <GetInvolvedEntry wards={wards} reports={data.reports} currentMonth={currentMonth} initialMonth={end < currentMonth ? end : currentMonth} close={entryDialog.close}
      saved={(changed) => {
        const month = changed.at(-1);
        entryDialog.close();
        if (month && !comparing && (selectedYear || serial(month) < first)) setSelectedYear(month.slice(0, 4));
        setStatus(changed.length ? `Saved Get Involved counts for ${changed.length === 1 ? formatReportMonth(month!) : changed.length + " months"}.` : "No counts changed.");
      }} />}
  </section>;
}

function GetInvolvedEntry({ wards, reports, initialMonth, currentMonth, close, saved }: {
  wards: Unit[]; reports: GetInvolvedReport[]; initialMonth: string; currentMonth: string; close: () => void; saved: (months: string[]) => void;
}) {
  const [unit, setUnit] = useState(wards.length === 1 ? wards[0].id : "");
  const [month, setMonth] = useState(initialMonth);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [baseline] = useState(() => new Map(reports.map(report => [`${report.unit_id}/${report.report_month.slice(0, 7)}`, report])));
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const ready = unit && reportMonthPattern.test(month) && month <= currentMonth;
  const months: string[] = [];
  if (ready) {
    let year = Number(month.slice(0, 4));
    let index = Number(month.slice(5)) - 1;
    while (reportPeriod(year, index) <= currentMonth) {
      months.push(reportPeriod(year, index));
      if (++index === 12) { index = 0; year++; }
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const changed: string[] = [];
    let activeMonth = month;
    setBusy(true);
    setError("");
    try {
      for (const period of months) {
        activeMonth = period;
        const id = `${unit}/${period}`;
        const existing = baseline.get(id);
        const values = {} as Record<GetInvolvedMetric, number | null>;
        for (const { key } of getInvolvedMetrics) {
          const raw = form.get(`${id}/${key}`);
          values[key] = raw ? Number(raw) : null;
        }
        if (getInvolvedMetrics.every(({ key }) => values[key] === (existing?.[key] ?? null))) continue;
        const result = await saveGetInvolvedReport({ unit_id: unit, month: period, revision: existing?.revision ?? null, values });
        if (!result.revision) throw new Error(result.error ?? "Could not save counts.");
        baseline.set(id, { ...values, unit_id: unit, report_month: period + "-01", revision: result.revision });
        changed.push(period);
      }
      saved(changed);
    } catch (cause) {
      const detail = cause instanceof Error ? cause.message : "Try again.";
      setError(`${changed.length ? changed.length + " month(s) saved. " : ""}${formatReportMonth(activeMonth)}: ${detail}`);
    } finally {
      setBusy(false);
    }
  }

  return <Modal title="Enter Get Involved counts" close={() => { if (!busy) close(); }}>
    <form className="modal-body stack" onSubmit={submit}>
      <fieldset disabled={busy} className="report-entry-fields">
        <div className="report-entry-target">
          {wards.length === 1 ? <div className="report-entry-unit"><small>Ward or branch</small><strong>{wards[0].name}</strong></div>
            : <label>Ward or branch<select required value={unit} onChange={(event) => { setUnit(event.target.value); setError(""); }}>
              <option value="">Select a ward or branch</option>
              {wards.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
            </select></label>}
          <label>Start month<input type="month" required min="1900-01" max={currentMonth} value={month}
            onChange={(event) => { setMonth(event.target.value); setError(""); }} /></label>
        </div>
        {ready && <div className="stack">
          <p className="field-help">Leave unavailable counts blank. Enter 0 for a reported zero.</p>
          {getInvolvedMetrics.map(({ key, title, label }) => <fieldset key={key} className="get-involved-entry-section">
            <legend>{title}</legend>
            <p className="field-help">{label}</p>
            <div className="get-involved-month-grid">{months.map(period => {
              const id = `${unit}/${period}`;
              const name = `${id}/${key}`;
              return <label key={name}>{formatReportMonth(period)}
                <input type="number" inputMode="numeric" min="0" max="2147483647" step="1" name={name}
                  value={drafts[name] ?? baseline.get(id)?.[key] ?? ""}
                  onChange={event => setDrafts({ ...drafts, [name]: event.target.value })} />
              </label>;
            })}</div>
          </fieldset>)}
        </div>}
      </fieldset>
      {error && <p className="notice error" role="alert">{error}</p>}
      <div className="form-actions">
        <button type="button" className="button" disabled={busy} onClick={close}>Cancel</button>
        <button className="button primary" disabled={!ready || busy}>{busy ? "Saving…" : "Save counts"}</button>
      </div>
    </form>
  </Modal>;
}
