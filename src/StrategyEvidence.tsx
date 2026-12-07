export type StrategyCitation = {
  id: string;
  section: string;
  page: number | null;
  quote: string;
  title: string;
  url: string;
  version: string;
  checksum: string;
};

export type StrategySection = { title: string; text: string; citations: StrategyCitation[] };

export function evidenceLabel(citation: StrategyCitation) {
  return citation.section + (citation.page ? ' · стр. ' + citation.page : '');
}

export function StrategyEvidence({ citations }: { citations: StrategyCitation[] }) {
  if (!citations.length) return null;
  return <details className="evidence-disclosure"><summary>Источники · {citations.length}</summary><ul className="strategy-evidence">
    {citations.map(citation => <li key={citation.id + citation.quote}>
      <a href={citation.url} target="_blank" rel="noreferrer">{evidenceLabel(citation)}</a>
      <blockquote>{citation.quote}</blockquote>
    </li>)}
  </ul></details>;
}
