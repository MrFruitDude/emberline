import SwiftUI

struct PlayingView: View {
    var now: Face.NowCard
    var store: HomeStore

    var body: some View {
        let song = now.song
        VStack(spacing: 0) {
            if song.title.isEmpty {
                ContentUnavailableView("Nothing is playing", systemImage: "music.note", description: Text("Choose something in the library, or pick Emberline as the speaker in your Spotify app."))
            } else if store.showsLyrics && now.canSing {
                LyricsView(lyrics: now.lyrics, song: song, again: store.again)
            } else {
                Cover(art: song.art, home: store.address)
                    .aspectRatio(1, contentMode: .fit)
                    .frame(maxWidth: 320)
                    .shadow(color: .black.opacity(0.12), radius: 24, y: 12)
                    .padding(.horizontal, 24)
                    .frame(maxHeight: .infinity)
            }
            if !song.title.isEmpty { controls }
        }
        .padding(.bottom, 12)
        .frame(maxWidth: 520)
        .frame(maxWidth: .infinity)
    }

    private var controls: some View {
        VStack(spacing: 18) {
            HStack(spacing: 4) {
                VStack(alignment: .leading, spacing: 2) {
                    Text(now.song.title).font(.title2.weight(.semibold)).lineLimit(2).foregroundStyle(.ink)
                    Text(now.under).font(.subheadline).lineLimit(1).foregroundStyle(.quiet)
                    if !now.radio.isEmpty { Label(now.radio, systemImage: "dot.radiowaves.left.and.right").font(.footnote).foregroundStyle(.quiet) }
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                if now.canSing {
                    side("Lyrics", "quote.bubble", on: store.showsLyrics) { withAnimation(Look.touch) { store.showsLyrics.toggle() } }
                }
                if let loved = now.favourite {
                    side("Favourite", loved ? "heart.fill" : "heart", on: loved) { store.ask(.init(order: "love", on: !loved, word: now.uri)) }
                        .sensoryFeedback(.success, trigger: loved) { _, new in new }
                }
            }
            ProgressLine(song: now.song) { store.ask(.init(order: "seek", number: $0)) }
            HStack {
                side("Shuffle", "shuffle", on: now.song.shuffle) { store.ask(.init(order: "shuffle", on: !now.song.shuffle)) }
                    .disabled(now.song.source == "spotify")
                Spacer()
                side("Previous", "backward.end.fill", on: true, large: true) { store.ask(.init(order: "music", word: "previous")) }
                    .disabled(!now.song.canSkip)
                Spacer()
                IconButton(now.song.playing ? "Pause" : "Play", icon: now.song.playing ? "pause.fill" : "play.fill", size: 72, ink: .card, ground: .ink) {
                    store.ask(.init(order: "music", word: now.song.playing ? "pause" : "play"))
                }
                .font(.title)
                .sensoryFeedback(.impact(weight: .medium), trigger: now.song.playing)
                Spacer()
                side("Next", "forward.end.fill", on: true, large: true) { store.ask(.init(order: "music", word: "next")) }
                    .disabled(!now.song.canSkip)
                Spacer()
                side(now.repeats, now.song.repeats == "one" ? "repeat.1" : "repeat", on: now.song.repeats != "off") {
                    store.ask(.init(order: "repeat", word: ["off": "all", "all": "one"][now.song.repeats] ?? "off"))
                }
                .disabled(now.song.source == "spotify")
            }
            if !now.hint.isEmpty { Text(now.hint).font(.footnote).foregroundStyle(.quiet) }
            if !now.song.problem.isEmpty { Text(now.song.problem).font(.footnote).foregroundStyle(.down).multilineTextAlignment(.center) }
            HStack(spacing: 8) {
                Menu(now.rooms) {
                    ForEach(store.screen?.music?.speakers ?? []) { speaker in
                        Toggle(speaker.name, isOn: Binding { speaker.chosen } set: { store.ask(.init(order: "speaker", id: speaker.id, on: $0)) })
                    }
                }
                .menuActionDismissBehavior(.disabled)
                Button("Stop", systemImage: "stop.fill") { store.ask(.init(order: "music", word: "stop")) }
            }
            .buttonStyle(.bordered)
            .buttonBorderShape(.capsule)
            .font(.subheadline.weight(.medium))
        }
        .padding(.horizontal, 24)
        .padding(.top, 16)
    }

    private func side(_ name: String, _ icon: String, on: Bool, large: Bool = false, action: @escaping () -> Void) -> some View {
        IconButton(name, icon: icon, size: 48, ink: on ? .ink : .quiet, action: action)
            .font(large ? .title : .title3)
            .accessibilityAddTraits(on ? .isSelected : [])
    }
}
