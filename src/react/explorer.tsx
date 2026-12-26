import { Fragment, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import { run, type Result, type Table, type Value } from "./sql";

const QUESTIONS: { ask: string; sql: string }[] = [
  {
    ask: "What welds 316L stainless?",
    sql: `SELECT Code, Process, F_No, Min_ksi, Notes
FROM Fillers
WHERE Base_metal LIKE '%316L%'`,
  },
  {
    ask: "How do I join stainless to carbon steel?",
    sql: `SELECT Code, Process, Base_metal, Notes
FROM Fillers
WHERE Base_metal LIKE '%to carbon steel%'
   OR Notes LIKE '%dissimilar%'
   OR Notes LIKE '%joins stainless%'`,
  },
  {
    ask: "Which fillers suit chrome-moly pipe?",
    sql: `SELECT Code, Process, F_No, Base_metal, Min_ksi
FROM Fillers
WHERE Base_metal LIKE 'Chrome-moly%'
ORDER BY Base_metal, Process`,
  },
  {
    ask: "What suits A333 Gr 6 pipe at −46 °C?",
    sql: `SELECT Code, Process, F_No, Min_ksi, Notes
FROM Fillers
WHERE Base_metal LIKE 'Low-temperature%'`,
  },
  {
    ask: "Which stick electrodes are strongest?",
    sql: `SELECT Code, Base_metal, Min_ksi
FROM Fillers
WHERE Process = 'Stick' AND Min_ksi IS NOT NULL
ORDER BY Min_ksi DESC, Code
LIMIT 10`,
  },
];

const searchSql = (text: string) => {
  const like = `LIKE '%${text.trim().replace(/'/g, "''")}%'`;
  return `SELECT Code, Process, Base_metal, F_No, Notes
FROM Fillers
WHERE Code ${like}
   OR Base_metal ${like}
   OR Process ${like}
   OR Notes ${like}`;
};

const PAGE = 15;
const show = (v: Value) => v === null ? "not set"
  : typeof v === "number" ? v.toLocaleString("en-US", { maximumFractionDigits: 2 }) : v;

function Results({ result }: { result: Result }) {
  const [all, setAll] = useState(false);
  // Bars go on the last numeric column, the one the question is usually about.
  const bar = useMemo(() => {
    if (result.rows.length < 2) return null;
    for (let c = result.columns.length - 1; c > 0; c--) {
      const vs = result.rows.map(r => r[c]);
      if (!result.columns[c].startsWith("F_") && vs.every(v => typeof v === "number" && v >= 0)) {
        return { c, max: Math.max(...(vs as number[])) || 1 };
      }
    }
    return null;
  }, [result]);
  const rows = all ? result.rows : result.rows.slice(0, PAGE);
  const numeric = result.columns.map((_, c) => result.rows.length > 0 &&
    result.rows.every(r => r[c] === null || typeof r[c] === "number"));

  if (!result.rows.length) return <p className="note">Nothing in this list matches. Try a steel grade such as 316L, a code such as E7018, or a process.</p>;
  return (
    <>
      <div className="scroll">
        <table>
          <thead>
            <tr>{result.columns.map((c, i) => <th key={i} className={numeric[i] ? "num" : ""}>{c.split("_").map((w, k) => <Fragment key={k}>{k > 0 && <>_<wbr /></>}{w}</Fragment>)}</th>)}
              {bar && <th className="barcol"><span className="vh">Bar of {result.columns[bar.c]}</span></th>}</tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i} >
                {r.map((v, c) => <td key={c} className={numeric[c] ? "num" : ""}>{show(v)}</td>)}
                {bar && <td className="barcol" aria-hidden="true">
                  <i style={{ width: `${(100 * (r[bar.c] as number)) / bar.max}%` }} /></td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="note">
        {result.rows.length} {result.rows.length === 1 ? "row" : "rows"}
        {bar && `, bars show ${result.columns[bar.c]}`}
        {result.rows.length > PAGE &&
          <button className="link" onClick={() => setAll(!all)}>{all ? `Show first ${PAGE}` : "Show all rows"}</button>}
      </p>
    </>
  );
}

function Explorer({ table }: { table: Table }) {
  const [sql, setSql] = useState(QUESTIONS[0].sql);
  const [state, setState] = useState<{ result?: Result; error?: string; n: number }>(
    () => ({ result: run(QUESTIONS[0].sql, table), n: 0 }));

  const go = (text: string) => {
    setSql(text);
    try { const result = run(text, table); setState(s => ({ result, n: s.n + 1 })); }
    catch (e) { setState(s => ({ error: (e as Error).message, n: s.n })); }
  };

  return (
    <div className="explorer">
      <div className="ask">
        <label htmlFor="find">Search by steel, code or process</label>
        <input id="find" type="search" placeholder="316L, E7018, TIG"
          onChange={e => go(e.target.value.trim() ? searchSql(e.target.value) : QUESTIONS[0].sql)} />
        <div className="questions" role="group" aria-label="Example questions">
          {QUESTIONS.map(q => (
            <button key={q.ask} aria-pressed={sql === q.sql} onClick={() => go(q.sql)}>{q.ask}</button>
          ))}
        </div>
        <details><summary>See or edit the SQL</summary>
        <label className="vh" htmlFor="sql">SQL query</label>
        <textarea id="sql" value={sql} spellCheck={false} rows={9} autoCapitalize="off"
          onChange={e => setSql(e.target.value)}
          onKeyDown={e => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); go(sql); } }} />
        <button className="button" onClick={() => go(sql)}>Run query</button></details>
      </div>
      <div className="answer" aria-live="polite">
        {state.error ? <p className="error">{state.error}</p> : <Results key={state.n} result={state.result!} />}
      </div>
    </div>
  );
}

const host = document.getElementById("explorer");
if (host) {
  fetch("data/fillers.json").then(r => r.json()).then((data: Value[][]) => {
    const columns = ["Code", "Spec", "Process", "Base_metal", "F_No", "Min_ksi", "Notes"];
    const table: Table = {
      name: "Fillers",
      columns,
      rows: data.map(row => Object.fromEntries(columns.map((c, i) => [c, row[i]]))),
    };
    createRoot(host).render(<Explorer table={table} />);
  }).catch(() => {
    host.textContent = "The data file did not load. Reload the page to try again.";
  });
}
