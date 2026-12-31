import SwiftUI

/// One lamp, or every lamp in a room.
struct LampCard: View {
    var card: Face.LampCard
    var ask: (Face.Order) -> Void

    @State private var light: Light?

    private enum Light: String, CaseIterable { case white = "White", colour = "Colour" }

    private static let whites: [Color] = ["#ffa646", "#ffc786", "#ffdaaf", "#ffe5c7", "#ffebd5", "#fff0e2"].map { Color(hex: $0) }
    private static let wheel: [Color] = stride(from: 0.0, through: 1, by: 1 / 6).map { Color(hue: $0, saturation: 0.64, brightness: 0.96) }

    var body: some View {
        let lamp = card.lamp
        CardFrame(title: lamp.name, about: card.about, tone: lamp.on == nil ? .down : lamp.on == true ? .up : .rest) {
            Button { ask(.init(order: "lamp", id: lamp.id, group: lamp.group, on: !(lamp.on ?? false))) } label: {
                ThingPicture(kind: "lamp", light: lamp.group ? (lamp.on == true ? 1 : 0) : lamp.glow, colour: Color(hex: lamp.colour), width: 250)
                    .opacity(lamp.on == nil ? 0.35 : 1)
            }
            .buttonStyle(Press())
            .accessibilityLabel("Light")
            .accessibilityValue(lamp.state)
            .accessibilityAddTraits(.isToggle)
        } controls: {
            if lamp.on != nil {
                if let level = lamp.level {
                    LevelSlider(name: "Brightness", value: lamp.on == true ? level : nil, least: 1, fill: lamp.on == true && !lamp.group ? Color(hex: lamp.colour) : .ink) {
                        ask(.init(order: "dim", id: lamp.id, group: lamp.group, number: $0))
                    }
                }
                if lamp.hasColour || lamp.hasWarmth { colours }
                if !card.scenes.isEmpty {
                    ChipRow(label: "Scenes") {
                        ForEach(card.scenes) { scene in Chip(name: scene.name, on: scene.on) { ask(.init(order: "scene", id: scene.id)) } }
                    }
                }
                Toggle(lamp.group ? "All lights" : "Light", isOn: Binding { lamp.on == true } set: { ask(.init(order: "lamp", id: lamp.id, group: lamp.group, on: $0)) })
                    .toggleStyle(InkToggle())
                    .font(.subheadline.weight(.medium))
            }
        }
        .presentationDetents([.large])
    }

    @ViewBuilder
    private var colours: some View {
        let lamp = card.lamp
        let shown = light ?? (card.hue != nil || !lamp.hasWarmth ? .colour : .white)
        VStack(spacing: 14) {
            if lamp.hasColour && lamp.hasWarmth {
                Picker("Kind of light", selection: Binding { shown } set: { light = $0 }) {
                    ForEach(Light.allCases, id: \.self) { Text($0.rawValue) }
                }
                .pickerStyle(.segmented)
            }
            if shown == .white {
                ToneSlider(name: "Warm to cold", range: 2000...6500, step: 50, value: card.kelvin, band: Self.whites) {
                    ask(.init(order: "warmth", id: lamp.id, group: lamp.group, number: $0))
                }
                HStack {
                    Text("Warm")
                    Spacer()
                    Text(card.white).monospacedDigit()
                    Spacer()
                    Text("Cold")
                }
                .font(.caption)
                .foregroundStyle(.quiet)
            } else {
                ToneSlider(name: "Colour", range: 0...360, step: 2, value: card.hue, band: Self.wheel) {
                    ask(.init(order: "colour", id: lamp.id, group: lamp.group, number: $0))
                }
                HStack {
                    ForEach(card.tints, id: \.name) { tint in
                        if tint.name != card.tints.first?.name { Spacer(minLength: 0) }
                        Button { ask(.init(order: "tint", id: lamp.id, group: lamp.group, word: tint.name)) } label: {
                            Circle().fill(Color(hex: tint.colour)).strokeBorder(.ring).frame(width: 44, height: 44)
                        }
                        .buttonStyle(Press())
                        .accessibilityLabel(tint.name)
                    }
                }
            }
        }
    }
}
