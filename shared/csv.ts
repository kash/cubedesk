// RFC 4180 records, including quoted newlines. Row numbers are logical CSV records.
export function parseCsvRecords(text: string, maxRecords: number): string[][] {
	text = text.replace(/^\uFEFF/, '');
	const records: string[][] = [];
	let row: string[] = [],
		field = '',
		quoted = false,
		closed = false;
	function endRow() {
		row.push(field);
		if (row.length > 1 || row[0] !== '') records.push(row);
		if (records.length > maxRecords + 1)
			throw new Error(`CSV has more than ${maxRecords.toLocaleString('en-US')} records`);
		row = [];
		field = '';
		closed = false;
	}
	for (let i = 0; i < text.length; i++) {
		const char = text[i];
		if (quoted) {
			if (char === '"') {
				if (text[i + 1] === '"') {
					field += '"';
					i++;
				} else {
					quoted = false;
					closed = true;
				}
			} else {
				field += char;
			}
		} else if (char === ',') {
			row.push(field);
			field = '';
			closed = false;
		} else if (char === '\r' || char === '\n') {
			if (char === '\r' && text[i + 1] === '\n') i++;
			endRow();
		} else if (char === '"' && !field && !closed) {
			quoted = true;
		} else {
			if (closed || char === '"')
				throw new Error(`Malformed quoting in CSV record ${records.length + 1}`);
			field += char;
		}
	}
	if (quoted) throw new Error('Unterminated quoted CSV field');
	if (field || row.length || closed) endRow();
	return records;
}
