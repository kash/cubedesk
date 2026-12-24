import Foundation

public struct Account: Identifiable, Hashable, Sendable, Codable {
	public let id: String
	public var username: String
	public var email: String

	public init(id: String, username: String, email: String) {
		self.id = id
		self.username = username
		self.email = email
	}

	init(_ user: RemoteUser) {
		self.init(id: user.id, username: user.username ?? "", email: user.email)
	}
}
