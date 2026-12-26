struct BitReader {
	let bytes: [UInt8]

	func bits(_ start: Int, _ length: Int) -> Int {
		var value = 0
		for index in start..<(start + length) {
			let byte = index >> 3 < bytes.count ? Int(bytes[index >> 3]) : 0
			value = value << 1 | (byte >> (7 - (index & 7))) & 1
		}
		return value
	}

	func littleEndian(_ start: Int, byteCount: Int) -> Int {
		(0..<byteCount).reduce(0) { $0 | bits(start + $1 * 8, 8) << ($1 * 8) }
	}
}
