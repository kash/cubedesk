// Protocol details from csTimer (GPL-3.0) by cs0x7f and qiyi_smartcube_protocol by Flying-Toast
struct QiYiCipher: MessageCipher {
	private let aes = AES128(key: [
		0x57, 0xB1, 0xF9, 0xAB, 0xCD, 0x5A, 0xE8, 0xA7,
		0x9C, 0xB9, 0x8C, 0xE7, 0x57, 0x8C, 0x51, 0x08,
	])

	func encrypt(_ data: [UInt8]) -> [UInt8] {
		let padded = [UInt8](padding: data, to: (data.count + 15) / 16 * 16)
		return blocks(of: padded).flatMap(aes.encryptBlock)
	}

	func decrypt(_ data: [UInt8]) -> [UInt8] {
		blocks(of: data).flatMap(aes.decryptBlock)
	}

	private func blocks(of data: [UInt8]) -> [[UInt8]] {
		(0..<(data.count / 16)).map { Array(data[($0 * 16)..<($0 * 16 + 16)]) }
	}
}
