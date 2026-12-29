// Adapted from gan-web-bluetooth (MIT) by Andy Fedotov
struct SaltedCipher: MessageCipher {
	private let aes: AES128
	private let iv: [UInt8]

	init(_ encryptionKey: EncryptionKey, address: MACAddress) {
		var key = encryptionKey.key
		var iv = encryptionKey.iv
		for (index, salt) in address.bytes.reversed().enumerated() {
			key[index] = UInt8((Int(key[index]) + Int(salt)) % 0xFF)
			iv[index] = UInt8((Int(iv[index]) + Int(salt)) % 0xFF)
		}
		aes = AES128(key: key)
		self.iv = iv
	}

	init?(ganGen1Key: [UInt8], systemID: [UInt8]) {
		guard ganGen1Key.count == 16, systemID.count >= 6 else { return nil }
		var key = ganGen1Key
		for (index, byte) in systemID.prefix(6).reversed().enumerated() {
			key[index] &+= byte
		}
		aes = AES128(key: key)
		iv = [UInt8](repeating: 0, count: 16)
	}

	func encrypt(_ data: [UInt8]) -> [UInt8] {
		guard data.count >= 16 else { return data }
		var result = data
		encryptChunk(&result, at: 0)
		if result.count > 16 { encryptChunk(&result, at: result.count - 16) }
		return result
	}

	func decrypt(_ data: [UInt8]) -> [UInt8] {
		guard data.count >= 16 else { return data }
		var result = data
		if result.count > 16 { decryptChunk(&result, at: result.count - 16) }
		decryptChunk(&result, at: 0)
		return result
	}

	private func encryptChunk(_ data: inout [UInt8], at offset: Int) {
		let range = offset..<(offset + 16)
		data.replaceSubrange(range, with: aes.encryptBlock(zip(data[range], iv).map { $0 ^ $1 }))
	}

	private func decryptChunk(_ data: inout [UInt8], at offset: Int) {
		let range = offset..<(offset + 16)
		data.replaceSubrange(range, with: zip(aes.decryptBlock(Array(data[range])), iv).map { $0 ^ $1 })
	}
}
