import CubeDeskSmartCube
import simd
import SwiftUI

struct SmartCubePanel: View {
	let model: TimerModel
	@State private var isVisible = false
	@State private var isRenaming = false
	@State private var name = ""

	private var cube: SmartCubeController { model.cube }
	private var manager: SmartCubeManager { model.cube.manager }

	var body: some View {
		DevicePanelLayout {
			ZStack {
				if isVisible {
					CubeView(stage: cube.stage)
						.grayscale(cube.isConnected ? 0 : 1)
						.opacity(cube.isConnected ? 1 : 0.4)
						.animation(Motion.smooth, value: cube.isConnected)
				}
			}
			.aspectRatio(1, contentMode: .fit)
			.frame(maxHeight: .infinity)
		} status: {
			status.fadesWhileTiming(model)
		}
		.onAppear { isVisible = true }
		.onDisappear { isVisible = false }
		.onChange(of: manager.orientation) { follow(manager.orientation) }
		.alert("Rename smart cube", isPresented: $isRenaming) {
			TextField("Name", text: $name)
			Button("Cancel", role: .cancel) {}
			Button("Save") { if let id = cube.deviceID { model.app.environment.smartDevices.rename(id, to: name) } }
		}
	}

	@ViewBuilder
	private var status: some View {
		switch manager.phase {
		case .connected:
			Menu { actions } label: {
				DeviceMenuLabel(name: deviceName) { if let level = manager.batteryLevel { battery(level) } }
			}
			.buttonStyle(PressFadeStyle())
			.accessibilityHint("Smart cube options")
		case .connecting:
			DeviceStatus(text: "Connecting")
		case .reconnecting:
			DeviceStatus(text: "Turn your cube to reconnect", actionTitle: "Connect", action: openSheet)
		case .needsMACAddress:
			DeviceStatus(text: "Your cube needs its MAC address", actionTitle: "Finish", action: openSheet)
		case .needsSolvedConfirmation:
			DeviceStatus(text: "Check that your cube is solved", actionTitle: "Finish", action: openSheet)
		case .disconnected:
			DeviceStatus(text: manager.error?.message ?? "No smart cube connected", actionTitle: "Connect", action: openSheet)
		}
	}

	private func openSheet() {
		model.sheet = .connectCube
	}

	private func battery(_ level: Int) -> some View {
		HStack(spacing: 4) {
			Image(systemName: BatterySymbol.name(for: level))
			Text("\(level)%").monospacedDigit()
		}
		.foregroundStyle(level < 20 ? Palette.waiting : Palette.tertiaryText)
		.accessibilityElement()
		.accessibilityLabel("Battery \(level)%")
	}

	@ViewBuilder
	private var actions: some View {
		Button("Mark as solved", systemImage: "checkmark.seal", action: manager.markSolved)
		if manager.hasGyroscope {
			Button("Reset orientation", systemImage: "gyroscope", action: manager.resetOrientation)
		}
		Button("Rename", systemImage: "pencil") {
			name = deviceName
			isRenaming = true
		}
		Button("Manage smart cubes", systemImage: "slider.horizontal.3") { model.sheet = .manageCubes }
		Divider()
		Button("Forget this cube", systemImage: "xmark.circle", role: .destructive) { manager.disconnect() }
	}

	private var deviceName: String {
		cube.deviceID.flatMap { model.app.environment.smartDevices.device(id: $0)?.name } ?? manager.cube?.name ?? "Smart cube"
	}

	private func follow(_ orientation: simd_quatd?) {
		cube.stage.follow(orientation.map { simd_quatf(vector: simd_float4($0.vector)) })
	}
}

enum BatterySymbol {
	static func name(for level: Int) -> String {
		switch level {
		case ..<13: "battery.0percent"
		case ..<38: "battery.25percent"
		case ..<63: "battery.50percent"
		case ..<88: "battery.75percent"
		default: "battery.100percent"
		}
	}
}
