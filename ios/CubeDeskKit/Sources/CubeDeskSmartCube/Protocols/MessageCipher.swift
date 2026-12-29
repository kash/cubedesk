protocol MessageCipher: Sendable {
	func encrypt(_ data: [UInt8]) -> [UInt8]
	func decrypt(_ data: [UInt8]) -> [UInt8]
}

struct EncryptionKey: Sendable {
	let key: [UInt8]
	let iv: [UInt8]
}
