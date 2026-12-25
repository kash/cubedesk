import CubeDeskCore
import SwiftUI
import UIKit

final class SolveCell: UITableViewCell {
	static let identifier = "solve"

	private enum Color {
		static let text = UIColor(Palette.text)
		static let secondary = UIColor(Palette.secondaryText)
		static let tertiary = UIColor(Palette.tertiaryText)
		static let danger = UIColor(Palette.danger)
		static let penalty = UIColor(Palette.orange)
		static let record = UIColor(Palette.green)
		static let selected = UIColor(Palette.surface)
	}

	private let timeLabel = UILabel()
	private let noteLabel = UILabel()
	private let recordLabel = UILabel()
	private let detailLabel = UILabel()
	private let dateLabel = UILabel()
	private let cubeIcon = UIImageView(image: UIImage(systemName: "cube"))
	private var metrics: SolveRowMetrics?

	override init(style: CellStyle, reuseIdentifier: String?) {
		super.init(style: style, reuseIdentifier: reuseIdentifier)
		backgroundColor = .clear
		let background = UIView()
		background.backgroundColor = Color.selected
		selectedBackgroundView = background
		multipleSelectionBackgroundView = background
		tintColor = Color.tertiary
		detailLabel.textColor = Color.secondary
		dateLabel.textColor = Color.tertiary
		recordLabel.textColor = Color.record
		recordLabel.text = "PB"
		cubeIcon.tintColor = Color.tertiary
		cubeIcon.contentMode = .scaleAspectFit
		for view in [timeLabel, noteLabel, recordLabel, detailLabel, dateLabel, cubeIcon] {
			contentView.addSubview(view)
		}
		isAccessibilityElement = true
	}

	required init?(coder: NSCoder) {
		nil
	}

	func configure(_ solve: Solve, style: SolveRowStyle, metrics: SolveRowMetrics) {
		if metrics != self.metrics {
			self.metrics = metrics
			timeLabel.font = metrics.timeFont
			noteLabel.font = metrics.noteFont
			recordLabel.font = metrics.noteFont
			detailLabel.font = metrics.detailFont
			dateLabel.font = metrics.detailFont
			cubeIcon.preferredSymbolConfiguration = UIImage.SymbolConfiguration(font: metrics.detailFont, scale: .small)
		}
		timeLabel.text = style.time(solve)
		timeLabel.textColor = solve.dnf ? Color.danger : Color.text
		switch solve.penalty {
		case .none: noteLabel.text = nil
		case .plusTwo:
			noteLabel.text = "+2"
			noteLabel.textColor = Color.penalty
		case .dnf:
			noteLabel.text = TimeFormat.string(solve.rawTime, decimals: style.decimals)
			noteLabel.textColor = Color.tertiary
		}
		recordLabel.isHidden = !style.records.contains(solve.id)
		detailLabel.text = style.showsDetails ? style.details(solve) : nil
		dateLabel.text = style.date(solve)
		cubeIcon.isHidden = !solve.isSmartCube
		accessibilityLabel = accessibilityText(solve)
		setNeedsLayout()
	}

	override func layoutSubviews() {
		super.layoutSubviews()
		guard let metrics else { return }
		let bounds = contentView.bounds
		let left = isEditing ? Spacing.s : Spacing.l
		let right = bounds.width - Spacing.l
		var y = SolveRowMetrics.padding

		let dateSize = dateLabel.intrinsicContentSize
		let firstLineEnd = metrics.isStacked ? right : right - dateSize.width - Spacing.m
		let baseline = y + metrics.timeFont.ascender
		var x = left
		let noteWidth = noteLabel.text == nil ? 0 : noteLabel.intrinsicContentSize.width + Spacing.s
		let recordWidth = recordLabel.isHidden ? 0 : recordLabel.intrinsicContentSize.width + Spacing.s
		let timeWidth = min(timeLabel.intrinsicContentSize.width, max(0, firstLineEnd - left - noteWidth - recordWidth))
		timeLabel.frame = CGRect(x: x, y: y, width: timeWidth, height: metrics.timeFont.lineHeight)
		x += timeWidth + Spacing.s
		for label in [noteLabel, recordLabel] where !label.isHidden && label.text != nil {
			let width = label.intrinsicContentSize.width
			label.frame = CGRect(
				x: x, y: baseline - metrics.noteFont.ascender, width: width, height: metrics.noteFont.lineHeight
			)
			x += width + Spacing.s
		}
		y += metrics.timeFont.lineHeight + SolveRowMetrics.lineSpacing

		let iconSize = cubeIcon.isHidden ? .zero : cubeIcon.intrinsicContentSize
		if metrics.isStacked {
			if metrics.showsDetails {
				detailLabel.frame = CGRect(x: left, y: y, width: right - left, height: metrics.detailFont.lineHeight)
				y += metrics.detailFont.lineHeight + SolveRowMetrics.lineSpacing
			}
			dateLabel.frame = CGRect(
				x: left, y: y, width: min(dateSize.width, right - left - iconSize.width - Spacing.s),
				height: metrics.detailFont.lineHeight
			)
			cubeIcon.frame = CGRect(
				x: dateLabel.frame.maxX + Spacing.s, y: dateLabel.frame.midY - iconSize.height / 2,
				width: iconSize.width, height: iconSize.height
			)
			return
		}

		dateLabel.frame = CGRect(
			x: right - dateSize.width, y: baseline - metrics.detailFont.ascender,
			width: dateSize.width, height: metrics.detailFont.lineHeight
		)
		if metrics.showsDetails {
			let iconSpace = cubeIcon.isHidden ? 0 : iconSize.width + Spacing.s
			detailLabel.frame = CGRect(
				x: left, y: y, width: right - left - iconSpace, height: metrics.detailFont.lineHeight
			)
			cubeIcon.frame = CGRect(
				x: right - iconSize.width, y: detailLabel.frame.midY - iconSize.height / 2,
				width: iconSize.width, height: iconSize.height
			)
		} else {
			cubeIcon.frame = CGRect(
				x: x, y: timeLabel.frame.midY - iconSize.height / 2, width: iconSize.width, height: iconSize.height
			)
		}
	}

	private func accessibilityText(_ solve: Solve) -> String {
		[
			timeLabel.text,
			solve.penalty == .plusTwo ? "plus two" : nil,
			recordLabel.isHidden ? nil : "personal best",
			detailLabel.text?.replacing(" · ", with: ", "),
			cubeIcon.isHidden ? nil : "smart cube",
			dateLabel.text,
		]
		.compactMap(\.self)
		.joined(separator: ", ")
	}
}
