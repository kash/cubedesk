import CubeDeskCore
import SwiftUI

struct WelcomeEvents: View {
	private static let favorites = ["222", "333", "444", "pyram", "minx"].compactMap(EventType.builtIn(id:))

	@Binding var event: EventType
	let animation: Animation?
	@State private var showsEvents = false
	@Environment(\.dynamicTypeSize) private var typeSize

	var body: some View {
		let other = !Self.favorites.contains(event)
		let count = typeSize.isAccessibilitySize ? 2 : 3
		LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 10), count: count), spacing: 12) {
			ForEach(Self.favorites) { option in
				WelcomeOption(title: option.name, selected: event == option) {
					EventIcon(event: option, size: 38, isLit: true)
				} action: {
					Haptics.shared.select()
					withAnimation(animation) { event = option }
				}
			}
			WelcomeOption(title: other ? event.name : "More", selected: other) {
				if other {
					EventIcon(event: event, size: 38, isLit: true)
				} else {
					Image(systemName: "ellipsis")
						.font(.title2.weight(.bold))
						.foregroundStyle(Palette.secondaryText)
				}
			} action: { showsEvents = true }
			.overlay(alignment: .topTrailing) {
				if other {
					Image(systemName: "chevron.down")
						.font(.system(size: 10, weight: .semibold))
						.padding(9)
						.allowsHitTesting(false)
						.accessibilityHidden(true)
				}
			}
			.accessibilityHint("Shows all puzzles")
		}
		.sheet(isPresented: $showsEvents) {
			EventPickerSheet(selection: event.id) { option in
				withAnimation(animation) { event = option }
			}
		}
	}
}

struct WelcomeLayouts: View {
	@Binding var selection: DeviceSettings.TimerLayout
	let animation: Animation?
	@Environment(\.dynamicTypeSize) private var typeSize

	var body: some View {
		let options = typeSize.isAccessibilitySize ? AnyLayout(VStackLayout(spacing: 10)) : AnyLayout(HStackLayout(spacing: 10))
		options {
			ForEach(DeviceSettings.TimerLayout.allCases, id: \.self) { layout in
				WelcomeOption(title: layout.title, selected: layout == selection) {
					Image(systemName: symbol(for: layout))
						.font(.system(size: 33, weight: .medium))
				} action: {
					Haptics.shared.select()
					withAnimation(animation) { selection = layout }
				}
			}
		}
		.frame(maxWidth: 360)
	}

	private func symbol(for layout: DeviceSettings.TimerLayout) -> String {
		switch layout {
		case .auto: "rectangle.portrait.rotate"
		case .portrait: "iphone"
		case .landscape: "iphone.landscape"
		}
	}
}

struct WelcomeInputs: View {
	@Binding var selection: DeviceSettings.TimerInput
	let event: EventType
	let animation: Animation?
	@Environment(\.dynamicTypeSize) private var typeSize

	var body: some View {
		let layout = typeSize.isAccessibilitySize ? AnyLayout(VStackLayout(spacing: 10)) : AnyLayout(HStackLayout(spacing: 10))
		layout {
			choice(.touch, title: "Touch") {
				Image(systemName: "hand.tap.fill")
					.font(.system(size: 32))
					.symbolRenderingMode(.hierarchical)
			}
			if event.supportsSmartCube {
				choice(.smartCube, title: "Smart cube") {
					EventIcon(event: event, size: 36, isLit: true)
				}
			}
			choice(.smartTimer, title: "Smart timer") {
				TimerIllustration().frame(width: 62, height: 24)
			}
		}
		.frame(maxWidth: event.supportsSmartCube ? 360 : 262)
	}

	private func choice(_ input: DeviceSettings.TimerInput, title: String, @ViewBuilder icon: () -> some View) -> some View {
		WelcomeOption(title: title, selected: input == selection, icon: icon) {
			Haptics.shared.select()
			withAnimation(animation) { selection = input }
		}
	}
}

private struct WelcomeOption<Icon: View>: View {
	let title: String
	let selected: Bool
	@ViewBuilder let icon: Icon
	let action: () -> Void

	var body: some View {
		Button(action: action) {
			VStack(spacing: Spacing.s) {
				icon
					.frame(maxWidth: .infinity, minHeight: 64, maxHeight: 64)
					.background(selected ? Palette.blue.opacity(0.16) : Palette.surface, in: .rect(cornerRadius: 16))
					.overlay {
						RoundedRectangle(cornerRadius: 16)
							.strokeBorder(selected ? Palette.blue : Palette.line, lineWidth: selected ? 2 : 1)
					}
				Text(title)
					.font(.system(.footnote, weight: selected ? .semibold : .medium))
					.foregroundStyle(selected ? Palette.text : Palette.secondaryText)
					.minimumScaleFactor(0.85)
					.fixedSize(horizontal: false, vertical: true)
			}
			.contentShape(.rect)
		}
		.buttonStyle(PressFadeStyle())
		.accessibilityLabel(title)
		.accessibilityAddTraits(selected ? .isSelected : [])
	}
}

struct TimerIllustration: View {
	var body: some View {
		HStack(spacing: 4) {
			pad
			RoundedRectangle(cornerRadius: 2)
				.fill(Color(hex: 0xA7B9AA))
				.frame(height: 8)
			pad
		}
		.padding(4)
		.background(.linearGradient(colors: [Color(white: 0.43), Color(white: 0.2)], startPoint: .top, endPoint: .bottom), in: .capsule)
		.overlay { Capsule().strokeBorder(Palette.border) }
	}

	private var pad: some View {
		Circle()
			.fill(Palette.blue)
			.overlay { Image(systemName: "hand.raised.fill").font(.system(size: 9)).foregroundStyle(.white) }
			.frame(width: 16, height: 16)
	}
}
