import SwiftUI

/// The measures that all cards share. Colours are in the asset catalogue, by the page's values.
enum Look {
    static let card: CGFloat = 16
    static let edge: CGFloat = 16
    static let gap: CGFloat = 36
    static let row: CGFloat = 18
    /// How long light takes to change.
    static let light = Animation.timingCurve(0.19, 1, 0.22, 1, duration: 0.6)
    static let touch = Animation.timingCurve(0.19, 1, 0.22, 1, duration: 0.36)
}
