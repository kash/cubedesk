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
					ModulePicker(model: model).transition(.opacity)
					Spacer(minLength: 0)
				}
				chevron
			}
			.frame(maxWidth: .infinity)
			.padding(.leading, Spacing.margin - 10)
			.padding(.trailing, Spacing.margin - 12)
			.background { Color.clear.contentShape(.rect).gesture(pull).accessibilityHidden(true) }
			if isOpen {
				ModuleBox(model: model)
					.frame(height: max(contentHeight - drag, 60))
					.padding(.horizontal, Spacing.margin)
					.padding(.top, Spacing.xs)
					.transition(reduceMotion ? .opacity : .move(edge: .bottom).combined(with: .opacity))
			}
		}
		.padding(.bottom, Spacing.m)
		.onChange(of: isOpen) { UserDefaults.standard.set(isOpen, forKey: Self.openKey) }
	}

	private var chevron: some View {
		Button { setOpen(!isOpen) } label: {
			Image(systemName: "chevron.up")
				.font(.system(size: 15, weight: .medium))
				.foregroundStyle(Palette.secondaryText)
				.rotationEffect(.degrees(isOpen ? 180 : 0))
				.frame(width: ControlHeight.compact, height: ControlHeight.small)
				.contentShape(.rect.inset(by: -6))
		}
		.buttonStyle(PressFadeStyle())
		.simultaneousGesture(pull)
		.accessibilityLabel(isOpen ? "Hide panel" : "Show panel")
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
			ModulePicker(model: model).padding(.trailing, -4)
			ModuleBox(model: model)
		}
	}
}

struct ModuleBox: View {
	let model: TimerModel
	@AppStorage("timerModule") private var module = DeviceSettings.TimerModule.history

	var body: some View {
		ModulePage(model: model, module: module)
			.id(module)
			.transition(.opacity)
			.frame(maxWidth: .infinity, maxHeight: .infinity)
			.panel()
			.clipShape(.rect(cornerRadius: Radius.card, style: .continuous))
	}
}

struct ModulePicker: View {
	let model: TimerModel
	@AppStorage("timerModule") private var module = DeviceSettings.TimerModule.history

	var body: some View {
		Menu {
			Picker("Show", selection: $module.animation(Motion.fade)) {
				ForEach(DeviceSettings.TimerModule.defaults, id: \.self) { Text($0.title).tag($0) }
			}
			if module == .stats {
				Button("Customize stats", systemImage: "slider.horizontal.3") { model.sheet = .customizeStats }
			}
		} label: {
			Text(module.title)
				.font(.system(.footnote, weight: .medium))
				.foregroundStyle(Palette.secondaryText)
				.lineLimit(1)
				.padding(.horizontal, 10)
				.frame(minHeight: ControlHeight.small)
				.contentShape(.rect)
		}
		.buttonStyle(PressFadeStyle())
		.accessibilityLabel("Panel, \(module.title)")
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
