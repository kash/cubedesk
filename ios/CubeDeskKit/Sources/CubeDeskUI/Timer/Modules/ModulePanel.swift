import CubeDeskCore
import SwiftUI

struct ModulePanel: View {
	private static let openKey = "timerPanelIsOpen"

	let model: TimerModel
	let contentHeight: CGFloat
	@State private var isOpen = UserDefaults.standard.bool(forKey: openKey)
	@State private var drag: CGFloat = 0
	@State private var isSettling = false
	@Environment(\.accessibilityReduceMotion) private var reduceMotion

	private var progress: CGFloat {
		min(1, max(0, (isOpen ? 1 : 0) - drag / contentHeight))
	}

	var body: some View {
		VStack(spacing: 0) {
			GeometryReader { frame in
				ZStack(alignment: .leading) {
					handle
					ModulePicker()
						.padding(.leading, ModuleBox.inset - ModulePicker.padding)
						.offset(x: reduceMotion ? 0 : (1 - progress) * 24)
						.opacity(progress)
						.allowsHitTesting(isOpen)
						.accessibilityHidden(!isOpen)
					caret
						.offset(x: (frame.size.width - ControlHeight.compact) * (1 + progress) / 2)
				}
			}
			.frame(height: ControlHeight.small)
			ZStack {
				if isOpen || drag != 0 || isSettling {
					ModuleBox(model: model)
						.frame(height: contentHeight)
						.transition(.identity)
				}
			}
			.frame(maxWidth: .infinity)
			.frame(height: contentHeight * progress, alignment: .top)
			.clipShape(.rect(cornerRadius: ModuleBox.radius, style: .continuous))
			.scaleEffect(x: reduceMotion ? 1 : 0.65 + 0.35 * progress, y: 1, anchor: .bottom)
			.padding(.top, Spacing.xs * progress)
			.allowsHitTesting(isOpen)
		}
		.padding(.horizontal, Spacing.margin)
		.padding(.bottom, Spacing.m)
		.onChange(of: isOpen) { UserDefaults.standard.set(isOpen, forKey: Self.openKey) }
	}

	private var handle: some View {
		Color.clear.contentShape(.rect).gesture(pull).accessibilityHidden(true)
	}

	private var caret: some View {
		Button { setOpen(!isOpen) } label: {
			Image(systemName: "chevron.up")
				.scaleEffect(x: 1, y: 1 - 2 * progress)
				.font(.system(.footnote, weight: .medium))
				.foregroundStyle(Palette.secondaryText)
				.frame(width: ControlHeight.compact, height: ControlHeight.small)
				.contentShape(.rect.inset(by: -6))
		}
		.buttonStyle(PressFadeStyle())
		.simultaneousGesture(pull)
		.accessibilityLabel(isOpen ? "Hide panel" : "Show panel")
	}

	private var pull: some Gesture {
		DragGesture(minimumDistance: 6, coordinateSpace: .global)
			.onChanged { value in
				drag = isOpen ? max(0, value.translation.height) : min(0, value.translation.height)
			}
			.onEnded { value in
				let travel = value.predictedEndTranslation.height
				setOpen(isOpen ? travel < contentHeight * 0.45 : travel < -contentHeight * 0.35)
			}
	}

	private func setOpen(_ open: Bool) {
		if open != isOpen { Haptics.shared.select() }
		isSettling = true
		withAnimation(reduceMotion ? nil : Motion.panel, completionCriteria: .removed) {
			isOpen = open
			drag = 0
		} completion: {
			isSettling = false
		}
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
	static let radius: CGFloat = 24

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
			DropdownItem(title: choice.title, systemImage: choice.symbol, isSelected: choice == module) {
				withAnimation(Motion.fade) { module = choice }
			}
		}
		return [DropdownSection(items: items)]
	}
}

extension DeviceSettings.TimerModule {
	var symbol: String {
		switch self {
		case .history: "list.bullet"
		case .stats: "chart.bar"
		case .scramble: "cube"
		case .lastSolve: "stopwatch"
		case .timeDistribution: "chart.bar.xaxis"
		case .consistency: "calendar"
		case .solveGraph: "chart.xyaxis.line"
		case .none: "minus"
		}
	}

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
