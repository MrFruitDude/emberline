import SwiftUI

/// A row that opens a card. It darkens under the finger instead of moving, since its neighbours stay.
struct RowButton: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .contentShape(.rect)
            .background(configuration.isPressed ? Color.track.opacity(0.6) : .clear)
    }
}

/// Says that a row opens something.
struct Chevron: View {
    var body: some View {
        Image(systemName: "chevron.right").font(.footnote.weight(.semibold)).foregroundStyle(.quiet.opacity(0.6)).accessibilityHidden(true)
    }
}
