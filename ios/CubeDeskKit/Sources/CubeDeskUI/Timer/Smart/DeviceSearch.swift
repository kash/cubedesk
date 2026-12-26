import CubeDeskSmartCube
import SwiftUI

struct DeviceSearch: View {
	private static let patience: Duration = .seconds(9)

	let devices: [DiscoveredDevice]
	let title: String
	let detail: String
	let tips: [String]
	let connect: (DiscoveredDevice) -> Void
	@State private var showsTips = false

	var body: some View {
		VStack(spacing: Spacing.xl) {
			if devices.isEmpty {
				if showsTips { stillLooking } else { looking }
			} else if devices.count == 1, let device = devices.first {
				ConnectMessage(title: device.name, detail: "Found your \(device.brand) nearby.")
				Button("Connect") { connect(device) }.buttonStyle(.primary)
			} else {
				ConnectMessage(title: "Which one is yours?")
				list
			}
		}
		.animation(Motion.fade, value: devices.map(\.id))
		.animation(Motion.fade, value: showsTips)
		.task(id: devices.isEmpty) {
			guard devices.isEmpty else { return }
			try? await Task.sleep(for: Self.patience)
			if !Task.isCancelled { showsTips = true }
		}
	}

	private var looking: some View {
		VStack(spacing: Spacing.xl) {
			ConnectMessage(title: title, detail: detail)
			ProgressView().accessibilityLabel("Searching")
		}
		.transition(.opacity)
	}

	private var stillLooking: some View {
		VStack(spacing: Spacing.xl) {
			ConnectMessage(title: "Nothing yet", detail: "Still looking. A few things that help:")
			VStack(alignment: .leading, spacing: 0) {
				ForEach(tips, id: \.self) { tip in
					if tip != tips.first { Hairline() }
					Text(tip)
						.font(.subheadline)
						.foregroundStyle(Palette.text)
						.padding(.vertical, Spacing.m)
				}
			}
			.padding(.horizontal, Spacing.l)
			.frame(maxWidth: .infinity, alignment: .leading)
			.panel()
		}
		.transition(.opacity)
	}

	private var list: some View {
		VStack(spacing: 0) {
			ForEach(devices) { device in
				if device.id != devices.first?.id { Hairline() }
				Button { connect(device) } label: { DeviceSearchRow(device: device) }
					.buttonStyle(PressFadeStyle())
			}
		}
		.padding(.horizontal, Spacing.l)
		.panel()
		.transition(.opacity)
	}
}

private struct DeviceSearchRow: View {
	let device: DiscoveredDevice

	var body: some View {
		HStack(spacing: Spacing.m) {
			VStack(alignment: .leading, spacing: 2) {
				Text(device.name).font(.system(.callout, weight: .medium)).foregroundStyle(Palette.text)
				Text(device.brand).font(.footnote).foregroundStyle(Palette.secondaryText)
			}
			Spacer(minLength: 0)
			Image(systemName: "cellularbars", variableValue: strength)
				.font(.system(size: 15, weight: .medium))
				.foregroundStyle(Palette.secondaryText)
				.accessibilityLabel(strength > 0.6 ? "Strong signal" : "Weak signal")
		}
		.padding(.vertical, Spacing.m)
		.frame(minHeight: 58)
		.contentShape(.rect)
		.accessibilityElement(children: .combine)
	}

	private var strength: Double {
		min(max(Double(device.signalStrength + 95) / 45, 0.2), 1)
	}
}
