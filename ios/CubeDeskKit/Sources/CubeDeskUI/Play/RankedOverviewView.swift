import CubeDeskCore
import CubeDeskData
import SwiftUI

struct RankedOverviewView: View {
	let overview: RankedOverview
	@Environment(\.dynamicTypeSize) private var typeSize

	private var played: Int { overview.wins + overview.losses }
	private var winRate: String {
		guard played > 0 else { return "—" }
		let percentage = 100 * Double(overview.wins) / Double(played)
		return "\(Int(percentage.rounded()))%"
	}

	var body: some View {
		VStack(spacing: Spacing.l) {
			StatsSection("3×3 Elo") {
				rating
				Hairline()
				let column = GridItem(.flexible(), spacing: Spacing.s)
				LazyVGrid(columns: Array(repeating: column, count: typeSize.isAccessibilitySize ? 2 : 4), spacing: Spacing.l) {
					figure("Matches", CountText.number(played))
					figure("Wins", CountText.number(overview.wins))
					figure("Losses", CountText.number(overview.losses))
					figure("Win rate", winRate)
				}
			}
			StatsSection("Recent matches") {
				if overview.matches.isEmpty {
					Text("Your scores and Elo changes will appear here after your first ranked match.")
						.font(.subheadline)
						.foregroundStyle(Palette.secondaryText)
				} else {
					VStack(spacing: 0) {
						ForEach(overview.matches) { match in
							if match.id != overview.matches.first?.id { Hairline() }
							RankedMatchRow(match: match)
						}
					}
					.padding(.vertical, -Spacing.s)
				}
			}
		}
	}

	private var rating: some View {
		let changes = overview.matches.reversed().compactMap(\.eloChange)
		let layout = typeSize.isAccessibilitySize
			? AnyLayout(VStackLayout(alignment: .leading, spacing: Spacing.m))
			: AnyLayout(HStackLayout(spacing: Spacing.l))
		return layout {
			HeroFigure(value: CountText.number(overview.elo), name: "3×3 Elo") {
				if changes.isEmpty {
					Text(played == 0 ? "Starting rating" : "Current rating")
				} else {
					let total = signedChange(changes.reduce(0, +))
					Text(changes.count == 1 ? "\(total) last match" : "\(total) in \(changes.count) matches")
				}
			}
			if !changes.isEmpty {
				let points = changes.reduce(into: [0.0]) { $0.append(($0.last ?? 0) + Double($1)) }
				let low = points.min() ?? 0
				let high = points.max() ?? 0
				ModuleLine(times: points, low: low == high ? -1 : low, high: low == high ? 1 : high)
					.frame(height: 64)
					.accessibilityLabel("Recent Elo changes, oldest first")
					.accessibilityValue(changes.map(signedChange).joined(separator: ", "))
			}
		}
	}

	private func figure(_ label: String, _ value: String) -> some View {
		VStack(spacing: Spacing.xs) {
			Text(value).numerals(18, relativeTo: .headline).contentTransition(.numericText())
			Text(label).font(.footnote).foregroundStyle(Palette.secondaryText)
		}
		.lineLimit(1)
		.minimumScaleFactor(0.7)
		.accessibilityElement(children: .combine)
	}
}

private struct RankedMatchRow: View {
	let match: RankedOverview.Match
	@Environment(\.dynamicTypeSize) private var typeSize

	var body: some View {
		let layout = typeSize.isAccessibilitySize
			? AnyLayout(VStackLayout(alignment: .leading, spacing: Spacing.xs))
			: AnyLayout(HStackLayout(spacing: Spacing.m))
		HStack(spacing: Spacing.m) {
			if !typeSize.isAccessibilitySize { Monogram(name: match.opponentName ?? "?") }
			layout {
				VStack(alignment: .leading, spacing: Spacing.xs) {
					Text(match.opponentName ?? "Opponent unavailable").lineLimit(1)
					if let date = match.date {
						Text(DateText.relative(date)).font(.caption).foregroundStyle(Palette.secondaryText)
					}
				}
				.frame(maxWidth: .infinity, alignment: .leading)
				VStack(alignment: typeSize.isAccessibilitySize ? .leading : .trailing, spacing: Spacing.xs) {
					HStack(spacing: Spacing.xs) {
						Text(match.won ? "Won" : "Lost").foregroundStyle(match.won ? Palette.green : Palette.red)
						if let result { Text(result).font(.footnote) }
					}
					Text(elo).font(.caption).foregroundStyle(Palette.secondaryText)
				}
				.layoutPriority(1)
			}
			.frame(maxWidth: .infinity, alignment: .leading)
		}
		.font(.system(.subheadline, weight: .medium))
		.monospacedDigit()
		.foregroundStyle(Palette.text)
		.padding(.vertical, Spacing.m)
		.accessibilityElement(children: .combine)
	}

	private var result: String? {
		switch match.reason {
		case nil, "SCORE": match.score?.map(String.init).joined(separator: "–")
		case "RESIGNATION": "by resignation"
		default: "by forfeit"
		}
	}

	private var elo: String {
		if match.refunded { return "Elo refunded" }
		guard let change = match.eloChange else { return "Elo —" }
		return "\(signedChange(change)) Elo"
	}
}

private func signedChange(_ value: Int) -> String {
	value.formatted(.number.sign(strategy: .always(includingZero: false)))
}
