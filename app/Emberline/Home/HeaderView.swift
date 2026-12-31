import SwiftUI

/// What is going on at home, in one sentence, with the station under it.
struct HeaderView: View {
    var screen: Face.Screen
    var store: HomeStore

    @ScaledMetric(relativeTo: .largeTitle) private var size = 36

    var body: some View {
        VStack(spacing: 0) {
            Text(screen.sentence)
                .font(.system(size: size, weight: .medium))
                .tracking(-0.035 * size)
                .lineSpacing(-2)
                .multilineTextAlignment(.center)
                .foregroundStyle(.ink)
                .accessibilityAddTraits([.isHeader, .updatesFrequently])
                .frame(maxWidth: 330)
                .padding(.top, 28)
            StationView(ember: screen.ember, width: 400)
                .padding(.top, -14)
                .padding(.bottom, -22)
                .padding(.horizontal, -Look.edge)
            Text(screen.outside.line)
                .font(.footnote)
                .foregroundStyle(.quiet)
                .multilineTextAlignment(.center)
            if let main = screen.main {
                Button(main.label) {
                    if main.order.isEmpty { store.sheet = .page("main-action") } else { store.ask(.init(order: main.order)) }
                }
                    .buttonStyle(MainAction())
                    .disabled(screen.link != "up")
                    .padding(.top, 24)
                    .accessibilityIdentifier("main-action")
            }
        }
    }
}
