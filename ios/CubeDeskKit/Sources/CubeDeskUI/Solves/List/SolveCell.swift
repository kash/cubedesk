import CubeDeskCore
import SwiftUI
import UIKit

final class SolveCell: UITableViewCell {
	static let identifier = "solve"

	private enum Color {
		static let text = UIColor(Palette.text)
		static let secondary = UIColor(Palette.secondaryText)
		static let danger = UIColor(Palette.danger)
		static let penalty = UIColor(Palette.orange)
		static let best = UIColor(Palette.best)
		static let lit = UIColor(Palette.surface)
	}

	let trace = SolveTraceView()
	private let light = UIView()
	private let words = UIView()
	private let timeLabel = UILabel()
	private let noteLabel = UILabel()
	private let dateLabel = UILabel()
	private var metrics: SolveRowMetrics?

	override init(style: CellStyle, reuseIdentifier: String?) {
		super.init(style: style, reuseIdentifier: reuseIdentifier)
		backgroundConfiguration = .clear()
		tintColor = .white
		light.backgroundColor = Color.lit
		light.layer.cornerCurve = .continuous
		light.layer.cornerRadius = 16
		light.alpha = 0
		dateLabel.textColor = Color.secondary
		dateLabel.textAlignment = .right
		for view in [light, trace, words] { contentView.addSubview(view) }
		for view in [timeLabel, noteLabel, dateLabel] { words.addSubview(view) }
		isAccessibilityElement = true
	}

	required init?(coder: NSCoder) {
		nil
	}

	func configure(
		_ solve: Solve, style: SolveRowStyle, showsEvent: Bool, shape: SolveTraceView.Shape, isNewest: Bool,
		metrics: SolveRowMetrics
	) {
		if metrics != self.metrics {
			self.metrics = metrics
			timeLabel.font = metrics.timeFont
			noteLabel.font = metrics.noteFont
			dateLabel.font = metrics.noteFont
		}
		let isBest = style.records.standing.contains(solve.id)
		timeLabel.text = style.time(solve)
		timeLabel.textColor = solve.dnf ? Color.danger : isBest ? Color.best : Color.text
		noteLabel.attributedText = note(solve, style: style, isBest: isBest, showsEvent: showsEvent)
		dateLabel.text = metrics.dateEdge == nil ? nil : solve.startedAt.map(DayText.title)
		trace.show(shape, dot: isBest ? .best : isNewest ? .newest : .plain)
		accessibilityLabel = [
			timeLabel.text, noteLabel.text, showsEvent ? nil : style.event(solve), solve.startedAt.map(DayText.time),
		]
		.compactMap(\.self)
		.joined(separator: ", ")
		setNeedsLayout()
	}

	func setWordsAlpha(_ alpha: CGFloat) {
		if words.alpha != alpha { words.alpha = alpha }
	}

	override func setHighlighted(_ highlighted: Bool, animated: Bool) {
		super.setHighlighted(highlighted, animated: animated)
		updateLight(animated: animated)
	}

	override func setSelected(_ selected: Bool, animated: Bool) {
		super.setSelected(selected, animated: animated)
		updateLight(animated: animated)
	}

	override func layoutSubviews() {
		super.layoutSubviews()
		guard let metrics else { return }
		let origin = contentView.frame.minX
		let height = contentView.bounds.height
		let width = bounds.width
		trace.frame = CGRect(x: -origin, y: 0, width: width, height: height)
		words.frame = trace.frame
		light.frame = CGRect(
			x: metrics.left - 14 - origin, y: 1, width: metrics.trace.upperBound - metrics.left + 33, height: height - 2
		)

		let left = isEditing ? max(origin + Spacing.xs, metrics.left) : metrics.left
		let limit = metrics.trace.lowerBound - 10
		let time = timeLabel.intrinsicContentSize
		let timeWidth = min(time.width, limit - left)
		let noteHeight = metrics.isStacked && noteLabel.attributedText != nil ? metrics.noteFont.lineHeight + 4 : 0
		let baseline = ((height - noteHeight + metrics.timeFont.capHeight) / 2).rounded()
		timeLabel.frame = CGRect(
			x: left, y: baseline - metrics.timeFont.ascender, width: timeWidth, height: metrics.timeFont.lineHeight
		)
		let noteLeft = metrics.isStacked ? left : left + timeWidth + 8
		noteLabel.frame = CGRect(
			x: noteLeft, y: (metrics.isStacked ? baseline + 4 : baseline - metrics.noteFont.ascender),
			width: max(0, limit - noteLeft), height: metrics.noteFont.lineHeight
		)
		if let edge = metrics.dateEdge {
			dateLabel.frame = CGRect(
				x: metrics.trace.upperBound, y: (height - metrics.noteFont.lineHeight) / 2,
				width: edge - metrics.trace.upperBound, height: metrics.noteFont.lineHeight
			)
		}
	}

	private func updateLight(animated: Bool) {
		let isLit = isHighlighted || isSelected
		trace.setLit(isLit, animated: animated)
		UIView.animate(withDuration: isLit ? 0 : 0.3, delay: 0, options: [.allowUserInteraction, .beginFromCurrentState]) {
			self.light.alpha = isLit ? 1 : 0
		}
	}

	private func note(_ solve: Solve, style: SolveRowStyle, isBest: Bool, showsEvent: Bool) -> NSAttributedString? {
		var words: [(String, UIColor)] = []
		if isBest { words.append(("Best", Color.best)) }
		if style.records.beaten.contains(solve.id) { words.append(("Was best", Color.secondary)) }
		switch solve.penalty {
		case .none: break
		case .plusTwo: words.append(("+2", Color.penalty))
		case .dnf: words.append((style.rawTime(solve), Color.secondary))
		}
		if showsEvent { words.append((style.event(solve), Color.secondary)) }
		if words.isEmpty { return nil }
		let text = NSMutableAttributedString()
		for (index, word) in words.enumerated() {
			text.append(NSAttributedString(
				string: index == 0 ? word.0 : "  \(word.0)", attributes: [.foregroundColor: word.1]
			))
		}
		return text
	}
}
