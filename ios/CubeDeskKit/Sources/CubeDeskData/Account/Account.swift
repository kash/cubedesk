import Foundation

public struct Account: Identifiable, Hashable, Sendable, Codable {
	private static let storage = URL(string: "https://cdn.cubedesk.io")!

	public let id: String
	public var username: String
	public var email: String
	public var avatarPath: String?

	public init(id: String, username: String, email: String, avatarPath: String? = nil) {
		self.id = id
		self.username = username
		self.email = email
		self.avatarPath = avatarPath
	}

	init(_ user: RemoteUser) {
		self.init(
			id: user.id, username: user.username ?? "", email: user.email, avatarPath: user.profile?.pfp_image?.storage_path
		)
	}

	public var avatarURL: URL? {
		guard let avatarPath, !avatarPath.isEmpty else { return nil }
		return Self.storage.appending(path: avatarPath)
	}
}
