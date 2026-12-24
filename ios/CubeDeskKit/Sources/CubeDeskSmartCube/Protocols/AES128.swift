import CommonCrypto

struct AES128: Sendable {
	private let key: [UInt8]

	init(key: [UInt8]) {
		precondition(key.count == kCCKeySizeAES128)
		self.key = key
	}

	func encryptBlock(_ block: [UInt8]) -> [UInt8] {
		crypt(block, operation: CCOperation(kCCEncrypt))
	}

	func decryptBlock(_ block: [UInt8]) -> [UInt8] {
		crypt(block, operation: CCOperation(kCCDecrypt))
	}

	private func crypt(_ block: [UInt8], operation: CCOperation) -> [UInt8] {
		precondition(block.count == kCCBlockSizeAES128)
		var output = [UInt8](repeating: 0, count: kCCBlockSizeAES128)
		var written = 0
		let status = CCCrypt(
			operation, CCAlgorithm(kCCAlgorithmAES), CCOptions(kCCOptionECBMode),
			key, key.count, nil,
			block, block.count,
			&output, output.count, &written
		)
		precondition(status == kCCSuccess && written == output.count)
		return output
	}
}
