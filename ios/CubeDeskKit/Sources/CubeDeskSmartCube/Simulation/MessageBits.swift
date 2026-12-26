#if DEBUG
struct MessageBits {
	private(set) var bytes: [UInt8]

	init(length: Int, head: [UInt8]) {
		bytes = [UInt8](padding: head, to: length)
	}

	mutating func set(_ start: Int, _ length: Int, _ value: Int) {
		for offset in 0..<length where value >> (length - 1 - offset) & 1 == 1 {
			bytes[(start + offset) >> 3] |= 0x80 >> UInt8((start + offset) & 7)
		}
	}
}
#endif
