import CubeDeskCore
import CubeDeskData
import SwiftUI

struct MatchScore: View {
	let match: RankedMatch

	var body: some View {
		HStack(spacing: Spacing.m) {
			player("You", score: match.score)
			Text("\(match.score) – \(match.opponentScore)")
				.numerals(30)
				.lineLimit(1)
				.contentTransition(.numericText())
			player(match.opponent.name, score: match.opponentScore)
		}
		.dynamicTypeSize(...DynamicTypeSize.xxLarge)
		.padding(Spacing.l)
		.panel()
	}

	private func player(_ name: String, score: Int) -> some View {
		VStack(spacing: Spacing.s) {
			Text(name)
				.font(.system(.subheadline, weight: .semibold))
				.lineLimit(1)
				.minimumScaleFactor(0.75)
			HStack(spacing: 5) {
				ForEach(0..<3) { point in
					Capsule()
						.fill(point < score ? Palette.chart : Palette.raised)
						.frame(width: 18, height: 5)
				}
			}
		}
		.frame(maxWidth: .infinity)
	}
}

struct MatchRounds: View {
	let match: RankedMatch
	var limit: Int?

	var body: some View {
		VStack(spacing: Spacing.s) {
			ForEach(max(0, match.completed - (limit ?? match.completed))..<match.completed, id: \.self) { index in
				let mine = match.me.solves[index]
				let other = match.opponent.solves[index]
				HStack(spacing: Spacing.s) {
					time(mine, won: mine.beats(other))
					Text("Round \(index + 1)")
						.font(.footnote)
						.foregroundStyle(Palette.secondaryText)
					time(other, won: other.beats(mine))
				}
				.accessibilityElement(children: .ignore)
				.accessibilityLabel(
					"Round \(index + 1), you \(TimeFormat.string(mine.time, decimals: 3)), \(match.opponent.name) \(TimeFormat.string(other.time, decimals: 3))"
				)
				.accessibilityValue(mine.beats(other) ? "Won" : other.beats(mine) ? "Lost" : "Tie")
			}
		}
		.lineLimit(1)
		.minimumScaleFactor(0.75)
		.padding(.vertical, Spacing.m)
		.panel()
	}

	private func time(_ solve: RankedMatch.Time, won: Bool) -> some View {
		let value = TimeFormat.string(solve.time, decimals: 3)
		return Text(value + (solve.plus_two ? "+" : ""))
			.numerals(16, weight: .medium, relativeTo: .body)
			.foregroundStyle(won ? Palette.chart : Palette.text)
			.frame(maxWidth: .infinity)
	}
}

struct RankedResult: View {
	let match: RankedMatch
	let join: () -> Void
	let done: () -> Void

	var body: some View {
		GeometryReader { proxy in
			ScrollView {
				VStack(spacing: Spacing.l) {
					Image(systemName: match.won ? "trophy.fill" : "flag.checkered")
						.font(.largeTitle)
						.foregroundStyle(match.won ? Palette.yellow : Palette.secondaryText)
					Text(match.aborted ? "Match cancelled" : match.won ? "You won!" : "You lost")
						.font(.largeTitle.bold())
					if let reason {
						Text(reason).font(.subheadline).foregroundStyle(Palette.secondaryText)
					}
					if let rating = match.rating {
						HStack {
							Text("\(rating.player_new_elo_rating) Elo")
							Text(rating.elo_change.formatted(.number.sign(strategy: .always())))
								.foregroundStyle(match.won ? Palette.green : Palette.red)
						}
						.font(.title3.bold())
						.monospacedDigit()
					}
					MatchScore(match: match)
					if match.completed > 0 { MatchRounds(match: match) }
					Button("Join lobby", action: join).buttonStyle(.primary).padding(.top, Spacing.s)
					Button("Done", action: done).buttonStyle(.secondary)
				}
				.multilineTextAlignment(.center)
				.frame(maxWidth: 440)
				.padding(Spacing.margin)
				.frame(maxWidth: .infinity, minHeight: proxy.size.height)
			}
			.scrollBounceBehavior(.basedOnSize)
		}
		.onAppear { if match.won { Haptics.shared.celebrate() } }
	}

	private var reason: String? {
		if match.aborted { return "Your Elo hasn’t changed." }
		switch match.reason {
		case "RESIGNATION": return match.won ? "Opponent resigned" : "You resigned"
		case "DISCONNECT": return match.won ? "Opponent disconnected" : "You disconnected"
		case "INACTIVITY", "SOLVE_TIMEOUT": return match.won ? "Opponent ran out of time" : "You ran out of time"
		default: return nil
		}
	}
}
