// CSV for admin exports. Names and references come from users, so a cell that
// a spreadsheet would read as a formula (=, +, -, @, tab, CR) is prefixed with
// a quote to keep it as text.

const FORMULA_START = /^[=+\-@\t\r]/;

const escapeCell = (value: unknown) => {
	if (value === null || value === undefined) return '';
	let text = String(value);
	if (typeof value === 'string' && FORMULA_START.test(text)) text = `'${text}`;
	return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

export const toCsv = (header: string[], rows: unknown[][]) =>
	[header, ...rows].map((row) => row.map(escapeCell).join(',')).join('\r\n');

export const downloadCsv = (filename: string, csv: string) => {
	// The BOM makes Excel read ₦ and accented names as UTF-8.
	const url = URL.createObjectURL(new Blob(['﻿', csv], { type: 'text/csv;charset=utf-8' }));
	const link = document.createElement('a');
	link.href = url;
	link.download = filename;
	document.body.appendChild(link);
	link.click();
	link.remove();
	URL.revokeObjectURL(url);
};
