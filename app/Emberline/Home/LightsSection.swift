import SwiftUI

struct LightsSection: View {
    var lights: Face.Lights
    var store: HomeStore

    var body: some View {
        Card(title: "Lights", aside: lights.aside) {
            if !lights.scenes.isEmpty {
                ChipRow(label: "Scenes") {
                    ForEach(lights.scenes) { scene in
                        Chip(name: scene.name, on: scene.on) { store.ask(.init(order: "scene", id: scene.id)) }
                    }
                }
            }
        } content: {
            LazyVGrid(columns: [GridItem(.adaptive(minimum: 100), alignment: .top)], spacing: 10) {
                ForEach(lights.lamps) { LampTile(lamp: $0, store: store) }
            }
            .padding(.horizontal, 6)
            .padding(.top, 12)
            .padding(.bottom, 10)
            ForEach(lights.rooms) { room in
                Hairline()
                HStack(spacing: 8) {
                    Button { store.sheet = .room(room.id) } label: {
                        ThingRow(name: room.name, state: room.state, tone: room.on == true ? .up : .rest) {
                        } aside: {
                            if let level = room.level { Meter(value: level, on: room.on == true) }
                        }
                        .padding(.leading, Look.row)
                        .padding(.vertical, 12)
                    }
                    .buttonStyle(RowButton())
                    .accessibilityIdentifier("room-\(room.id)")
                    InkSwitch(name: "All lights in \(room.name)", on: room.on == true) { store.ask(.init(order: "lamp", id: room.id, group: true, on: $0)) }
                        .disabled(room.on == nil)
                        .padding(.trailing, 12)
                }
            }
        }
    }
}
