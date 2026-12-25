import CubeDeskSmartCube
import SwiftUI

struct DeviceSearch: View {
	private static let patience: Duration = .seconds(9)

	let devices: [DiscoveredDevice]
	let prompt: String
	let tips: [String]
	let connect: (DiscoveredDevice) -> Void
	@State private var showsTips = false

	var body: some View {
		VStack(spacing: Spacing.l) {
			if devices.isEmpty {
				ConnectMessage(title: showsTips ? "Nothing found yet" : "Searching", detail: showsTips ? nil : prompt, isBusy: true)
				if showsTips { tipList }
			} else {
				ConnectMessage(title: devices.count == 1 ? "Found it" : "Pick yours")
				VStack(spacing: 0) {
					ForEach(devices) { device in
						Button { connect(device) } label: { DeviceSearchRow(device: device) }
							.buttonStyle(.plain)
						if device.id != devices.last?.id { Divider().padding(.leading, Spacing.l) }
					}
				}
				.background(Palette.raised, in: .rect(cornerRadius: Radius.card, style: .continuous))
				.transition(.settle)
			}
		}
		.animation(Motion.smooth, value: devices.map(\.id))
		.animation(Motion.smooth, value: showsTips)
		.task(id: devices.isEmpty) {
			guard devices.isEmpty else { return }
			try? await Task.sleep(for: Self.patience)
			if !Task.isCancelled { showsTips = true }
		}
	}

	private var tipList: some View {
		VStack(alignment: .leading, spacing: Spacing.m) {
			ForEach(Array(tips.enumerated()), id: \.offset) { index, tip in
				HStack(alignment: .firstTextBaseline, spacing: Spacing.m) {
					Text("\(index + 1)")
						.font(.footnote.weight(.bold))
						.monospacedDigit()
						.foregroundStyle(Palette.tertiaryText)
					Text(tip).foregroundStyle(Palette.secondaryText)
				}
			}
		}
		.transition(.settle)
	}
}

private struct DeviceSearchRow: View {
	let device: DiscoveredDevice
	@Environment(\.dynamicTypeSize) private var typeSize

	var body: some View {
		let layout = typeSize.isAccessibilitySize
			? AnyLayout(VStackLayout(alignment: .leading, spacing: Spacing.s))
			: AnyLayout(HStackLayout(spacing: Spacing.m))
		layout {
			VStack(alignment: .leading, spacing: 2) {
				Text(device.name).font(.body.weight(.medium)).foregroundStyle(Palette.text)
				Text(device.brand).font(.subheadline).foregroundStyle(Palette.secondaryText)
			}
			.frame(maxWidth: .infinity, alignment: .leading)
			HStack(spacing: Spacing.m) { signal }
		}
		.padding(.horizontal, Spacing.l)
		.padding(.vertical, Spacing.m)
		.frame(minHeight: 64)
		.contentShape(.rect)
		.accessibilityElement(children: .combine)
	}

	@ViewBuilder
	private var signal: some View {
		Image(systemName: "cellularbars", variableValue: strength)
			.foregroundStyle(Palette.secondaryText)
			.accessibilityLabel(strength > 0.6 ? "Strong signal" : "Weak signal")
		Text("Connect").font(.subheadline.weight(.semibold)).foregroundStyle(Palette.text)
	}

	private var strength: Double {
		min(max(Double(device.signalStrength + 95) / 45, 0.2), 1)
	}
}
