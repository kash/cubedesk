import Foundation

public struct DiscoveredDevice: Identifiable, Hashable, Sendable {
	public let id: UUID
	public let name: String
	public let brand: String
	public internal(set) var signalStrength: Int
}
