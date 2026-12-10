"use client";

import { useId, useState } from "react";
import { alarmModel, defaultAlarmRates, type AlarmRates } from "@/lib/probability-lab";

type RateName = keyof AlarmRates;
const fields: { name: RateName; label: string; explanation: string }[] = [
  { name: "baseRate", label: "Base rate", explanation: "Prior probability that a disk is failing." },
  { name: "sensitivity", label: "Sensitivity", explanation: "True-positive rate: how often the tool alerts on a failing disk." },
  { name: "falsePositiveRate", label: "False-positive rate", explanation: "How often the tool alerts on a healthy disk." },
];
const predictions = ["A real failure is more likely", "A false alarm is more likely", "Both are equally likely"];
const count = (value: number) => new Intl.NumberFormat("en", { maximumFractionDigits: 2 }).format(value);
const percent = (value: number) => `${(value * 100).toFixed(1)}%`;
const defaults = () => Object.fromEntries(Object.entries(defaultAlarmRates).map(([key, value]) => [key, String(value)])) as Record<RateName, string>;

export function ProbabilityLab() {
  const id = useId();
  const [inputs, setInputs] = useState(defaults);
  const [prediction, setPrediction] = useState<number | null>(null);
  const [revealed, setRevealed] = useState(false);
  const valid = (text: string) => text.trim() !== "" && Number.isFinite(Number(text)) && Number(text) >= 0 && Number(text) <= 100;
  const validInputs = Object.values(inputs).every(valid);
  const model = validInputs ? alarmModel({ baseRate: Number(inputs.baseRate), sensitivity: Number(inputs.sensitivity), falsePositiveRate: Number(inputs.falsePositiveRate) }) : null;
  const actual = model?.posterior == null ? null : Math.abs(model.posterior - 0.5) < 1e-10 ? 2 : model.posterior > 0.5 ? 0 : 1;
  return <section className="probability-lab" aria-labelledby={`${id}-title`}>
    <header><p className="lab-eyebrow">Interactive example</p><h2 id={`${id}-title`}>What does an alert tell you?</h2><p>Explore a fleet of 10,000 disks. Change the failure rate or the detector, then compare real failures with false alarms.</p></header>
    <div className="lab-controls">
      {fields.map(field => {
        const fieldId = `${id}-${field.name}`;
        const invalid = !valid(inputs[field.name]);
        return <div className="lab-parameter" key={field.name}>
          <div className="lab-parameter-heading"><label htmlFor={fieldId}>{field.label}</label><div className="lab-number"><input type="number" min="0" max="100" step="0.1" value={inputs[field.name]} aria-label={`${field.label} (%)`} aria-describedby={`${fieldId}-help`} aria-invalid={invalid} onChange={event => setInputs({ ...inputs, [field.name]: event.target.value })} /><span aria-hidden="true">%</span></div></div>
          <p id={`${fieldId}-help`}>{field.explanation}</p>
          <input id={fieldId} type="range" min="0" max="100" step="0.1" value={invalid ? 0 : inputs[field.name]} aria-describedby={`${fieldId}-help`} onChange={event => setInputs({ ...inputs, [field.name]: event.target.value })} />
        </div>;
      })}
    </div>
    {!validInputs ? <p role="alert">Enter a percentage from 0 to 100 for each input.</p> : null}
    {!revealed ? <form className="lab-prediction" onSubmit={event => { event.preventDefault(); if (validInputs && prediction !== null) setRevealed(true); }}>
      <fieldset><legend>Before revealing the numbers: if an alert fires, which is more likely?</legend>{predictions.map((text, index) => <label key={text}><input type="radio" name={`${id}-prediction`} checked={prediction === index} onChange={() => setPrediction(index)} />{text}</label>)}</fieldset>
      <button className="button-primary ui" type="submit" disabled={!validInputs || prediction === null}>Reveal result</button>
      <p className="lab-note">This prediction is practice and does not affect your assessment score.</p>
    </form> : model ? <div className="lab-results" aria-live="polite" aria-atomic="true">
      <h3>Among disks that trigger an alert</h3>
      {model.posterior === null ? <p>No alerts occur with these inputs. The probability of a failure given an alert is undefined because the conditioning event has probability zero.</p> : <>
        <p className="lab-conclusion"><strong>{percent(model.posterior)}</strong> are failing disks.</p>
        <svg className="lab-alert-bar" viewBox="0 0 100 12" role="img" aria-label={`${count(model.truePositives)} true alerts and ${count(model.falsePositives)} false alarms`}>
          <rect x="0" y="0" width={model.posterior * 100} height="12" fill="var(--ink)" />
          <rect x={model.posterior * 100} y="0" width={(1 - model.posterior) * 100} height="12" fill="var(--color-clay)" />
        </svg>
        <ul className="lab-legend"><li><span className="lab-swatch lab-swatch--true" />True alerts: {count(model.truePositives)}</li><li><span className="lab-swatch lab-swatch--false" />False alarms: {count(model.falsePositives)}</li></ul>
        <p>{prediction === actual ? "Your prediction matches these inputs." : actual === 0 ? "True alerts outnumber false alarms with these inputs. Compare both contributions to the alert total." : actual === 1 ? "False alarms outnumber true alerts with these inputs. Compare both contributions to the alert total." : "The two alert counts are equal with these inputs, giving a 50% probability."}</p>
        <p className="lab-formula">P(failure | alert) = true alerts / all alerts = {count(model.truePositives)} / {count(model.alerts)} = {percent(model.posterior)}.</p>
      </>}
      <div className="lab-table"><table><caption>Expected counts per 10,000 disks</caption><thead><tr><th scope="col">Actual state</th><th scope="col">Alert</th><th scope="col">No alert</th><th scope="col">Total</th></tr></thead><tbody><tr><th scope="row">Failing</th><td>{count(model.truePositives)}</td><td>{count(model.falseNegatives)}</td><td>{count(model.failures)}</td></tr><tr><th scope="row">Healthy</th><td>{count(model.falsePositives)}</td><td>{count(model.trueNegatives)}</td><td>{count(model.healthy)}</td></tr></tbody></table></div>
      <p className="lab-note">Counts are expectations and can be fractional. The model assumes the stated detection rates apply across this fleet. Adjust any input to see the result change immediately.</p>
    </div> : null}
    <button type="button" className="button-tertiary ui lab-reset" onClick={() => { setInputs(defaults()); setPrediction(null); setRevealed(false); }}>Reset example</button>
  </section>;
}
