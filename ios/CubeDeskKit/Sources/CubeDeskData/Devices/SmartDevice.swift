import Foundation

public struct SmartDevice: Identifiable, Hashable, Sendable {
	public var id: String
	public var name: String
	public var originalName: String
	public var deviceID: String
	public var createdAt: Date
	public var solveCount: Int

	public init(
		id: String = UUID().uuidString.lowercased(),
		name: String,
		originalName: String,
		deviceID: String,
		createdAt: Date = .now,
		solveCount: Int = 0
	) {
		self.id = id
		self.name = name
		self.originalName = originalName
		self.deviceID = deviceID
		self.createdAt = createdAt
		self.solveCount = solveCount
	}
}
