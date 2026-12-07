import type { PlanStep } from './planFromContext';
import type { StrategySection } from './StrategyEvidence';

// Sources remain available in the answer; saved drafts contain the actual result.
export function sectionLines(sections: readonly StrategySection[]) {
  return sections.map(section => `${section.title}\n${section.text}`);
}

export function planLines(steps: readonly PlanStep[]) {
  return steps.map(step => `${step.days} дней · ${step.detail}`);
}
