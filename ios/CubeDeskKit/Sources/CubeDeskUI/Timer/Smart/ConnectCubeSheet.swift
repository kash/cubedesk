import CubeDeskSmartCube
import SwiftUI

struct ConnectCubeSheet: View {
	let cube: SmartCubeController
	@State private var stage: CubeStage?
	@State private var isBeckoning = true
	@Environment(\.dismiss) private var dismiss
	@Environment(\.verticalSizeClass) private var verticalSizeClass
	@Environment(\.accessibilityReduceMotion) private var reduceMotion

	private var manager: SmartCubeManager { cube.manager }

	var body: some View {
		let size: CGFloat = verticalSizeClass == .compact ? 170 : 200
		ConnectSheet {
			ZStack {
				if let stage { CubeView(stage: stage) }
			}
			.frame(width: size, height: size)
			.overlay(alignment: .bottomTrailing) { if let stage { CubeResetButton(orbit: stage.orbitState) } }
		} content: {
			content
		}
		.onAppear(perform: begin)
		.onDisappear(perform: end)
		.onChange(of: manager.phase) { phaseChanged() }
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
				ConnectMessage(title: "Connecting", detail: "Keep your cube close to your iPhone.")
			case .needsMACAddress:
				MACAddressForm(submit: manager.submitMACAddress, retry: manager.retryMACAddress)
			case .needsSolvedConfirmation:
				ConnectMessage(title: "Solve your cube", detail: "This one can't tell us where its pieces are, so it has to start solved.")
				Button("It's solved") { manager.confirmSolved() }.buttonStyle(.primary)
			case .disconnected, .reconnecting:
				if let error = manager.error {
					ConnectMessage(title: "Couldn't connect", detail: error.message)
					Button("Try again") { manager.startScanning() }.buttonStyle(.primary)
				} else {
					DeviceSearch(
						devices: manager.discoveredCubes, title: "Turn any face", detail: "That wakes your cube, and it shows up here.",
						tips: [
							"Turn a face a few more times", "Hold the cube close to your iPhone",
							"Close other apps that may be connected to it",
						],
						connect: cube.connect
					)
				}
			}
		}
	}

	private func begin() {
		isBeckoning = true
		let stage = stage ?? CubeStage()
		self.stage = stage
		stage.isDrifting = !reduceMotion
		if manager.phase == .reconnecting { manager.disconnect(forget: false) }
		if manager.phase == .disconnected { manager.startScanning() }
		beckon()
	}

	private func end() {
		isBeckoning = false
		_ = stage?.dropPendingTurns()
		stage?.finishTurns()
		stage?.isDrifting = false
		manager.stopScanning()
		switch manager.phase {
		case .connected: break
		case .connecting, .needsMACAddress, .needsSolvedConfirmation: manager.disconnect(forget: false)
		case .disconnected, .reconnecting: cube.reconnect()
		}
	}

	private func beckon() {
		guard isBeckoning, !reduceMotion, manager.phase == .disconnected else { return }
		let turns = LayerTurn.sequence("R U R' U'", size: 3)
		let loop = Array(repeating: turns, count: 6).flatMap(\.self)
		stage?.perform(loop, durations: loop.map { _ in 0.55 }) { beckon() }
	}

	private func phaseChanged() {
		switch manager.phase {
		case .connected:
			stage?.finishTurns()
			stage?.setSize(cube.stage.size, animated: false)
			stage?.resetToSolved()
			if !reduceMotion { stage?.aim(.resting, extraTurns: 1, response: 0.9) }
			Haptics.shared.succeed()
			Task {
				try? await Task.sleep(for: .seconds(1.1))
				if manager.phase == .connected { dismiss() }
			}
		case .needsSolvedConfirmation:
			_ = stage?.dropPendingTurns()
			stage?.resetToSolved()
		default:
			break
		}
	}
}
