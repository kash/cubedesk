import CubeDeskCore
import CubeDeskData
import SwiftUI

struct MatchTimer: View {
	let timer: TimerModel
	@Bindable var session: RankedSession
	let match: RankedMatch
	let done: () -> Void
	@Environment(\.scenePhase) private var scenePhase
	@State private var hasKeyboard = false
	private var touches: TouchRouter { session.touches }

	var body: some View {
		GeometryReader { proxy in
			let wide = proxy.size.width >= 580
			let compact = proxy.size.height < 610
			ZStack {
				TouchSurface(router: touches, listensToKeyboard: hasKeyboard && !session.confirmsExit)
					.onGeometryChange(for: CGRect.self) { $0.frame(in: .global) } action: { touches.holdRegion = $0 }
					.ignoresSafeArea()
					.accessibilityHidden(true)
				VStack(spacing: Spacing.s) {
					header.fadesWhileTiming(timer)
					if wide {
						HStack(spacing: Spacing.xl) {
							clock(compact: compact)
							summary(compact: compact)
								.frame(width: min(360, proxy.size.width * 0.42))
						}
					} else {
						MatchScore(match: match)
							.fadesWhileTiming(timer)
							.allowsHitTesting(false)
						clock(compact: compact)
						rounds(compact: compact)
					}
				}
				.padding(.horizontal, Spacing.margin)
				.padding(.bottom, Spacing.m)
				if timer.engine.isInspecting {
					IconButton("Cancel inspection", systemImage: "xmark") { timer.engine.cancel() }
						.frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topTrailing)
						.padding(.trailing, Spacing.margin)
				}
			}
		}
		.ignoresSafeArea(.keyboard)
		.modifier(HardwareKeyboardReader(isConnected: $hasKeyboard))
		.statusBarHidden(!timer.showsChrome)
		.persistentSystemOverlays(timer.engine.isActive ? .hidden : .automatic)
		.defersSystemGestures(on: timer.engine.isActive ? .all : [])
		.alert(exitTitle, isPresented: $session.confirmsExit) {
			Button("Keep playing", role: .cancel) {}
			Button(session.reconnecting || match.canAbort ? "Leave match" : "Resign", role: .destructive) {
				if session.reconnecting { done() } else { session.leave(abort: match.canAbort) }
			}
		} message: {
			Text(exitMessage)
		}
		.onAppear { timer.ranked = session }
		.onDisappear {
			touches.cancelHold()
			timer.engine.cancel()
			timer.ranked = nil
			timer.followSettings()
		}
		.task(id: match.completed) { await session.prepareRound() }
		.onChange(of: session.canStart, initial: true) {
			if !session.canStart {
				touches.cancelHold()
				if timer.engine.isInspecting { timer.engine.cancel() }
			}
			timer.followScramble()
		}
		.onChange(of: timer.input) { timer.followScramble() }
		.onChange(of: scenePhase) {
			if scenePhase != .active { touches.cancelHold() }
			if scenePhase == .background { timer.enteredBackground() }
		}
	}

	private var exitTitle: String {
		if session.reconnecting { return "Stop reconnecting?" }
		return match.canAbort ? "Leave this match?" : "Resign this match?"
	}

	private var exitMessage: String {
		if session.reconnecting { return "Leaving during a disconnect may count as a loss." }
		return match.canAbort
			? "Neither player has saved a solve. Leaving now won’t affect your Elo."
			: "Resigning counts as a loss and affects your Elo."
	}

	private var header: some View {
		HStack {
			IconButton("Leave match", systemImage: "xmark") { session.confirmsExit = true }
				.disabled(session.leaving)
			Spacer()
			VStack(spacing: 2) {
				Text("Round \(match.completed + 1)").font(.headline)
				Text(max(match.score, match.opponentScore) == 2 ? "Match point" : "First to 3")
					.font(.footnote).foregroundStyle(Palette.secondaryText)
			}
			Spacer()
			PuzzleIconView(id: "333", look: .solved)
				.frame(width: 26, height: 26)
				.frame(width: ControlHeight.small)
				.allowsHitTesting(false)
		}
		.frame(minHeight: 48)
	}

	private func clock(compact: Bool) -> some View {
		let size: CGFloat = compact ? 70 : 100
		return VStack(spacing: compact ? Spacing.s : Spacing.xl) {
			Spacer(minLength: 0)
			if !session.reconnecting && !session.leaving && !match.versionMismatch {
				Group {
					if match.waiting {
						Text("Waiting for \(match.opponent.name)")
							.font(.headline)
							.foregroundStyle(Palette.secondaryText)
					} else if session.pending != nil {
						if session.error == nil { ProgressView("Saving solve…") }
					} else if session.scramble.isEmpty {
						ProgressView("Scrambling…")
					} else if timer.input == .smartCube {
						SmartScramble(model: timer, largest: compact ? 17 : 21)
					} else {
						ScrambleLines(
							tokens: ScrambleToken.tokens(session.scramble), typeID: "333",
							font: timer.font, largest: compact ? 17 : 21
						)
						.accessibilityLabel("Scramble, \(ScrambleToken.speech(session.scramble))")
					}
				}
				.fadesWhileTiming(timer, reveal: nil)
				.allowsHitTesting(false)
			}
			TimeDisplay(model: timer, maximumSize: size)
				.frame(height: size)
				.layoutPriority(1)
			status
				.font(.subheadline)
				.foregroundStyle(Palette.secondaryText)
				.frame(minHeight: ControlHeight.compact)
			Spacer(minLength: 0)
		}
		.multilineTextAlignment(.center)
		.frame(maxWidth: .infinity, maxHeight: .infinity)
	}

	@ViewBuilder private var status: some View {
		VStack(spacing: Spacing.s) {
			if session.leaving {
				ProgressView("Leaving match…")
			} else if session.reconnecting {
				ProgressView("Reconnecting…")
			} else if match.versionMismatch {
				Text("Different scramble versions. Update CubeDesk to play.")
			} else if let error = session.error {
				Text(error).foregroundStyle(Palette.waiting)
				if session.pending != nil { Button("Retry", action: session.submit).buttonStyle(.outline) }
			} else if let warning = session.warning {
				HStack {
					Text(warning.start ? "Start within" : "Finish within")
					Countdown(deadline: warning.deadline)
				}
			} else if timer.engine.isActive || (session.canStart && timer.input != .touch) {
				TimerCaption(model: timer)
			} else if session.canStart {
				StartHint(grip: timer.engine.grip, inspection: timer.settings.inspection)
			} else if match.waiting {
				Label("Time saved", systemImage: "checkmark.circle.fill").foregroundStyle(Palette.chart)
			}
		}
		.allowsHitTesting(session.error != nil && session.pending != nil)
	}

	private func summary(compact: Bool) -> some View {
		VStack(spacing: Spacing.l) {
			MatchScore(match: match).fadesWhileTiming(timer)
			rounds(compact: compact)
		}
		.allowsHitTesting(false)
	}

	private func rounds(compact: Bool) -> some View {
		VStack(spacing: Spacing.m) {
			if match.opponent.disconnected {
				Text("Opponent disconnected").foregroundStyle(Palette.waiting)
			} else if match.opponent.finishedRound {
				Label("Opponent finished", systemImage: "checkmark.circle").foregroundStyle(Palette.chart)
			}
			if match.completed > 0 {
				MatchRounds(match: match, limit: compact ? 2 : 4)
			} else if !session.scramble.isEmpty && !match.waiting && session.pending == nil {
				ScrambleDrawingView(scramble: session.scramble, scrambleTypeID: "333")
					.frame(height: compact ? 86 : 126)
			}
		}
		.font(.footnote)
		.fadesWhileTiming(timer)
		.allowsHitTesting(false)
	}
}
