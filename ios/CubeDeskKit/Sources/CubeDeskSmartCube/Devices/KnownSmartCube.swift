public struct KnownSmartCube: Hashable, Sendable {
	public let name: String
	public let deviceID: String

	public init(name: String, deviceID: String) {
		self.name = name
		self.deviceID = deviceID
	}
}
