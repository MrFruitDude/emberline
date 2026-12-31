import SwiftUI

/// A thin bar with its value.
struct Meter: View {
    var value: Double
    var on: Bool

    var body: some View {
        VStack(alignment: .trailing, spacing: 6) {
            Text(value / 100, format: .percent.precision(.fractionLength(0)))
                .font(.caption)
                .monospacedDigit()
                .foregroundStyle(.quiet)
                .contentTransition(.numericText(value: value))
            Capsule().fill(.track)
                .overlay(alignment: .leading) {
                    Capsule().fill(.ink).frame(width: 56 * value / 100)
                }
                .clipShape(.capsule)
                .frame(width: 56, height: 4)
        }
        .opacity(on ? 1 : 0)
        .animation(Look.touch, value: value)
        .accessibilityHidden(true)
    }
}
