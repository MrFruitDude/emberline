import SwiftUI

/// A button that shows only its picture. All of its area can be touched, not just the lines.
struct IconButton: View {
    var name: String
    var icon: String
    var size: CGFloat = 44
    var ink: Color = .ink
    var ground: Color = .clear
    var action: () -> Void

    init(_ name: String, icon: String, size: CGFloat = 44, ink: Color = .ink, ground: Color = .clear, action: @escaping () -> Void) {
        self.name = name
        self.icon = icon
        self.size = size
        self.ink = ink
        self.ground = ground
        self.action = action
    }

    @Environment(\.isEnabled) private var enabled

    var body: some View {
        Button(action: action) {
            Label(name, systemImage: icon)
                .labelStyle(.iconOnly)
                .contentTransition(.symbolEffect(.replace))
                .foregroundStyle(ink.opacity(enabled ? 1 : 0.3))
                .dynamicTypeSize(...DynamicTypeSize.xLarge)
                .frame(width: size, height: size)
                .background(ground, in: .circle)
                .contentShape(.rect)
        }
        .buttonStyle(Press())
    }
}
