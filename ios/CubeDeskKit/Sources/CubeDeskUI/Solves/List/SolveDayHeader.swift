import CubeDeskCore
import SwiftUI
import UIKit

final class SolveDayHeader: UITableViewHeaderFooterView {
	static let identifier = "day"
	static let padding: CGFloat = 8

	private let titleLabel = UILabel()
	private let countLabel = UILabel()

	override init(reuseIdentifier: String?) {
		super.init(reuseIdentifier: reuseIdentifier)
		var background = UIBackgroundConfiguration.clear()
		background.backgroundColor = UIColor(Palette.canvas).withAlphaComponent(0.94)
		backgroundConfiguration = background
		titleLabel.textColor = UIColor(Palette.secondaryText)
		countLabel.textColor = UIColor(Palette.tertiaryText)
		contentView.addSubview(titleLabel)
		contentView.addSubview(countLabel)
		accessibilityTraits = .header
		isAccessibilityElement = true
	}

	required init?(coder: NSCoder) {
		nil
	}

	static func font(_ weight: UIFont.Weight, _ traits: UITraitCollection) -> UIFont {
		let base = UIFont.preferredFont(forTextStyle: .footnote, compatibleWith: traits)
		return .monospacedDigitSystemFont(ofSize: base.pointSize, weight: weight)
	}

	func configure(_ section: SolveListContents.Section, traits: UITraitCollection) {
		titleLabel.font = Self.font(.semibold, traits)
		countLabel.font = Self.font(.regular, traits)
		titleLabel.text = section.day.map(Self.title) ?? "No date"
		countLabel.text = CountText.number(section.rows.count)
		accessibilityLabel = "\(titleLabel.text ?? ""), \(CountText.solves(section.rows.count))"
		setNeedsLayout()
	}

	override func layoutSubviews() {
		super.layoutSubviews()
		let left = contentView.safeAreaInsets.left + Spacing.l
		let right = contentView.bounds.width - contentView.safeAreaInsets.right - Spacing.l
		let count = countLabel.intrinsicContentSize
		let height = contentView.bounds.height
		countLabel.frame = CGRect(x: right - count.width, y: 0, width: count.width, height: height)
		titleLabel.frame = CGRect(x: left, y: 0, width: max(0, right - count.width - Spacing.m - left), height: height)
	}

	private static func title(_ day: Date) -> String {
		let calendar = Calendar.current
		if calendar.isDateInToday(day) { return "Today" }
		if calendar.isDateInYesterday(day) { return "Yesterday" }
		let style = Date.FormatStyle.dateTime.weekday(.abbreviated).month(.wide).day()
		return calendar.isDate(day, equalTo: .now, toGranularity: .year)
			? day.formatted(style) : day.formatted(style.year())
	}
}
