import SwiftUI

struct MusicSection: View {
    var music: Face.Music
    var store: HomeStore

    var body: some View {
        Card(title: "Music", aside: music.aside) {
            // With no group but "All speakers", the music card is the place for them.
            if music.groups.count > 1 {
                ChipRow(label: "Groups") {
                    ForEach(music.groups) { group in
                        Chip(name: group.name, on: group.chosen) { store.ask(.init(order: "group", id: group.id)) }
                    }
                }
            }
        } content: {
            NowRow(song: music.song, store: store)
            if let radio = music.radio {
                Hairline()
                RadioRow(radio: radio) { store.ask(.init(order: "radio", word: radio.on ? "" : "any")) }
            }
            if !music.song.problem.isEmpty {
                Hairline()
                Text(music.song.problem).font(.footnote).foregroundStyle(.down).frame(maxWidth: .infinity, alignment: .leading).padding(Look.edge)
            }
            ForEach(music.speakers) { speaker in
                Hairline()
                SpeakerRow(speaker: speaker, store: store)
            }
            if music.speakers.count > 1 {
                Hairline()
                LinkRow(name: "Match the speakers", state: "Put the rooms in time with your phone") { store.sheet = .page("tune") }
            }
        }
    }
}
