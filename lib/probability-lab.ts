export type AlarmRates = { baseRate: number; sensitivity: number; falsePositiveRate: number };
export const defaultAlarmRates: AlarmRates = { baseRate: 1, sensitivity: 90, falsePositiveRate: 5 };

/** Expected frequencies, not rounded simulated observations. Rates are percentages. */
export function alarmModel(rates: AlarmRates, population = 10_000) {
  if (Object.values(rates).some(rate => !Number.isFinite(rate) || rate < 0 || rate > 100) || !Number.isFinite(population) || population <= 0) throw new RangeError("Use percentages from 0 to 100 and a positive population.");
  const failures = population * rates.baseRate / 100;
  const healthy = population - failures;
  const truePositives = failures * rates.sensitivity / 100;
  const falsePositives = healthy * rates.falsePositiveRate / 100;
  const alerts = truePositives + falsePositives;
  return {
    population, failures, healthy, truePositives, falsePositives,
    falseNegatives: failures - truePositives, trueNegatives: healthy - falsePositives,
    alerts, posterior: alerts > 0 ? truePositives / alerts : null,
  };
}

export function supportsProbabilityLab(topic: string, title: string) {
  return /probability/i.test(topic) && /bayes|base rates/i.test(title);
}
