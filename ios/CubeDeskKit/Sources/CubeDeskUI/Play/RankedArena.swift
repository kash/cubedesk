import CubeDeskData
import SwiftUI

struct RankedArena: View {
	let timer: TimerModel
	let session: RankedSession
	let join: () -> Void
	let done: () -> Void
	@Environment(\.scenePhase) private var scenePhase

	var body: some View {
		ZStack {
			Backdrop()
			if let match = session.match {
				if match.ended {
					RankedResult(match: match, join: join, done: done)
				} else {
					MatchTimer(timer: timer, session: session, match: match, done: done)
				}
			} else {
				DotField()
				RankedLobby(session: session, join: join, done: done)
			}
		}
		.task(id: scenePhase == .background ? nil : session.id) {
			if scenePhase != .background { await session.run() }
		}
		.task(id: session.id) { await session.heartbeat() }
		.onAppear { Haptics.shared.prepare() }
		.onChange(of: scenePhase == .active && !session.closed, initial: true) {
			UIApplication.shared.isIdleTimerDisabled = scenePhase == .active && !session.closed
		}
		.onDisappear {
			session.close()
			Haptics.shared.rest()
			UIApplication.shared.isIdleTimerDisabled = false
		}
		.onChange(of: scenePhase) {
			if scenePhase == .background { session.enteredBackground() }
		}
	}
}

private struct RankedLobby: View {
	let session: RankedSession
	let join: () -> Void
	let done: () -> Void
	@Environment(AppModel.self) private var model

	var body: some View {
		GeometryReader { proxy in
			ScrollView {
				VStack(spacing: Spacing.xl) {
					HStack(spacing: Spacing.l) {
						Monogram(name: model.account.account?.username ?? "You")
						Text("VS").font(.footnote.bold()).foregroundStyle(Palette.tertiaryText)
						if case .found(let opponent, _, _) = session.lobby {
							Monogram(name: opponent)
						} else {
							Image(systemName: "person.fill")
								.foregroundStyle(Palette.secondaryText)
								.frame(width: 44, height: 44)
								.overlay { Circle().stroke(Palette.border, style: StrokeStyle(dash: [4, 4])) }
						}
					}
					content
				}
				.multilineTextAlignment(.center)
				.frame(maxWidth: 360)
				.padding(Spacing.xl)
				.frame(maxWidth: .infinity, minHeight: proxy.size.height)
			}
			.scrollBounceBehavior(.basedOnSize)
		}
	}

	@ViewBuilder private var content: some View {
		switch session.lobby {
		case .ended(let message):
			Text(message).font(.title2.bold())
			Button("Join lobby", action: join).buttonStyle(.primary)
			Button("Done", action: done).buttonStyle(.quiet)
		case .starting:
			ProgressView(session.reconnecting ? "Reconnecting…" : "Starting match…")
			if session.reconnecting { Button("Leave", action: done).buttonStyle(.quiet) }
		default:
			VStack(spacing: Spacing.s) {
				switch session.lobby {
				case .joining:
					ProgressView("Joining lobby…")
				case .cooldown(let deadline):
					Text("Joining lobby in").font(.headline)
					Countdown(deadline: deadline)
				case .searching(let since):
					Text("Finding an opponent").font(.title2.bold())
					Text("Ranked 3×3  ·  \(Text(since, style: .timer))")
						.monospacedDigit()
						.foregroundStyle(Palette.secondaryText)
				case .found(let opponent, let deadline, let ready):
					Text(ready ? "Waiting for \(opponent)" : "Play against \(opponent)?")
						.font(.title2.bold())
					Countdown(deadline: deadline)
					if !ready {
						Button("I’m ready", action: session.ready)
							.buttonStyle(.primary)
							.padding(.top, Spacing.l)
					}
				default: EmptyView()
				}
			}
			Button(session.leaving ? "Leaving…" : "Cancel") {
				session.cancel()
				if !session.leaving { done() }
			}
			.buttonStyle(.secondary)
			.disabled(session.leaving)
		}
	}
}

struct Countdown: View {
	let deadline: Date

	var body: some View {
		TimelineView(.periodic(from: .now, by: 1)) { context in
			Text("\(max(0, Int(ceil(deadline.timeIntervalSince(context.date)))))s")
				.monospacedDigit()
				.foregroundStyle(Palette.chart)
		}
	}
}
