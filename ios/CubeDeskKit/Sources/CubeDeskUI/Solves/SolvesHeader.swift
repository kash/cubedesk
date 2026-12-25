import CubeDeskCore
import SwiftUI

struct SolvesHeader: View {
	@Bindable var list: SolveListModel
	let session: Session?
	let openSessions: () -> Void
	let showStats: () -> Void
	@Environment(AppModel.self) private var model

	var body: some View {
		if list.isSelecting {
			ScreenHeader(selectionTitle, subtitle: name, trailing: {
				HStack(spacing: Spacing.s) {
					Button(isEverythingSelected ? "Select none" : "Select all") {
						Haptics.shared.select()
						if isEverythingSelected { list.selection.clear() } else { list.selection.selectEverything() }
					}
					.font(.system(size: 15, weight: .semibold))
					.foregroundStyle(Palette.text)
					.buttonStyle(PressFadeStyle())
					.padding(.horizontal, Spacing.l)
					.frame(height: ControlHeight.compact)
					.glass(isInteractive: true)
					IconButton("Done", systemImage: "checkmark") {
						withAnimation(Motion.snappy) { list.isSelecting = false }
					}
				}
				.fixedSize()
			})
		} else {
			ScreenHeader(name, subtitle: subtitle, titleHint: "Shows your sessions", onTitle: openSessions, trailing: {
				HStack(spacing: Spacing.s) {
					if count > 0 || list.query.isFiltering { SolveFilterMenu(list: list) }
					moreMenu
				}
			})
		}
	}

	private var name: String { session.map(\.displayName) ?? "All solves" }

	private var count: Int { list.contents?.solves.count ?? 0 }

	private var isEverythingSelected: Bool { count > 0 && list.selectedCount == count }

	private var selectionTitle: String {
		list.selectedCount == 0 ? "Select solves" : "\(CountText.number(list.selectedCount)) selected"
	}

	private var subtitle: String {
		guard list.contents != nil, model.library.isLoaded else { return "Loading solves" }
		var parts = [CountText.solves(count)]
		if let event = list.query.eventType { parts.append(model.settings.event(id: event)?.name ?? "Deleted event") }
		parts += list.query.activeConditions.map { list.query.title(of: $0) }
		if list.query.order != .newest { parts.append(list.query.order.rawValue.lowercased()) }
		return parts.joined(separator: ", ")
	}

	private var moreMenu: some View {
		Menu {
			Group {
				Button("Select", systemImage: "checkmark.circle") {
					withAnimation(Motion.snappy) { list.isSelecting = true }
				}
				Button("View as text", systemImage: "text.alignleft") {
					list.sheet = .text(title: textTitle, solves: list.contents?.solves ?? [])
				}
				Button("Show stats", systemImage: "chart.bar", action: showStats)
			}
			.disabled(count == 0)
		} label: {
			IconButtonLabel(systemImage: "ellipsis")
		}
		.buttonStyle(.plain)
		.accessibilityLabel("More")
	}

	private var textTitle: String {
		let count = CountText.solves(count)
		if let session { return "\(session.displayName), \(count)" }
		guard let username = model.account.account?.username, !username.isEmpty else { return count }
		return "\(count) by \(username)"
	}
}
