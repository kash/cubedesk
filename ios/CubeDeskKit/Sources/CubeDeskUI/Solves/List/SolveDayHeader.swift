import CubeDeskCore
import SwiftUI
import UIKit

final class SolveDayHeader: UITableViewHeaderFooterView {
	static let identifier = "day"
	private static let bottom: CGFloat = 8

	let trace = SolveTraceView()
	private let words = UIView()
	private let titleLabel = UILabel()
	private let timeLabel = UILabel()
	private let countLabel = UILabel()
	private var metrics: SolveRowMetrics?
	private var moment: Date?

	override init(reuseIdentifier: String?) {
		super.init(reuseIdentifier: reuseIdentifier)
		backgroundConfiguration = .clear()
		titleLabel.textColor = UIColor(Palette.text)
		timeLabel.textColor = UIColor(Palette.secondaryText)
		countLabel.textColor = UIColor(Palette.secondaryText)
		contentView.addSubview(trace)
		contentView.addSubview(words)
		for label in [titleLabel, timeLabel, countLabel] { words.addSubview(label) }
		isUserInteractionEnabled = false
		isAccessibilityElement = true
		accessibilityTraits = .header
	}

	required init?(coder: NSCoder) {
		nil
	}

	func configure(_ section: SolveListContents.Section, shape: SolveTraceView.Shape, metrics: SolveRowMetrics) {
		if metrics != self.metrics {
			self.metrics = metrics
			titleLabel.font = metrics.titleFont
			timeLabel.font = Self.clockFont(metrics.titleFont)
			countLabel.font = metrics.noteFont
		}
		titleLabel.text = section.day.map(DayText.title) ?? "No date"
		countLabel.text = CountText.solves(section.rows.count)
		accessibilityLabel = "\(titleLabel.text ?? ""), \(countLabel.text ?? "")"
		trace.show(shape)
		setNeedsLayout()
	}

	func show(time: Date?) {
		if time == moment { return }
		moment = time
		let text = time.map(DayText.time)
		if text == timeLabel.text { return }
		timeLabel.text = text
		setNeedsLayout()
	}

	func setPinned(_ isPinned: Bool, wordsAlpha: CGFloat) {
		if trace.isHidden != isPinned { trace.isHidden = isPinned }
		if words.alpha != wordsAlpha { words.alpha = wordsAlpha }
	}

	override func layoutSubviews() {
		super.layoutSubviews()
		guard let metrics else { return }
		let frame = CGRect(x: -contentView.frame.minX, y: 0, width: bounds.width, height: bounds.height)
		trace.frame = frame
		words.frame = frame
		let countTop = frame.height - Self.bottom - metrics.noteFont.lineHeight
		countLabel.frame = CGRect(
			x: metrics.left, y: countTop, width: metrics.trace.lowerBound - metrics.left, height: metrics.noteFont.lineHeight
		)
		let title = titleLabel.intrinsicContentSize
		titleLabel.frame = CGRect(x: metrics.left, y: countTop - title.height - 1, width: title.width, height: title.height)
		timeLabel.frame = CGRect(
			x: titleLabel.frame.maxX + 6, y: titleLabel.frame.minY,
			width: max(0, metrics.trace.lowerBound - titleLabel.frame.maxX - 6), height: title.height
		)
	}

	private static func clockFont(_ font: UIFont) -> UIFont {
		.monospacedDigitSystemFont(ofSize: font.pointSize, weight: .medium)
	}
}
