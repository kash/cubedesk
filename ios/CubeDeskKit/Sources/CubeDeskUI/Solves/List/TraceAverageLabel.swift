import CubeDeskCore
import SwiftUI
import UIKit

final class TraceAverageLabel: UIControl {
	private static let bottom: CGFloat = 4

	private let timeLabel = UILabel()
	private let nameLabel = UILabel()

	override init(frame: CGRect) {
		super.init(frame: frame)
		timeLabel.textColor = UIColor(Palette.text)
		nameLabel.textColor = UIColor(Palette.secondaryText)
		addSubview(timeLabel)
		addSubview(nameLabel)
		isAccessibilityElement = true
		accessibilityTraits = .button
		accessibilityHint = "Shows stats"
	}

	required init?(coder: NSCoder) {
		nil
	}

	override var isHighlighted: Bool {
		didSet { alpha = isHighlighted ? 0.5 : 1 }
	}

	func show(_ average: String?, name: String, metrics: SolveRowMetrics) {
		timeLabel.font = Numerals.uiFont(size: (metrics.timeFont.pointSize * 0.65).rounded())
		nameLabel.font = metrics.noteFont
		timeLabel.text = average
		nameLabel.text = name
		accessibilityLabel = [name, average].compactMap(\.self).joined(separator: ", ")
		let time = timeLabel.intrinsicContentSize
		let label = nameLabel.intrinsicContentSize
		bounds.size = CGSize(
			width: max(time.width, label.width, ControlHeight.compact),
			height: (timeLabel.font.capHeight + label.height + 6 + Self.bottom).rounded(.up)
		)
		setNeedsLayout()
	}

	override func layoutSubviews() {
		super.layoutSubviews()
		let time = timeLabel.intrinsicContentSize
		let name = nameLabel.intrinsicContentSize
		let nameTop = bounds.height - name.height - Self.bottom
		nameLabel.frame = CGRect(origin: CGPoint(x: (bounds.width - name.width) / 2, y: nameTop), size: name)
		timeLabel.frame = CGRect(
			origin: CGPoint(x: (bounds.width - time.width) / 2, y: nameTop - 3 - timeLabel.font.ascender), size: time
		)
	}
}
