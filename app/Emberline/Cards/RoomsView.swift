import SwiftUI

/// Where the music plays, and how loud, without leaving the music.
struct RoomsView: View {
    var music: Face.Music?
    var store: HomeStore

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 26) {
                if let groups = music?.groups, groups.count > 1 {
                    ChipRow(label: "Groups") {
                        ForEach(groups) { group in Chip(name: group.name, on: group.chosen) { store.ask(.init(order: "group", id: group.id)) } }
                    }
                }
                ForEach(music?.speakers ?? []) { speaker in
                    VStack(alignment: .leading, spacing: 10) {
                        HStack {
                            ThingRow(name: speaker.name, state: speaker.state, tone: speaker.playing ? .up : .rest) {
                            } aside: {
                            }
                            InkSwitch(name: "Play in \(speaker.name)", on: speaker.chosen) { store.ask(.init(order: "speaker", id: speaker.id, on: $0)) }
                        }
                        if speaker.chosen, let volume = speaker.volume {
                            LevelSlider(name: "Volume", value: volume, height: 40) { store.ask(.init(order: "volume", id: speaker.id, number: $0)) }
                        }
                    }
                    .animation(Look.touch, value: speaker.chosen)
                }
            }
            .padding(24)
        }
    }
}
