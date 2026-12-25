import CubeDeskCore
import Foundation

struct DeviceState: Codable, Sendable {
	var accountID: String?
	var lastAccount: Account?
	var settings = DeviceSettings()
}

@MainActor
final class DeviceStateStore {
	private(set) var value: DeviceState
	private let url: URL?
	private var lastSave: Task<Void, Never>?

	init(url: URL?) {
		self.url = url
		let data = url.flatMap { try? Data(contentsOf: $0) }
		value = data.flatMap { try? JSONDecoder().decode(DeviceState.self, from: $0) } ?? DeviceState()
	}

	func update(_ change: (inout DeviceState) -> Void) {
		change(&value)
		guard let url else { return }
		let value = value
		let previous = lastSave
		lastSave = Task.detached(priority: .utility) {
			await previous?.value
			try? JSONEncoder().encode(value).write(to: url, options: .atomic)
		}
	}

	func flush() async {
		await lastSave?.value
	}
}
