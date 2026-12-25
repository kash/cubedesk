import CubeDeskSmartCube
import SwiftUI

struct ConnectCubeSheet: View {
	let cube: SmartCubeController
	@State private var stage = CubeStage()
	@Environment(\.dismiss) private var dismiss
	@Environment(\.verticalSizeClass) private var verticalSizeClass
	@Environment(\.accessibilityReduceMotion) private var reduceMotion

	private var manager: SmartCubeManager { cube.manager }

	var body: some View {
		ConnectSheet(title: "Smart cube") {
			hero
			content
		}
		.onAppear(perform: begin)
		.onDisappear(perform: end)
		.onChange(of: manager.phase) { phaseChanged() }
	}

	private var heroSize: CGFloat { verticalSizeClass == .compact ? 110 : 190 }

	private var hero: some View {
		CubeView(stage: stage)
			.frame(width: heroSize, height: heroSize)
			.frame(maxWidth: .infinity)
			.accessibilityHidden(true)
	}

	@ViewBuilder
	private var content: some View {
		if let problem = BluetoothProblem(manager.bluetoothAvailability) {
			BluetoothProblemView(problem: problem)
		} else {
			switch manager.phase {
			case .connected:
				ConnectMessage(title: "Connected", detail: manager.cube?.name)
			case .connecting:
				ConnectMessage(title: "Connecting", detail: "Keep your cube close to your iPhone", isBusy: true)
			case .needsMACAddress:
				MACAddressForm(
					submit: manager.submitMACAddress, retry: manager.retryMACAddress
				)
			case .needsSolvedConfirmation:
				ConnectMessage(title: "Is your cube solved?", detail: "This cube can't tell us, so solve it first")
				Button("It's solved") { manager.confirmSolved() }
					.buttonStyle(.primary)
			case .disconnected, .reconnecting:
				if let error = manager.error {
					ConnectMessage(title: "Couldn't connect", detail: error.message)
					Button("Try again") { manager.startScanning() }
						.buttonStyle(.primary)
				} else {
					DeviceSearch(
						devices: manager.discoveredCubes, prompt: "Turn any face to wake your cube",
						tips: [
							"Turn a face a few times to wake it up",
							"Hold it close to your iPhone",
							"Close other apps that may be connected to it",
						],
						connect: manager.connect
					)
				}
			}
		}
	}

	private func begin() {
		stage.isDrifting = !reduceMotion
		if manager.phase == .reconnecting { manager.disconnect(forget: false) }
		if manager.phase == .disconnected { manager.startScanning() }
		beckon()
	}

	private func end() {
		manager.stopScanning()
		switch manager.phase {
		case .connected: break
		case .connecting, .needsMACAddress, .needsSolvedConfirmation: manager.disconnect(forget: false)
		case .disconnected, .reconnecting: cube.reconnect()
		}
	}

	private func beckon() {
		guard !reduceMotion, manager.phase == .disconnected else { return }
		let turns = LayerTurn.sequence("R U R' U'", size: 3)
		let loop = Array(repeating: turns, count: 6).flatMap(\.self)
		stage.perform(loop, durations: loop.map { _ in 0.55 }) { beckon() }
	}

	private func phaseChanged() {
		switch manager.phase {
		case .connected:
			stage.finishTurns()
			stage.setSize(cube.stage.size, animated: false)
			stage.resetToSolved()
			if !reduceMotion { stage.aim(.resting, extraTurns: 1, response: 0.9) }
			Haptics.shared.succeed()
			Task {
				try? await Task.sleep(for: .seconds(1.1))
				if manager.phase == .connected { dismiss() }
			}
		case .needsSolvedConfirmation:
			_ = stage.dropPendingTurns()
			stage.resetToSolved()
		default:
			break
		}
	}
}
