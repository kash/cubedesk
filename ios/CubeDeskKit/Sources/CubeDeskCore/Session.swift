import Foundation

public struct Session: Identifiable, Hashable, Sendable {
	public var id: String
	public var name: String
	public var order: Int
	public var createdAt: Date

	public init(
		id: String = UUID().uuidString.lowercased(),
		name: String,
		order: Int = 0,
		createdAt: Date = .now
	) {
		self.id = id
		self.name = name
		self.order = order
		self.createdAt = createdAt
	}
}
