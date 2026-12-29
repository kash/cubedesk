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
		static let best = UIColor(Palette.best)
		static let line = UIColor(Palette.line)
		static let lit = UIColor(Palette.surface)
	}

	private let timeLabel = UILabel()
	private let wordLabel = UILabel()
	private let detailLabel = UILabel()
	private let cubeMark = UIImageView(image: UIImage(systemName: "cube"))
	private let drawing = UIImageView()
	private let line = UIView()
	private var metrics: SolveRowMetrics?
	private var thumbnail: ScrambleThumbnails.Key?
	private var loading: Task<Void, Never>?

	override init(style: CellStyle, reuseIdentifier: String?) {
		super.init(style: style, reuseIdentifier: reuseIdentifier)
		backgroundColor = .black
		tintColor = UIColor(white: 0.45, alpha: 1)
		let light = UIView()
		light.backgroundColor = Color.lit
		selectedBackgroundView = light
		let selected = UIView()
		selected.backgroundColor = Color.lit
		multipleSelectionBackgroundView = selected
		detailLabel.textColor = Color.secondary
		cubeMark.tintColor = Color.tertiary
		cubeMark.contentMode = .center
		line.backgroundColor = Color.line
		for view in [timeLabel, wordLabel, detailLabel, cubeMark, drawing, line] { contentView.addSubview(view) }
		isAccessibilityElement = true
		accessibilityTraits = .button
	}

	required init?(coder: NSCoder) {
		nil
	}

	func configure(
		_ solve: Solve, details: String, style: SolveRowStyle, metrics: SolveRowMetrics, thumbnails: ScrambleThumbnails
	) {
		contentView.isHidden = false
		if metrics != self.metrics {
			self.metrics = metrics
			timeLabel.font = metrics.timeFont
			wordLabel.font = metrics.wordFont
			detailLabel.font = metrics.detailFont
			cubeMark.preferredSymbolConfiguration = UIImage.SymbolConfiguration(font: metrics.detailFont, scale: .small)
		}
		let isRecord = style.records.contains(solve.id)
		timeLabel.text = style.time(solve)
		timeLabel.textColor = solve.dnf ? Color.danger : Color.text
		wordLabel.attributedText = words(solve, style: style, isRecord: isRecord)
		detailLabel.text = details
		cubeMark.isHidden = !solve.isSmartCube
		let spoken: [String?] = [
			solve.dnf ? "Did not finish, \(style.rawTime(solve))" : timeLabel.text,
			solve.penalty == .plusTwo ? "plus two" : nil, isRecord ? "personal best" : nil, details,
			solve.isSmartCube ? "smart cube" : nil,
		]
		accessibilityLabel = spoken.compactMap(\.self).joined(separator: ", ")
		show(solve.thumbnail(style: style, metrics: metrics), from: thumbnails)
		setNeedsLayout()
	}

	override func layoutSubviews() {
		super.layoutSubviews()
		guard let metrics else { return }
		let bounds = contentView.bounds
		let left = isEditing ? Spacing.s : Spacing.margin
		let right = bounds.width - Spacing.margin
		let size = metrics.drawingSize
		drawing.frame = CGRect(x: right - size, y: (bounds.height - size) / 2, width: size, height: size)
		let end = drawing.frame.minX - Spacing.m

		let text = metrics.timeFont.lineHeight + 1 + metrics.detailFont.lineHeight
		let top = ((bounds.height - text) / 2).rounded()
		let mark = cubeMark.isHidden ? 0 : cubeMark.intrinsicContentSize.width + Spacing.s
		let time = min(timeLabel.intrinsicContentSize.width, end - left - mark)
		timeLabel.frame = CGRect(x: left, y: top, width: time, height: metrics.timeFont.lineHeight)
		var x = left + time + 7
		if wordLabel.attributedText != nil {
			let width = min(wordLabel.intrinsicContentSize.width, max(0, end - x - mark))
			wordLabel.frame = CGRect(
				x: x, y: top + metrics.timeFont.ascender - metrics.wordFont.ascender, width: width,
				height: metrics.wordFont.lineHeight
			)
			x += width + 7
		}
		cubeMark.frame = CGRect(x: x, y: top, width: max(0, mark - Spacing.s), height: metrics.timeFont.lineHeight)
		detailLabel.frame = CGRect(
			x: left, y: timeLabel.frame.maxY + 1, width: end - left, height: metrics.detailFont.lineHeight
		)
		line.frame = CGRect(x: left, y: bounds.height - 1, width: right - left, height: 1)
	}

	private func show(_ key: ScrambleThumbnails.Key?, from thumbnails: ScrambleThumbnails) {
		if key == thumbnail { return }
		thumbnail = key
		loading?.cancel()
		loading = nil
		drawing.image = nil
		guard let key else { return }
		if let image = thumbnails.cached(key) {
			drawing.image = image
			return
		}
		loading = Task { [weak self] in
			let image = await thumbnails.image(key)
			if !Task.isCancelled { self?.drawing.image = image }
		}
	}

	private func words(_ solve: Solve, style: SolveRowStyle, isRecord: Bool) -> NSAttributedString? {
		var words: [(String, UIColor)] = []
		switch solve.penalty {
		case .none: break
		case .plusTwo: words.append(("+2", Color.penalty))
		case .dnf: words.append((style.rawTime(solve), Color.secondary))
		}
		if isRecord { words.append(("PB", Color.best)) }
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

extension Solve {
	@MainActor
	func thumbnail(style: SolveRowStyle, metrics: SolveRowMetrics) -> ScrambleThumbnails.Key? {
		guard !scramble.isEmpty, let type = style.scrambleTypes[eventType], type != "none", type != "clock" else { return nil }
		return ScrambleThumbnails.Key(
			scramble: scramble, scrambleType: type, size: metrics.drawingSize, scale: metrics.scale
		)
	}
}
