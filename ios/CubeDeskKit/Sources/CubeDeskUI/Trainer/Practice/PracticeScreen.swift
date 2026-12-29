import CubeDeskCore
import CubeDeskData
import SwiftUI

struct PracticeScreen: View {
	@Bindable var session: PracticeSession
	let timer: TimerModel
	@Environment(\.dismiss) private var dismiss
	@Environment(\.scenePhase) private var scenePhase
	@State private var hasKeyboard = false
	@State private var actions = TrainerActions()
	@AppStorage("trainerHint") private var hint = PracticeHint.diagram

	var body: some View {
		GeometryReader { proxy in
			let wide = proxy.size.width >= 580
			ZStack {
				Backdrop()
				TouchSurface(router: session.touches, listensToKeyboard: hasKeyboard && !session.isPresenting)
					.onGeometryChange(for: CGRect.self) { $0.frame(in: .global) } action: { session.touches.holdRegion = $0 }
					.ignoresSafeArea()
					.accessibilityHidden(true)
				VStack(spacing: Spacing.s) {
					header.fadesWhileTiming(timer)
					if wide {
						HStack(spacing: Spacing.xl) {
							timerArea(compact: true)
							footer(compact: true)
								.frame(width: min(340, proxy.size.width * 0.42))
						}
					} else {
						timerArea(compact: proxy.size.height < 620 || timer.usesKeypad)
						footer(compact: false)
							.frame(height: timer.usesKeypad ? min(280, proxy.size.height * 0.4) : min(214, proxy.size.height * 0.32))
					}
				}
				.padding(.horizontal, Spacing.margin)
				.padding(.bottom, Spacing.m)
				if timer.showsCancel {
					IconButton("Cancel attempt", systemImage: "xmark") { timer.engine.cancel() }
						.frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topTrailing)
						.padding(.trailing, Spacing.margin)
				}
			}
			.overlay(alignment: .bottom) {
				if timer.app.undo.isOffered && timer.showsChrome {
					UndoBar(count: 1, isCompact: wide, undo: timer.app.undo.undo, dismiss: timer.app.undo.finish)
				}
			}
		}
		.background(Palette.canvas)
		.ignoresSafeArea(.keyboard)
		.modifier(HardwareKeyboardReader(isConnected: $hasKeyboard))
		.alert("Delete this attempt?", isPresented: Bindable(session.latest).solveToDelete.isPresent(),
			presenting: session.latest.solveToDelete) { id in
				Button("Cancel", role: .cancel) {}
				Button("Delete", role: .destructive) { session.latest.delete(id) }
			}
		.statusBarHidden(!timer.showsChrome)
		.persistentSystemOverlays(timer.engine.isActive ? .hidden : .automatic)
		.defersSystemGestures(on: timer.engine.isActive ? .all : [])
		.onAppear {
			timer.startPractice(session)
			Haptics.shared.prepare()
			UIApplication.shared.isIdleTimerDisabled = true
		}
		.onDisappear {
			timer.endPractice()
			Haptics.shared.rest()
			UIApplication.shared.isIdleTimerDisabled = false
		}
		.onChange(of: scenePhase) {
			if scenePhase != .active { session.touches.cancelHold() }
			if scenePhase == .background { timer.enteredBackground() }
			UIApplication.shared.isIdleTimerDisabled = scenePhase == .active
		}
		.onChange(of: session.scramble) { timer.followScramble() }
		.onChange(of: timer.input) { timer.followScramble() }
		.onChange(of: session.isPresenting) { timer.followScramble() }
		.sheet(isPresented: $session.showsHistory) {
			PracticeHistory(title: "This session", filter: session.filter)
		}
		.sheet(isPresented: $session.showsSolutions) {
			PracticeSolutions(session: session)
		}
		.trainerAlerts(actions)
	}

	private var header: some View {
		HStack(spacing: Spacing.s) {
			IconButton("End practice", systemImage: "xmark") { dismiss() }
			Spacer()
			Button { session.showsHistory = true } label: {
				VStack(spacing: 3) {
					Text(session.set.title)
						.font(.headline).lineLimit(1)
					let count = timer.library.count(session.filter)
					Text(count == 1 ? "1 attempt" : "\(count) attempts")
						.font(.footnote)
						.monospacedDigit()
						.foregroundStyle(Palette.secondaryText)
				}
			}
			.buttonStyle(PressFadeStyle())
			.accessibilityHint("Opens practice history")
			Spacer()
			Menu {
				Button("Session history", systemImage: "clock.arrow.circlepath") { session.showsHistory = true }
				Picker("Show during practice", selection: $hint) {
					ForEach(PracticeHint.allCases, id: \.self) { value in
						Label(value.rawValue, systemImage: value.symbol).tag(value)
					}
				}
				.pickerStyle(.inline)
				if timer.usesKeypad {
					Button("Case and solutions", systemImage: "square.stack") { session.showsSolutions = true }
				}
				if timer.input == .touch {
					Toggle("Manual entry", systemImage: "keyboard", isOn: $session.manualEntry)
				}
			} label: {
				IconButtonLabel(systemImage: "ellipsis")
			}
			.menuOrder(.fixed)
			.accessibilityLabel("Practice options")
		}
		.frame(minHeight: 48)
		.onChange(of: hint) { session.revealed = false }
	}

	private func timerArea(compact: Bool) -> some View {
		let timeSize: CGFloat = compact ? 68 : 86
		return VStack(spacing: 0) {
			Spacer(minLength: 0)
			VStack(spacing: compact ? Spacing.s : Spacing.l) {
				HStack(spacing: Spacing.l) {
					IconButton("Previous scramble", systemImage: "chevron.left") { timer.perform(.previous) }
						.disabled(!session.hasPrevious)
						.opacity(session.hasPrevious ? 1 : 0.3)
					Text(timer.hasCopiedScramble ? "Copied" : "Scramble")
						.font(.system(.subheadline, weight: .medium))
						.foregroundStyle(Palette.secondaryText)
					IconButton("Next scramble", systemImage: "chevron.right") { timer.perform(.next) }
				}
				ScrambleText(model: timer, largest: compact ? 17 : 21, practice: session)
			}
			.fadesWhileTiming(timer, reveal: nil)
			.padding(.bottom, compact ? Spacing.l : Spacing.xxl)
			TimeDisplay(model: timer, maximumSize: timeSize)
				.frame(height: timeSize)
				.layoutPriority(1)
			result
				.frame(height: ControlHeight.compact)
				.padding(.top, compact ? Spacing.xs : Spacing.m)
			Spacer(minLength: 0)
		}
		.frame(maxWidth: .infinity, maxHeight: .infinity)
	}

	@ViewBuilder private var result: some View {
		if timer.showsChrome, let swipe = timer.swipePreview {
			Label(swipe.title, systemImage: swipe.arrow)
				.foregroundStyle(swipe == .delete ? Palette.danger : Palette.text)
		} else if timer.showsChrome, let message = timer.swipeMessage {
			Text(message).foregroundStyle(Palette.secondaryText)
		} else if timer.usesKeypad, !timer.keypad.isInvalid, let solve = session.latest.solve {
			Button("Saved " + TimeFormat.string(solve.time, decimals: timer.decimals)) { session.showsHistory = true }
				.buttonStyle(.quiet)
		} else if timer.engine.isInspecting || timer.usesKeypad || timer.engine.isSolving {
			TimerCaption(model: timer)
		} else if let solve = session.latest.solve, timer.showsChrome {
			HStack(spacing: Spacing.xs) {
				Button("+2") { session.latest.toggle(.plusTwo, on: solve) }
					.foregroundStyle(solve.plusTwo ? Palette.orange : Palette.secondaryText)
					.accessibilityLabel("Plus two")
					.accessibilityAddTraits(solve.plusTwo ? .isSelected : [])
				Button("DNF") { session.latest.toggle(.dnf, on: solve) }
					.foregroundStyle(solve.dnf ? Palette.red : Palette.secondaryText)
					.accessibilityLabel("Did not finish")
					.accessibilityAddTraits(solve.dnf ? .isSelected : [])
				Button("Delete attempt", systemImage: "xmark") { session.latest.requestDelete(solve) }
					.labelStyle(.iconOnly)
					.foregroundStyle(Palette.secondaryText)
			}
			.buttonStyle(AttemptButtonStyle())
			.allowsHitTesting(!timer.app.ignoresTaps)
		} else if timer.input == .touch {
			StartHint(grip: timer.engine.grip, inspection: timer.settings.inspection)
		} else {
			TimerCaption(model: timer)
		}
	}

	private func footer(compact: Bool) -> some View {
		Group {
			if timer.usesKeypad {
				TimeKeypadView(model: timer)
			} else {
				PracticeCard(session: session, actions: actions, hint: hint, compact: compact)
			}
		}
		.fadesWhileTiming(timer)
	}
}

struct AttemptButtonStyle: ButtonStyle {
	func makeBody(configuration: Configuration) -> some View {
		configuration.label
			.font(.system(.subheadline, weight: .medium))
			.frame(minWidth: 56, minHeight: ControlHeight.compact)
			.contentShape(.rect)
			.opacity(configuration.isPressed ? 0.45 : 1)
	}
}
