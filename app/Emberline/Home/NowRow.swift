import SwiftUI

/// What is playing, with its two most used buttons.
struct NowRow: View {
    var song: Face.Song
    var store: HomeStore

    var body: some View {
        HStack(spacing: 14) {
            Button { store.sheet = song.title.isEmpty ? .page("library") : .now } label: {
                HStack(spacing: 14) {
                    if !song.title.isEmpty { Cover(art: song.art, home: store.address).frame(width: 64, height: 64) }
                    VStack(alignment: .leading, spacing: 2) {
                        Text(song.title.isEmpty ? "Nothing is playing" : song.title)
                            .font(.headline)
                            .lineLimit(2)
                            .foregroundStyle(.ink)
                        Text(song.line).font(.subheadline).lineLimit(1).foregroundStyle(.quiet)
                    }
                    .multilineTextAlignment(.leading)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    if song.title.isEmpty { Chevron() }
                }
                .contentShape(.rect)
            }
            .accessibilityIdentifier("open-music")
            if !song.title.isEmpty {
                IconButton(song.playing ? "Pause" : "Play", icon: song.playing ? "pause.fill" : "play.fill", size: 46, ink: .ground, ground: .ink) {
                    store.ask(.init(order: "music", word: song.playing ? "pause" : "play"))
                }
                .font(.title3)
                IconButton("Next", icon: "forward.end.fill") { store.ask(.init(order: "music", word: "next")) }
                    .font(.title3)
                    .disabled(!song.canSkip)
            }
        }
        .buttonStyle(Press())
        .padding(.horizontal, Look.edge)
        .padding(.vertical, 14)
    }
}
