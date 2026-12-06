"use client";
import { useRef, useState } from "react";
import { packFields, unpackBits } from "../lib/circuit-io";
import { evaluateLive, liveCircuits, type Evaluation, type LiveCircuit } from "../lib/live-circuits";
import { explorerTx, mainnetCircuits } from "../lib/mainnet-evidence";

type Result = { status: "idle" } | { status: "loading" } | { status: "error"; message: string } | { status: "done"; value: Evaluation };

function CircuitCard({ circuit }: { circuit: LiveCircuit }) {
  const [values, setValues] = useState<Record<string, string>>(() => Object.fromEntries(Object.entries(circuit.defaults).map(([k, v]) => [k, String(v)])));
  const [latched, setLatched] = useState(false);
  const [result, setResult] = useState<Result>({ status: "idle" });
  const controller = useRef<AbortController | null>(null);
  const evidence = mainnetCircuits.find((c) => c.id === circuit.id);

  async function run() {
    let inputs: string;
    try {
      inputs = packFields(circuit.fields, Object.fromEntries(circuit.fields.map(([name, width]) => {
        const raw = (values[name] ?? "0").trim();
        if (!/^\d+$/.test(raw)) throw new RangeError(`${name} must be a whole number`);
        const value = BigInt(raw);
        if (value >= 1n << BigInt(width)) throw new RangeError(`${name} must be below ${(1n << BigInt(width)).toLocaleString("en-US")}`);
        return [name, value];
      })));
    } catch (error) { setResult({ status: "error", message: (error as Error).message }); return; }
    controller.current?.abort();
    controller.current = new AbortController();
    setResult({ status: "loading" });
    try {
      const value = await evaluateLive(circuit.id, inputs, circuit.state.length ? (latched ? "0x01" : "0x00") : undefined, controller.current.signal);
      setResult({ status: "done", value });
    } catch (error) {
      if ((error as Error).name === "AbortError") return;
      setResult({ status: "error", message: `${(error as Error).message}. Nothing was changed; you can retry.` });
    }
  }

  return <li className="live-circuit" aria-labelledby={`circuit-${circuit.id}`}>
    <h3 id={`circuit-${circuit.id}`}>Circuit {circuit.id}: {circuit.name}</h3>
    <p>{circuit.summary}</p>
    {circuit.children.length > 0 && <p className="muted">Native REF children, in order: {circuit.children.join(", ")}</p>}
    <form onSubmit={(event) => { event.preventDefault(); void run(); }}>
      <fieldset>
        <legend>Inputs</legend>
        <div className="live-fields">
          {circuit.fields.map(([name, width]) => width === 1
            ? <label key={name} className="check"><input type="checkbox" checked={values[name] === "1"} onChange={(e) => setValues({ ...values, [name]: e.target.checked ? "1" : "0" })} /> {name}</label>
            : <label key={name}>{name}<span className="muted"> ({circuit.hints[name] ?? `${width}-bit`})</span>
              <input inputMode="numeric" value={values[name] ?? "0"} onChange={(e) => setValues({ ...values, [name]: e.target.value })} /></label>)}
          {circuit.state.length > 0 && <label className="check"><input type="checkbox" checked={latched} onChange={(e) => setLatched(e.target.checked)} /> prior state: {circuit.state[0]}</label>}
        </div>
      </fieldset>
      <button className="button" type="submit" disabled={result.status === "loading"}>{result.status === "loading" ? "Evaluating on mainnet…" : "Evaluate on X Layer mainnet"}</button>
    </form>
    <div aria-live="polite">
      {result.status === "error" && <p className="error" role="alert">{result.message}</p>}
      {result.status === "done" && <dl className="live-result">
        {unpackBits(result.value.output, circuit.outputs.length).map((bit, i) => <div key={circuit.outputs[i]}><dt>{circuit.outputs[i]}</dt><dd>{bit ? "true" : "false"}</dd></div>)}
        {result.value.nextState !== undefined && <div><dt>next {circuit.state[0]}</dt><dd>{unpackBits(result.value.nextState, 1)[0] ? "true" : "false"}</dd></div>}
        <div><dt>Evaluated at block</dt><dd>{Number(result.value.block).toLocaleString("en-US")}</dd></div>
        <div><dt>Encoded inputs</dt><dd><code>{result.value.inputs}</code></dd></div>
      </dl>}
    </div>
    {evidence && <a href={explorerTx(evidence.hash)} rel="noreferrer" target="_blank">Registration transaction, block {evidence.block.toLocaleString("en-US")}</a>}
  </li>;
}

export default function LiveCircuits() {
  return <ul className="judge-modules live-circuits">{liveCircuits.map((circuit) => <CircuitCard key={circuit.id} circuit={circuit} />)}</ul>;
}
