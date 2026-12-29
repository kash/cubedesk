import CubeDeskCore
import SwiftUI
import UIKit

final class SolveDayHeader: UITableViewHeaderFooterView {
	static let identifier = "day"

	private let titleLabel = UILabel()
	private let countLabel = UILabel()
	private let line = CALayer()

	override init(reuseIdentifier: String?) {
		super.init(reuseIdentifier: reuseIdentifier)
		var background = UIBackgroundConfiguration.clear()
		background.backgroundColor = UIColor(Palette.canvas)
		backgroundConfiguration = background
		titleLabel.textColor = UIColor(Palette.secondaryText)
		countLabel.textColor = UIColor(Palette.secondaryText)
		line.backgroundColor = UIColor(Palette.line).cgColor
		line.actions = ["bounds": NSNull(), "position": NSNull()]
		contentView.addSubview(titleLabel)
		contentView.addSubview(countLabel)
		contentView.layer.addSublayer(line)
		isAccessibilityElement = true
		accessibilityTraits = .header
	}

	required init?(coder: NSCoder) {
		nil
	}

	func configure(_ section: SolveListContents.Section, metrics: SolveRowMetrics) {
		titleLabel.font = metrics.wordFont
		countLabel.font = metrics.detailFont
		titleLabel.text = section.day.map(DayText.title) ?? "No date"
		countLabel.text = CountText.number(section.rows.count)
		accessibilityLabel = "\(titleLabel.text ?? ""), \(CountText.solves(section.rows.count))"
		setNeedsLayout()
	}

	override func layoutSubviews() {
		super.layoutSubviews()
		let bounds = contentView.bounds
		let left = contentView.safeAreaInsets.left + Spacing.margin
		let right = bounds.width - contentView.safeAreaInsets.right - Spacing.margin
		let count = countLabel.intrinsicContentSize
		let title = titleLabel.intrinsicContentSize
		let bottom = bounds.height - 8
		countLabel.frame = CGRect(x: right - count.width, y: bottom - count.height, width: count.width, height: count.height)
		titleLabel.frame = CGRect(
			x: left, y: bottom - title.height, width: max(0, right - count.width - Spacing.m - left), height: title.height
		)
		line.frame = CGRect(x: left, y: bounds.height - 1, width: right - left, height: 1)
	}
}
