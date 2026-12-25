import Foundation
import Security
import Synchronization

public protocol SessionTokenStore: Sendable {
	func token(for userID: String) -> String?
	func save(_ token: String?, for userID: String) throws
	func removeAll()
}

public struct KeychainError: Error {
	public let status: OSStatus
}

public struct KeychainTokenStore: SessionTokenStore {
	private let service: String

	public init(service: String = "io.cubedesk.session") {
		self.service = service
	}

	public func token(for userID: String) -> String? {
		var query = item(for: userID)
		query[kSecReturnData] = true
		query[kSecMatchLimit] = kSecMatchLimitOne
		var result: CFTypeRef?
		guard SecItemCopyMatching(query as CFDictionary, &result) == errSecSuccess,
			let data = result as? Data
		else { return nil }
		return String(data: data, encoding: .utf8)
	}

	public func save(_ token: String?, for userID: String) throws {
		let query = item(for: userID)
		guard let token else {
			SecItemDelete(query as CFDictionary)
			return
		}

		let values: [CFString: Any] = [
			kSecValueData: Data(token.utf8),
			kSecAttrAccessible: kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly,
		]
		var status = SecItemUpdate(query as CFDictionary, values as CFDictionary)
		if status == errSecItemNotFound {
			status = SecItemAdd(query.merging(values) { $1 } as CFDictionary, nil)
		}
		guard status == errSecSuccess else { throw KeychainError(status: status) }
	}

	public func removeAll() {
		SecItemDelete([kSecClass: kSecClassGenericPassword, kSecAttrService: service] as [CFString: Any] as CFDictionary)
	}

	private func item(for userID: String) -> [CFString: Any] {
		[
			kSecClass: kSecClassGenericPassword,
			kSecAttrService: service,
			kSecAttrAccount: userID,
		]
	}
}

public final class MemoryTokenStore: SessionTokenStore {
	private let tokens = Mutex<[String: String]>([:])

	public init() {}

	public func token(for userID: String) -> String? {
		tokens.withLock { $0[userID] }
	}

	public func save(_ token: String?, for userID: String) {
		tokens.withLock { $0[userID] = token }
	}

	public func removeAll() {
		tokens.withLock { $0 = [:] }
	}
}
