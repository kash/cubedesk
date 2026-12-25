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
		VStack(spacing: Spacing.xs) {
			ZStack {
				if isVisible {
					CubeView(stage: cube.stage)
						.grayscale(cube.isConnected ? 0 : 1)
						.opacity(cube.isConnected ? 1 : 0.3)
						.animation(Motion.smooth, value: cube.isConnected)
				}
			}
			.aspectRatio(1, contentMode: .fit)
			.frame(maxHeight: .infinity)
			.overlay { if !cube.isConnected { connect.fadesWhileTiming(model) } }
			status
				.frame(height: 32)
				.fadesWhileTiming(model)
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
	private var connect: some View {
		switch manager.phase {
		case .connecting:
			ProgressView().controlSize(.large)
		case .needsMACAddress, .needsSolvedConfirmation:
			openSheet("Finish connecting")
		default:
			openSheet("Connect")
		}
	}

	private func openSheet(_ title: String) -> some View {
		Button(title) { model.sheet = .connectCube }
			.buttonStyle(.secondary)
			.fixedSize()
	}

	@ViewBuilder
	private var status: some View {
		switch manager.phase {
		case .connected:
			Menu { actions } label: { connectedLabel }
				.buttonStyle(.plain)
		case .reconnecting:
			caption("Turn your cube to reconnect")
		case .connecting:
			caption("Connecting")
		case .needsMACAddress:
			caption("Your cube needs its MAC address")
		case .needsSolvedConfirmation:
			caption("Check that your cube is solved")
		default:
			caption(manager.error?.message ?? "No smart cube connected")
		}
	}

	private var connectedLabel: some View {
		HStack(spacing: Spacing.s) {
			Text(deviceName).lineLimit(1)
			if let level = manager.batteryLevel {
				HStack(spacing: 3) {
					Image(systemName: BatterySymbol.name(for: level))
					Text("\(level)%").monospacedDigit()
				}
				.foregroundStyle(level < 20 ? Palette.waiting : Palette.tertiaryText)
			}
			Image(systemName: "ellipsis").foregroundStyle(Palette.tertiaryText)
		}
		.font(.footnote.weight(.medium))
		.foregroundStyle(Palette.secondaryText)
		.padding(.horizontal, Spacing.m)
		.frame(minHeight: 32)
		.contentShape(.rect.inset(by: -6))
		.accessibilityElement(children: .combine)
		.accessibilityHint("Smart cube options")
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

	private func caption(_ text: String) -> some View {
		Text(text)
			.font(.footnote)
			.foregroundStyle(Palette.secondaryText)
			.lineLimit(2)
			.multilineTextAlignment(.center)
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
