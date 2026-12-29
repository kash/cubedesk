extension [UInt8] {
	init(padding bytes: [UInt8], to length: Int) {
		self = bytes + [UInt8](repeating: 0, count: Swift.max(0, length - bytes.count))
	}

	func nibble(_ index: Int) -> Int {
		Int(self[index >> 1] >> (index % 2 == 0 ? 0 : 4)) & 0xF
	}

	func bigEndian32(at offset: Int) -> UInt32 {
		self[offset..<(offset + 4)].reduce(0) { $0 << 8 | UInt32($1) }
	}
}
