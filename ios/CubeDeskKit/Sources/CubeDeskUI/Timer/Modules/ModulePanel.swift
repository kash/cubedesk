import CubeDeskCore
import SwiftUI

struct ModulePanel: View {
	private static let openKey = "timerPanelIsOpen"

	let model: TimerModel
	let contentHeight: CGFloat
	@State private var isOpen = UserDefaults.standard.bool(forKey: openKey)
	@State private var drag: CGFloat = 0
	@Environment(\.accessibilityReduceMotion) private var reduceMotion

	var body: some View {
		VStack(spacing: 0) {
			HStack(spacing: 0) {
				if isOpen {
					ModulePicker().transition(.opacity)
					Spacer(minLength: 0)
					caret("chevron.down", "Hide panel").transition(.drift(y: 8))
				}
			}
			.frame(maxWidth: .infinity, minHeight: ControlHeight.small)
			.padding(.leading, ModuleBox.inset - ModulePicker.padding)
			.background { handle }
			if isOpen {
				ModuleBox(model: model)
					.frame(height: max(contentHeight - drag, 60))
					.padding(.top, Spacing.xs)
					.transition(reduceMotion ? .opacity : .move(edge: .bottom).combined(with: .opacity))
			}
		}
		.overlay(alignment: .bottom) {
			if !isOpen { caret("chevron.up", "Show panel").transition(.drift(y: -8)) }
		}
		.padding(.horizontal, Spacing.margin)
		.padding(.bottom, Spacing.m)
		.onChange(of: isOpen) { UserDefaults.standard.set(isOpen, forKey: Self.openKey) }
	}

	private var handle: some View {
		Color.clear.contentShape(.rect).gesture(pull).accessibilityHidden(true)
	}

	private func caret(_ symbol: String, _ label: String) -> some View {
		Button { setOpen(!isOpen) } label: {
			Image(systemName: symbol)
				.font(.system(.footnote, weight: .medium))
				.foregroundStyle(Palette.secondaryText)
				.frame(width: ControlHeight.compact, height: ControlHeight.small)
				.contentShape(.rect.inset(by: -6))
		}
		.buttonStyle(PressFadeStyle())
		.simultaneousGesture(pull)
		.accessibilityLabel(label)
	}

	private var pull: some Gesture {
		DragGesture(minimumDistance: 6)
			.onChanged { value in
				if isOpen {
					drag = max(value.translation.height, -24)
				} else if value.translation.height < -28 {
					setOpen(true)
				}
			}
			.onEnded { value in
				guard isOpen else { return }
				let isClosing = value.predictedEndTranslation.height > contentHeight * 0.45
				withAnimation(motion) {
					drag = 0
					if isClosing { isOpen = false }
				}
			}
	}

	private var motion: Animation { reduceMotion ? Motion.fade : Motion.panel }

	private func setOpen(_ open: Bool) {
		guard open != isOpen else { return }
		Haptics.shared.select()
		withAnimation(motion) { isOpen = open }
	}
}

struct ModuleColumn: View {
	let model: TimerModel

	var body: some View {
		VStack(alignment: .trailing, spacing: Spacing.xs) {
			ModulePicker().padding(.trailing, ModuleBox.inset - ModulePicker.padding)
			ModuleBox(model: model)
		}
	}
}

struct ModuleBox: View {
	static let inset: CGFloat = 18
	private static let radius: CGFloat = 24

	let model: TimerModel
	@AppStorage("timerModule") private var module = DeviceSettings.TimerModule.history

	var body: some View {
		ModulePage(model: model, module: module)
			.id(module)
			.transition(.opacity)
			.frame(maxWidth: .infinity, maxHeight: .infinity)
			.panel(radius: Self.radius)
			.clipShape(.rect(cornerRadius: Self.radius, style: .continuous))
	}
}

struct ModulePicker: View {
	static let padding: CGFloat = 10

	@AppStorage("timerModule") private var module = DeviceSettings.TimerModule.history

	var body: some View {
		Dropdown(sections: sections) {
			Text(module.title)
				.font(.system(.footnote, weight: .medium))
				.foregroundStyle(Palette.secondaryText)
				.lineLimit(1)
				.padding(.horizontal, Self.padding)
				.frame(minHeight: ControlHeight.small)
				.contentShape(.rect)
		}
		.accessibilityLabel("Panel, \(module.title)")
	}

	private func sections() -> [DropdownSection] {
		let items = DeviceSettings.TimerModule.defaults.map { choice in
			DropdownItem(title: choice.title, isSelected: choice == module) {
				withAnimation(Motion.fade) { module = choice }
			}
		}
		return [DropdownSection(items: items)]
	}
}

extension DeviceSettings.TimerModule {
	var title: String {
		switch self {
		case .history: "Solves"
		case .stats: "Stats"
		case .scramble: "Scramble"
		case .lastSolve: "Last solve"
		case .timeDistribution: "Time distribution"
		case .consistency: "Solves per day"
		case .solveGraph: "Time graph"
		case .none: "Nothing"
		}
	}
}
