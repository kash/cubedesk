#if DEBUG
import Foundation

extension SmartCubeManager {
	public convenience init(simulating cubes: [SimulatedSmartCube], defaults: UserDefaults = .standard) {
		self.init(central: SimulatedBluetoothCentral(cubes), defaults: defaults)
	}
}

extension SmartTimerManager {
	public convenience init(simulating timers: [SimulatedSmartTimer], defaults: UserDefaults = .standard) {
		self.init(central: SimulatedBluetoothCentral(timers), defaults: defaults)
	}
}
#endif
