import readWorkbook from 'read-excel-file/browser';

export type ContextKind = 'text' | 'table';
export type ContextDocument = { id: string; name: string; kind: ContextKind; content: string; summary: string };
export const maxFiles = 6;
export const maxContent = 8000;
const maxBytes = 2 * 1024 * 1024;

function checkWorkbook(buffer: ArrayBuffer) {
  const zip = new DataView(buffer);
  const firstPossibleEnd = Math.max(0, buffer.byteLength - 65557);
  for (let end = buffer.byteLength - 22; end >= firstPossibleEnd; end--) {
    if (zip.getUint32(end, true) !== 0x06054b50 || end + 22 + zip.getUint16(end + 20, true) !== buffer.byteLength) continue;
    const count = zip.getUint16(end + 10, true);
    let offset = zip.getUint32(end + 16, true);
    let unpacked = 0;
    for (let index = 0; index < count; index++) {
      if (count > 300 || offset + 46 > end || zip.getUint32(offset, true) !== 0x02014b50) throw new Error('Не удалось прочитать книгу Excel.');
      unpacked += zip.getUint32(offset + 24, true);
      if (unpacked > 12 * 1024 * 1024) throw new Error('Книга Excel слишком большая. Раздели её на несколько файлов.');
      offset += 46 + zip.getUint16(offset + 28, true) + zip.getUint16(offset + 30, true) + zip.getUint16(offset + 32, true);
    }
    return;
  }
  throw new Error('Файл не распознан как книга Excel.');
}

export async function readContextFile(file: File): Promise<Omit<ContextDocument, 'id'>> {
  if (file.size > maxBytes) throw new Error('Файл больше 2 МБ. Раздели его на несколько файлов.');
  const extension = file.name.split('.').at(-1)?.toLowerCase();
  if (extension !== 'xlsx' && extension !== 'txt' && extension !== 'csv') {
    throw new Error('Выбери файл TXT, CSV или Excel в формате XLSX.');
  }
  const bytes = await file.arrayBuffer();
  let content: string;
  let summary: string;
  if (extension === 'xlsx') {
    checkWorkbook(bytes);
    const sheets = await readWorkbook(bytes).catch(() => { throw new Error('Не удалось прочитать книгу Excel. Проверь файл и загрузи его ещё раз.'); });
    const blocks: string[] = [];
    let length = 0;
    let rows = 0;
    for (const sheet of sheets) {
      const lines: string[] = [];
      const heading = 'Лист: ' + sheet.sheet;
      length += heading.length + 2;
      for (const row of sheet.data) {
        if (!row.some(value => value !== null && value !== '')) continue;
        const line = JSON.stringify(row.map(value => value instanceof Date ? value.toISOString() : value));
        length += line.length + 1;
        if (length > maxContent) throw new Error('В таблице больше 8 000 символов. Раздели её на несколько файлов.');
        lines.push(line);
        rows++;
      }
      if (lines.length) blocks.push(heading + '\n' + lines.join('\n'));
    }
    content = blocks.join('\n\n');
    summary = 'Листов с данными: ' + blocks.length + ' · Строк: ' + rows;
  } else {
    const prefix = new Uint8Array(bytes, 0, Math.min(2, bytes.byteLength));
    const encoding = prefix[0] === 255 && prefix[1] === 254 ? 'utf-16le'
      : prefix[0] === 254 && prefix[1] === 255 ? 'utf-16be' : 'utf-8';
    try {
      content = new TextDecoder(encoding, { fatal: true }).decode(bytes).replace(/\r\n?/g, '\n').trim();
    } catch {
      throw new Error('Не удалось прочитать текст. Сохрани файл в кодировке UTF-8.');
    }
    if (content.includes('\0')) throw new Error('В файле найдены двоичные данные. Сохрани его как TXT, CSV или XLSX.');
    summary = extension === 'csv' ? 'Таблица CSV' : 'Текст · Символов: ' + content.length.toLocaleString('ru-RU');
  }
  if (!content.trim()) throw new Error('Файл пуст. Выбери файл с данными.');
  if (content.length > maxContent) throw new Error('В файле больше 8 000 символов. Раздели его на несколько файлов.');
  return { name: file.name, kind: extension === 'txt' ? 'text' : 'table', summary, content };
}
