import CubeDeskCore
import SwiftUI
import UIKit

extension SolveTableController {
	override func tableView(
		_ tableView: UITableView, leadingSwipeActionsConfigurationForRowAt path: IndexPath
	) -> UISwipeActionsConfiguration? {
		guard let solve = contents?.solve(at: path) else { return nil }
		return UISwipeActionsConfiguration(actions: [
			penaltyAction(.plusTwo, "+2", UIColor(Palette.orange), solve),
			penaltyAction(.dnf, "DNF", UIColor(white: 0.25, alpha: 1), solve),
		])
	}

	override func tableView(
		_ tableView: UITableView, trailingSwipeActionsConfigurationForRowAt path: IndexPath
	) -> UISwipeActionsConfiguration? {
		guard let solve = contents?.solve(at: path) else { return nil }
		let delete = UIContextualAction(style: .destructive, title: "Delete") { [weak self] _, _, finish in
			finish(self?.actions?.delete(solve) == true)
		}
		delete.image = UIImage(systemName: "trash")
		delete.backgroundColor = UIColor(Palette.danger)
		return UISwipeActionsConfiguration(actions: [delete])
	}

	private func penaltyAction(
		_ penalty: Solve.Penalty, _ title: String, _ color: UIColor, _ solve: Solve
	) -> UIContextualAction {
		let isActive = solve.penalty == penalty
		let action = UIContextualAction(style: .normal, title: isActive ? "Clear \(title)" : title) {
			[weak self] _, _, finish in
			self?.actions?.setPenalty(solve, isActive ? .none : penalty)
			finish(true)
		}
		action.backgroundColor = color
		return action
	}

	override func tableView(
		_ tableView: UITableView, contextMenuConfigurationForRowAt path: IndexPath, point: CGPoint
	) -> UIContextMenuConfiguration? {
		guard !isEditing, let solve = contents?.solve(at: path) else { return nil }
		return UIContextMenuConfiguration(identifier: solve.id as NSString, previewProvider: nil) { [weak self] _ in
			self?.menu(for: solve)
		}
	}

	private func menu(for solve: Solve) -> UIMenu {
		let penalties = [(Solve.Penalty.none, "OK"), (.plusTwo, "+2"), (.dnf, "DNF")].map { penalty, title in
			UIAction(title: title, state: solve.penalty == penalty ? .on : .off) { [weak self] _ in
				self?.actions?.setPenalty(solve, penalty)
			}
		}
		let edits = [
			UIAction(
				title: "Copy scramble", image: UIImage(systemName: "doc.on.doc"),
				attributes: solve.scramble.isEmpty ? .disabled : []
			) { _ in
				UIPasteboard.general.string = solve.scramble
			},
			UIAction(title: "Move to session", image: UIImage(systemName: "square.stack")) { [weak self] _ in
				self?.actions?.move(solve)
			},
			UIAction(title: "Change event", image: UIImage(systemName: "cube")) { [weak self] _ in
				self?.actions?.changeEvent(solve)
			},
			UIAction(title: "Select", image: UIImage(systemName: "checkmark.circle")) { [weak self] _ in
				self?.actions?.select(solve)
			},
		]
		let delete = UIAction(title: "Delete", image: UIImage(systemName: "trash"), attributes: .destructive) {
			[weak self] _ in
			_ = self?.actions?.delete(solve)
		}
		return UIMenu(title: style?.description(solve) ?? "", children: [
			UIMenu(options: .displayInline, preferredElementSize: .small, children: penalties),
			UIMenu(options: .displayInline, children: edits),
			UIMenu(options: .displayInline, children: [delete]),
		])
	}
}
