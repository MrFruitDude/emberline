import SwiftUI

/// The Emberline station: rendered frames of one object, turned by dragging, with its ember as a
/// separate layer of light. It draws only when something changes, so at rest it costs nothing.
struct StationView: View {
    var ember: Double
    var width: CGFloat

    @Environment(\.colorScheme) private var scheme
    @Environment(\.displayScale) private var scale
    @Environment(\.accessibilityReduceMotion) private var still
    @State private var turn = 0.0
    @State private var from: Double?
    @State private var rolling: Task<Void, Never>?

    private static let frames = 48
    private static let sides = ["Front", "Left side", "Back", "Right side"]

    var body: some View {
        let theme = Pictures.theme(scheme)
        let at = Self.wrap(turn)
        ZStack {
            layer(at == 0 ? "station-\(theme)" : "turn-\(theme)-\(Self.two(at))")
            layer(at == 0 ? "station-\(theme)-glow" : "turn-\(theme)-glow-\(Self.two(at))")
                .blendMode(.plusLighter)
                .opacity(ember)
                .animation(still ? nil : .spring(response: 1.1, dampingFraction: 0.55), value: ember)
        }
        .frame(width: width, height: width)
        .contentShape(.rect)
        .gesture(drag)
        .sensoryFeedback(.selection, trigger: at / 12)
        .accessibilityElement()
        .accessibilityLabel("The Emberline station")
        .accessibilityValue(Self.sides[(at + 6) / 12 % 4])
        .accessibilityAdjustableAction { turn += $0 == .increment ? 6 : -6 }
    }

    private var drag: SidewaysPan {
        SidewaysPan { far in
            rolling?.cancel()
            let start = from ?? turn
            from = start
            turn = start + far * perPoint
        } ended: { speed in
            from = nil
            roll(speed * perPoint)
        }
    }

    private var perPoint: Double { Double(Self.frames) * 0.62 / width }

    /// Let go: it runs on and slows down like something heavy. `speed` is in frames a second.
    private func roll(_ start: Double) {
        guard !still, abs(start) > 3 else { return }
        rolling = Task {
            var speed = start
            var last = ContinuousClock.now
            while abs(speed) > 1.5, !Task.isCancelled {
                try? await Task.sleep(for: .milliseconds(8))
                let now = ContinuousClock.now
                let passed = min(0.05, (now - last) / .seconds(1))
                last = now
                turn += speed * passed
                speed *= exp(-2.6 * passed)
            }
        }
    }

    @ViewBuilder
    private func layer(_ name: String) -> some View {
        if let image = Pictures.image(name, size: min(1200, Int(width * scale))) {
            Image(decorative: image, scale: scale).resizable()
        }
    }

    private static func wrap(_ turn: Double) -> Int { ((Int(turn.rounded()) % frames) + frames) % frames }
    private static func two(_ n: Int) -> String { n < 10 ? "0\(n)" : "\(n)" }
}
