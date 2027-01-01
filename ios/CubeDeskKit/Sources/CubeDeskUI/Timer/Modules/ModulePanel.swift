import CubeDeskCore
import SwiftUI

struct ModulePanel: View {
	let model: TimerModel
	let contentHeight: CGFloat
	@AppStorage("timerPanelIsOpen") private var savedIsOpen = false
	@State private var target: Bool?
	@State private var drag: CGFloat = 0
	@State private var isSettling = false
	@Environment(\.accessibilityReduceMotion) private var reduceMotion

	private var isOpen: Bool { target ?? savedIsOpen }
	private var showsContent: Bool { isOpen || drag != 0 || isSettling }

	private var progress: CGFloat {
		min(1, max(0, (isOpen ? 1 : 0) - drag / contentHeight))
	}

	var body: some View {
		VStack(spacing: 0) {
			GeometryReader { frame in
				ZStack(alignment: .leading) {
					handle
					if showsContent {
						ModulePicker()
							.padding(.leading, ModuleBox.inset - ModulePicker.padding)
							.offset(x: reduceMotion ? 0 : (1 - progress) * 24)
							.opacity(progress)
							.allowsHitTesting(isOpen)
							.accessibilityHidden(!isOpen)
					}
					caret
						.offset(x: (frame.size.width - ControlHeight.compact) * (1 + progress) / 2)
				}
			}
			.frame(height: ControlHeight.small)
			ZStack {
				if showsContent {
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
		.onChange(of: isOpen) { savedIsOpen = isOpen }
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
			target = open
			drag = 0
		} completion: {
			isSettling = false
		}
	}
}

struct ModuleColumn: View {
	let model: TimerModel
	let trailingInset: CGFloat

	@Environment(\.accessibilityVoiceOverEnabled) private var voiceOver
	@State private var hideAt: ContinuousClock.Instant?
	@State private var isVisible = true

	var body: some View {
		let showsPicker = isVisible || voiceOver
		ModuleBox(model: model)
			.overlay {
				ModulePicker(inColumn: true)
					.padding(.trailing, ModuleBox.inset - ModulePicker.padding)
					.padding(.top, Spacing.xs)
					.background {
						Palette.card.opacity(0.96)
							.padding(-20)
							.blur(radius: 10)
							.allowsHitTesting(false)
					}
					.frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topTrailing)
					.clipShape(RoundedRectangle(cornerRadius: ModuleBox.radius, style: .continuous).inset(by: 1))
					.opacity(showsPicker ? 1 : 0)
					.allowsHitTesting(showsPicker)
					.accessibilityHidden(!showsPicker)
			}
			.padding(.trailing, trailingInset)
			.contentShape(.rect)
			.simultaneousGesture(TapGesture().onEnded { reveal() })
			.simultaneousGesture(DragGesture(minimumDistance: 5).onChanged { _ in
				if !isVisible { reveal() }
			}.onEnded { _ in reveal() })
			.padding(.trailing, -trailingInset)
			.onAppear { reveal() }
			.task(id: hideAt) {
				guard let hideAt else { return }
				do { try await Task.sleep(until: hideAt, clock: .continuous) } catch { return }
				withAnimation(Motion.fade) { isVisible = false }
			}
	}

	private func reveal() {
		if !isVisible { withAnimation(.easeOut(duration: 0.12)) { isVisible = true } }
		hideAt = .now.advanced(by: .seconds(3))
	}
}

struct ModuleBox: View {
	static let key = "timerModule"
	static let inset: CGFloat = 18
	static let radius: CGFloat = 24

	let model: TimerModel
	var showsPicker = false
	@AppStorage(ModuleBox.key) private var module = DeviceSettings.TimerModule.initial

	var body: some View {
		VStack(spacing: 0) {
			if showsPicker {
				ModulePicker(inColumn: true)
					.padding(.trailing, Self.inset - ModulePicker.padding)
					.padding(.top, Spacing.xs)
					.frame(maxWidth: .infinity, alignment: .trailing)
			}
			ModulePage(model: model, module: module)
				.id(module)
				.transition(.opacity)
				.frame(maxWidth: .infinity, maxHeight: .infinity)
		}
		.panel(radius: Self.radius)
		.clipShape(.rect(cornerRadius: Self.radius, style: .continuous))
	}
}

struct ModulePicker: View {
	static let padding: CGFloat = 10
	var inColumn = false

	@AppStorage(ModuleBox.key) private var module = DeviceSettings.TimerModule.initial

	var body: some View {
		Menu {
			Picker("Panel", selection: $module.animation(Motion.fade)) {
				ForEach(DeviceSettings.TimerModule.defaults, id: \.self) { choice in
					Label(choice.title, systemImage: choice.symbol).tag(choice)
				}
			}
			.pickerStyle(.inline)
		} label: {
			HStack(spacing: 5) {
				Text(module.title)
					.font(.system(.footnote, weight: .medium))
					.lineLimit(1)
				Image(systemName: "chevron.down")
					.font(.system(size: 9, weight: .semibold))
					.opacity(0.7)
			}
			.foregroundStyle(inColumn ? Palette.text : Palette.secondaryText)
			.padding(.horizontal, Self.padding)
			.frame(minHeight: ControlHeight.small)
			.contentShape(.rect)
		}
		.menuOrder(.fixed)
		.accessibilityLabel("Panel, \(module.title)")
	}
}

extension DeviceSettings.TimerModule {
	var symbol: String {
		switch self {
		case .history: "list.bullet"
		case .stats: "chart.bar"
		case .scramble: "cube"
		case .scrambleStats: "rectangle.split.2x1"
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
		case .scrambleStats: "Overview"
		case .lastSolve: "Last solve"
		case .timeDistribution: "Time distribution"
		case .consistency: "Solves per day"
		case .solveGraph: "Time graph"
		case .none: "Nothing"
		}
	}
}
