import SwiftUI

/// A lamp that glows in its own colour. Touching the lamp switches it, and its name opens its card.
struct LampTile: View {
    var lamp: Face.Lamp
    var store: HomeStore

    var body: some View {
        VStack(spacing: 0) {
            Button { store.ask(.init(order: "lamp", id: lamp.id, on: !(lamp.on ?? false))) } label: {
                ThingPicture(kind: "lamp", light: lamp.glow, colour: Color(hex: lamp.colour), width: 104)
                    .opacity(lamp.on == nil ? 0.35 : 1)
                    .contentShape(.rect)
            }
            .buttonStyle(Press())
            .sensoryFeedback(.impact(weight: .light), trigger: lamp.on)
            .accessibilityLabel(lamp.name)
            .accessibilityValue(lamp.state)
            .accessibilityAddTraits(.isToggle)
            .accessibilityIdentifier("lamp-\(lamp.id)")
            .contextMenu { Button("Brightness and colour", systemImage: "slider.horizontal.3") { store.sheet = .lamp(lamp.id) } }
            Button { store.sheet = .lamp(lamp.id) } label: {
                VStack(spacing: 0) {
                    Text(lamp.name).font(.footnote.weight(.medium)).foregroundStyle(.ink)
                    Text(lamp.state).font(.footnote).monospacedDigit().foregroundStyle(.quiet)
                }
                .multilineTextAlignment(.center)
                .frame(maxWidth: .infinity, minHeight: 44, alignment: .top)
                .contentShape(.rect)
            }
            .buttonStyle(Press())
            .accessibilityLabel("\(lamp.name), more")
            .accessibilityIdentifier("more-\(lamp.id)")
        }
    }
}
