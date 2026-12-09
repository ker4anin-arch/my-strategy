export type ReflectEntry = { title: string; text: string };
export type ReflectData = { opportunities: ReflectEntry[]; risks: ReflectEntry[]; directions: { title: string; items: string[] }[] };

export function parseEntries(text: string): ReflectEntry[] {
  const lines = text.split(/\n+/).map(line => line.replace(/^[\s•\-–—*\d.)]+/, '').trim()).filter(Boolean);
  const shaped: ReflectEntry[] = [];
  for (const line of lines) {
    const split = /^([^:—–]{3,150})[:—–]\s*(.+)$/.exec(line);
    if (split) shaped.push({ title: split[1].trim(), text: split[2].trim() });
    else if (shaped.length) shaped[shaped.length - 1].text += '\n' + line;
  }
  if (shaped.length >= 2) return shaped.slice(0, 3);
  const sentences = text.split(/(?<=[.!?])\s+/).map(sentence => sentence.trim()).filter(sentence => sentence.length > 15);
  const entries: ReflectEntry[] = [];
  for (let index = 0; index < sentences.length && entries.length < 3; index += 2) {
    const sentence = sentences[index].replace(/[.!?]+$/, '');
    entries.push({ title: sentence.slice(0, 90), text: [sentence.slice(90), sentences[index + 1]].filter(Boolean).join(' ') });
  }
  return entries;
}

function parseDirections(text: string) {
  const matches = [...text.matchAll(/(?:^|\n)\s*(Начать|Продолжить|Сократить)\s*:\s*/gi)];
  return matches.map((match, index) => ({
    title: match[1][0].toUpperCase() + match[1].slice(1).toLowerCase(),
    items: text.slice(match.index! + match[0].length, matches[index + 1]?.index ?? text.length)
      .split(/[;•]/).map(item => item.replace(/\s+/g, ' ').trim()).filter(Boolean).slice(0, 2),
  })).filter(direction => direction.items.length);
}

export function parseReflect(sections: { text: string }[]): ReflectData {
  return { opportunities: parseEntries(sections[0]?.text ?? ''), risks: parseEntries(sections[1]?.text ?? ''), directions: parseDirections(sections[2]?.text ?? '') };
}
