"use client";

/** Native labels and radios shared by lesson practice and chapter assessments. */
export function QuestionChoices({ name, options, selected, disabled, onChange }: {
  name: string; options: string[]; selected: string | undefined; disabled?: boolean; onChange: (option: string, index: number) => void;
}) {
  return <div className="question-choices">{options.map((option, index) => <label className="assessment-option" key={`${index}:${option}`}>
    <input type="radio" name={name} disabled={disabled} checked={selected === option} onChange={() => onChange(option, index)} />
    <span className="assessment-text">{option === "I'm not sure" ? option : `${String.fromCharCode(65 + index)}. ${option}`}</span>
  </label>)}</div>;
}
