// A small SQL engine for one in-memory table. Typed, no dependencies.
// Supports SELECT, expressions, WHERE, GROUP BY, ORDER BY, LIMIT, CASE,
// LIKE, BETWEEN, IN, scalar subqueries and the usual aggregates.

export type Value = string | number | null;
export type Row = Record<string, Value>;
export interface Table { name: string; columns: string[]; rows: Row[] }
export interface Result { columns: string[]; rows: Value[][] }

type Token = { kind: "num" | "str" | "word" | "op" | "end"; text: string };

type Expr =
  | { t: "lit"; v: Value }
  | { t: "col"; name: string }
  | { t: "un"; op: string; a: Expr }
  | { t: "bin"; op: string; a: Expr; b: Expr }
  | { t: "between"; a: Expr; lo: Expr; hi: Expr }
  | { t: "in"; a: Expr; list: Expr[] }
  | { t: "null"; a: Expr; not: boolean }
  | { t: "fn"; name: string; args: Expr[]; star: boolean }
  | { t: "case"; whens: [Expr, Expr][]; other: Expr }
  | { t: "sub"; q: Query };

interface Query {
  items: { e: Expr; name: string }[] | "*";
  table: string;
  where?: Expr;
  group: Expr[];
  having?: Expr;
  order: { e: Expr; desc: boolean }[];
  limit?: number;
}

const AGGREGATES = new Set(["count", "sum", "avg", "min", "max"]);
const FUNCTIONS = new Set([...AGGREGATES, "round", "upper", "lower", "length", "abs"]);
const RESERVED = new Set(("select from where group by having order limit and or not as asc desc " +
  "like between in is null case when then else end").split(" "));

export class SqlError extends Error {}

function tokenize(sql: string): Token[] {
  const out: Token[] = [];
  const re = /\s+|--[^\n]*|(\d+\.?\d*|\.\d+)|'((?:[^']|'')*)'|([A-Za-z_]\w*)|"([^"]+)"|(<>|!=|<=|>=|\|\||[-+*\/%=<>(),;])/gy;
  while (re.lastIndex < sql.length) {
    const at = re.lastIndex;
    const m = re.exec(sql);
    if (!m) {
      throw new SqlError(sql[at] === "'" ? "A text value is missing its closing quote."
        : `Unexpected character ${sql[at]}`);
    }
    if (m[1] !== undefined) out.push({ kind: "num", text: m[1] });
    else if (m[2] !== undefined) out.push({ kind: "str", text: m[2].replace(/''/g, "'") });
    else if (m[3] !== undefined) out.push({ kind: "word", text: m[3] });
    else if (m[4] !== undefined) out.push({ kind: "word", text: m[4] });
    else if (m[5] !== undefined) out.push({ kind: "op", text: m[5] });
  }
  out.push({ kind: "end", text: "the end of the query" });
  return out;
}

class Parser {
  private i = 0;
  constructor(private toks: Token[]) {}

  private get cur() { return this.toks[this.i]; }
  private is(text: string) {
    const c = this.cur;
    return (c.kind === "word" || c.kind === "op") && c.text.toLowerCase() === text;
  }
  private take(text: string) { if (this.is(text)) { this.i++; return true; } return false; }
  private need(text: string) {
    if (!this.take(text)) throw new SqlError(`Expected ${text.toUpperCase()} but found ${this.cur.text}`);
  }

  statement(): Query {
    if (!this.is("select")) throw new SqlError("This table is read-only, so start with SELECT.");
    const q = this.query();
    this.take(";");
    if (this.cur.kind !== "end") throw new SqlError(`Did not expect ${this.cur.text} here`);
    return q;
  }

  private query(): Query {
    this.need("select");
    let items: Query["items"] = "*";
    if (!this.take("*")) {
      items = [];
      do {
        const from = this.i;
        const e = this.expr();
        let name = e.t === "col" ? e.name : this.toks.slice(from, this.i).map(t => t.text).join(" ")
          .replace(/ ?([()]) ?/g, "$1");
        if (this.take("as")) name = this.ident();
        else if (this.cur.kind === "word" && !RESERVED.has(this.cur.text.toLowerCase())) name = this.ident();
        items.push({ e, name });
      } while (this.take(","));
    }
    this.need("from");
    const q: Query = { items, table: this.ident(), group: [], order: [] };
    if (this.take("where")) q.where = this.expr();
    if (this.take("group")) { this.need("by"); do q.group.push(this.expr()); while (this.take(",")); }
    if (this.take("having")) q.having = this.expr();
    if (this.take("order")) {
      this.need("by");
      do {
        const e = this.expr();
        const desc = this.take("desc");
        if (!desc) this.take("asc");
        q.order.push({ e, desc });
      } while (this.take(","));
    }
    if (this.take("limit")) {
      if (this.cur.kind !== "num") throw new SqlError("LIMIT needs a number.");
      q.limit = Math.floor(Number(this.cur.text));
      this.i++;
    }
    return q;
  }

  private ident(): string {
    if (this.cur.kind !== "word") throw new SqlError(`Expected a name but found ${this.cur.text}`);
    return this.toks[this.i++].text;
  }

  private expr(): Expr {
    let a = this.and();
    while (this.take("or")) a = { t: "bin", op: "or", a, b: this.and() };
    return a;
  }
  private and(): Expr {
    let a = this.not();
    while (this.take("and")) a = { t: "bin", op: "and", a, b: this.not() };
    return a;
  }
  private not(): Expr {
    return this.take("not") ? { t: "un", op: "not", a: this.not() } : this.compare();
  }
  private compare(): Expr {
    const a = this.add();
    if (this.take("is")) {
      const not = this.take("not");
      this.need("null");
      return { t: "null", a, not };
    }
    const negate = this.take("not");
    const wrap = (e: Expr): Expr => (negate ? { t: "un", op: "not", a: e } : e);
    if (this.take("between")) {
      const lo = this.add();
      this.need("and");
      return wrap({ t: "between", a, lo, hi: this.add() });
    }
    if (this.take("like")) return wrap({ t: "bin", op: "like", a, b: this.add() });
    if (this.take("in")) {
      this.need("(");
      const list: Expr[] = [];
      do list.push(this.expr()); while (this.take(","));
      this.need(")");
      return wrap({ t: "in", a, list });
    }
    if (negate) throw new SqlError("NOT here must be followed by LIKE, IN or BETWEEN.");
    for (const op of ["=", "!=", "<>", "<=", ">=", "<", ">"]) {
      if (this.take(op)) return { t: "bin", op, a, b: this.add() };
    }
    return a;
  }
  private add(): Expr {
    let a = this.mul();
    for (;;) {
      const op = ["+", "-", "||"].find(o => this.is(o));
      if (!op) return a;
      this.i++;
      a = { t: "bin", op, a, b: this.mul() };
    }
  }
  private mul(): Expr {
    let a = this.unary();
    for (;;) {
      const op = ["*", "/", "%"].find(o => this.is(o));
      if (!op) return a;
      this.i++;
      a = { t: "bin", op, a, b: this.unary() };
    }
  }
  private unary(): Expr {
    return this.take("-") ? { t: "un", op: "-", a: this.unary() } : this.primary();
  }
  private primary(): Expr {
    const c = this.cur;
    if (c.kind === "num") { this.i++; return { t: "lit", v: Number(c.text) }; }
    if (c.kind === "str") { this.i++; return { t: "lit", v: c.text }; }
    if (this.take("(")) {
      const e: Expr = this.is("select") ? { t: "sub", q: this.query() } : this.expr();
      this.need(")");
      return e;
    }
    if (this.take("null")) return { t: "lit", v: null };
    if (this.take("case")) {
      const whens: [Expr, Expr][] = [];
      while (this.take("when")) {
        const w = this.expr();
        this.need("then");
        whens.push([w, this.expr()]);
      }
      const other: Expr = this.take("else") ? this.expr() : { t: "lit", v: null };
      this.need("end");
      return { t: "case", whens, other };
    }
    if (c.kind === "word" && !RESERVED.has(c.text.toLowerCase())) {
      this.i++;
      if (!this.take("(")) return { t: "col", name: c.text };
      const name = c.text.toLowerCase();
      if (!FUNCTIONS.has(name)) throw new SqlError(`${c.text}() is not available here.`);
      if (this.take("*")) { this.need(")"); return { t: "fn", name, args: [], star: true }; }
      const args: Expr[] = [];
      if (!this.is(")")) do args.push(this.expr()); while (this.take(","));
      this.need(")");
      if (!args.length) throw new SqlError(`${c.text}() needs a value inside the brackets.`);
      return { t: "fn", name, args, star: false };
    }
    throw new SqlError(`Did not expect ${c.text} here`);
  }
}

function hasAggregate(e: Expr): boolean {
  switch (e.t) {
    case "fn": return AGGREGATES.has(e.name) || e.args.some(hasAggregate);
    case "un": case "null": return hasAggregate(e.a);
    case "bin": return hasAggregate(e.a) || hasAggregate(e.b);
    case "between": return [e.a, e.lo, e.hi].some(hasAggregate);
    case "in": return [e.a, ...e.list].some(hasAggregate);
    case "case": return e.whens.some(([a, b]) => hasAggregate(a) || hasAggregate(b)) || hasAggregate(e.other);
    default: return false;
  }
}

const bool = (b: boolean): Value => (b ? 1 : 0);
const compare = (a: Value, b: Value): number => {
  if (a === null || b === null) return a === b ? 0 : a === null ? -1 : 1;
  if (typeof a !== typeof b) return typeof a === "number" ? -1 : 1;
  return a < b ? -1 : a > b ? 1 : 0;
};

export function run(sql: string, table: Table): Result {
  return execute(new Parser(tokenize(sql)).statement(), table);
}

function execute(q: Query, table: Table): Result {
  if (q.table.toLowerCase() !== table.name.toLowerCase()) {
    throw new SqlError(`There is no table called ${q.table}. Use ${table.name}.`);
  }
  const items = q.items === "*"
    ? table.columns.map(name => ({ e: { t: "col", name } as Expr, name }))
    : q.items;
  const subs = new Map<Query, Value>();

  function value(e: Expr, group: Row[], depth = 0): Value {
    const row = group[0];
    const ev = (x: Expr) => value(x, group, depth);
    switch (e.t) {
      case "lit": return e.v;
      case "col": {
        const col = table.columns.find(c => c.toLowerCase() === e.name.toLowerCase());
        if (col) return row ? row[col] : null;
        const alias = items.find(it => it.name.toLowerCase() === e.name.toLowerCase() && it.e !== e);
        if (alias && depth < 8) return value(alias.e, group, depth + 1);
        throw new SqlError(`There is no column called ${e.name}. Columns: ${table.columns.join(", ")}.`);
      }
      case "sub": {
        if (!subs.has(e.q)) subs.set(e.q, execute(e.q, table).rows[0]?.[0] ?? null);
        return subs.get(e.q)!;
      }
      case "un": {
        const v = ev(e.a);
        if (v === null) return null;
        return e.op === "-" ? -Number(v) : bool(!v);
      }
      case "null": return bool((ev(e.a) === null) !== e.not);
      case "between": {
        const v = ev(e.a);
        return bool(v !== null && compare(v, ev(e.lo)) >= 0 && compare(v, ev(e.hi)) <= 0);
      }
      case "in": { const v = ev(e.a); return bool(e.list.some(x => compare(v, ev(x)) === 0)); }
      case "case": {
        for (const [when, then] of e.whens) if (ev(when)) return ev(then);
        return ev(e.other);
      }
      case "fn": {
        if (!AGGREGATES.has(e.name)) {
          const [v, digits] = e.args.map(ev);
          if (v === null) return null;
          if (e.name === "round") { const k = 10 ** Number(digits ?? 0); return Math.round(Number(v) * k) / k; }
          if (e.name === "abs") return Math.abs(Number(v));
          if (e.name === "length") return String(v).length;
          return e.name === "upper" ? String(v).toUpperCase() : String(v).toLowerCase();
        }
        if (e.star) return group.length;
        const vs = group.map(r => value(e.args[0], [r], depth)).filter(v => v !== null);
        if (e.name === "count") return vs.length;
        if (!vs.length) return null;
        if (e.name === "min") return vs.reduce((a, b) => (compare(a, b) <= 0 ? a : b));
        if (e.name === "max") return vs.reduce((a, b) => (compare(a, b) >= 0 ? a : b));
        const sum = vs.reduce<number>((a, b) => a + Number(b), 0);
        return e.name === "sum" ? sum : sum / vs.length;
      }
      case "bin": {
        if (e.op === "and") return bool(!!ev(e.a) && !!ev(e.b));
        if (e.op === "or") return bool(!!ev(e.a) || !!ev(e.b));
        const a = ev(e.a), b = ev(e.b);
        if (a === null || b === null) return null;
        switch (e.op) {
          case "+": return Number(a) + Number(b);
          case "-": return Number(a) - Number(b);
          case "*": return Number(a) * Number(b);
          case "/": return Number(b) === 0 ? null : Number(a) / Number(b);
          case "%": return Number(b) === 0 ? null : Number(a) % Number(b);
          case "||": return String(a) + String(b);
          case "=": return bool(compare(a, b) === 0);
          case "<": return bool(compare(a, b) < 0);
          case ">": return bool(compare(a, b) > 0);
          case "<=": return bool(compare(a, b) <= 0);
          case ">=": return bool(compare(a, b) >= 0);
          case "like": {
            const p = String(b).replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/%/g, ".*").replace(/_/g, ".");
            return bool(new RegExp(`^${p}$`, "is").test(String(a)));
          }
          default: return bool(compare(a, b) !== 0);
        }
      }
    }
  }

  let rows = table.rows;
  if (q.where) {
    if (hasAggregate(q.where)) throw new SqlError("Totals such as SUM() cannot go in WHERE. Use HAVING.");
    rows = rows.filter(r => value(q.where!, [r]));
  }
  let groups: Row[][];
  if (q.group.length) {
    const map = new Map<string, Row[]>();
    for (const r of rows) {
      const key = JSON.stringify(q.group.map(g => value(g, [r])));
      const g = map.get(key);
      if (g) g.push(r); else map.set(key, [r]);
    }
    groups = [...map.values()];
  } else if (items.some(it => hasAggregate(it.e))) groups = [rows];
  else groups = rows.map(r => [r]);
  if (q.having) groups = groups.filter(g => value(q.having!, g));

  const keyed = groups.map(g => ({
    out: items.map(it => value(it.e, g)),
    keys: q.order.map(o => (o.e.t === "lit" && typeof o.e.v === "number" && items[o.e.v - 1]
      ? value(items[o.e.v - 1].e, g) : value(o.e, g))),
  }));
  keyed.sort((x, y) => {
    for (let i = 0; i < q.order.length; i++) {
      const c = compare(x.keys[i], y.keys[i]);
      if (c) return q.order[i].desc ? -c : c;
    }
    return 0;
  });
  // An unknown column must be reported even when no row survives the filter.
  if (!table.rows.length || !rows.length) items.forEach(it => value(it.e, []));
  return { columns: items.map(it => it.name), rows: keyed.slice(0, q.limit ?? Infinity).map(k => k.out) };
}
