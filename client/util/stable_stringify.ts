export function stableStringify(value: unknown): string | undefined {
	if (value && typeof (value as {toJSON?: unknown}).toJSON === 'function') {
		value = (value as {toJSON: () => unknown}).toJSON();
	}

	if (typeof value !== 'object' || value === null) {
		return JSON.stringify(value);
	}

	if (Array.isArray(value)) {
		return `[${value.map((item) => stableStringify(item) ?? 'null').join(',')}]`;
	}

	const record = value as Record<string, unknown>;
	const entries = Object.keys(record)
		.sort()
		.flatMap((key) => {
			const str = stableStringify(record[key]);
			return str === undefined ? [] : [`${JSON.stringify(key)}:${str}`];
		});

	return `{${entries.join(',')}}`;
}
