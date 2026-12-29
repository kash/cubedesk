import CubeDeskCore
import CubeDeskData
import SwiftUI

struct DevicesScreen: View {
	@Environment(AppModel.self) private var model
	@Environment(\.dismiss) private var dismiss
	@State private var deviceToRename: SmartDevice?
	@State private var deviceToRemove: SmartDevice?
	@State private var name = ""

	private var store: SmartDeviceStore { model.environment.smartDevices }

	var body: some View {
		SettingsPage("Smart cubes and timers", subtitle: isEmpty ? "Choose one as your input, then connect it on the timer." : nil) {
			if isEmpty {
				Button("Go to the timer", action: goToTimer).buttonStyle(.secondary)
			} else {
				SettingsGroup {
					ForEach(store.devices) { device in
						DeviceRow(
							name: device.name, detail: details(device), isConnected: isConnected(device),
							rename: {
								name = device.name
								deviceToRename = device
							},
							remove: { deviceToRemove = device }
						)
					}
					if let timer = model.smartTimers.timerName {
						DeviceRow(
							name: timer, detail: "Smart timer", isConnected: true, rename: nil,
							remove: { model.smartTimers.disconnect() }
						)
					}
				}
			}
		}
		.animation(Motion.snappy, value: store.devices)
		.alert("Rename", isPresented: $deviceToRename.isPresent(), presenting: deviceToRename) { device in
			TextField("Name", text: $name)
			Button("Save") { store.rename(device.id, to: name) }
			Button("Cancel", role: .cancel) {}
		}
		.alert(
			"Remove \(deviceToRemove?.name ?? "")?", isPresented: $deviceToRemove.isPresent(), presenting: deviceToRemove
		) { device in
			Button("Remove", role: .destructive) { remove(device) }
			Button("Cancel", role: .cancel) {}
		} message: { _ in
			Text("Your solves stay. You can connect it again any time.")
		}
	}

	private var isEmpty: Bool { store.devices.isEmpty && model.smartTimers.timerName == nil }

	private func goToTimer() {
		dismiss()
		model.tab = .timer
	}

	private func details(_ device: SmartDevice) -> String {
		let added = "Added \(DateText.numeric(device.createdAt))"
		return device.solveCount == 0 ? added : "\(CountText.solves(device.solveCount)), \(added.lowercased())"
	}

	private func isConnected(_ device: SmartDevice) -> Bool {
		model.smartCubes.phase == .connected && model.smartCubes.cube?.deviceID == device.deviceID
	}

	private func remove(_ device: SmartDevice) {
		model.smartCubes.forget(deviceID: device.deviceID)
		store.delete(device.id)
	}
}
