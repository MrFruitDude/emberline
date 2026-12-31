import SwiftUI

/// The words of what plays now. Timed ones follow the song.
struct LyricsView: View {
    var lyrics: Face.Lyrics
    var song: Face.Song
    var again: () -> Void

    @State private var line = -1
    /// Somebody who reads ahead is left alone for a while.
    @State private var touched = Date.distantPast
    @Environment(\.accessibilityReduceMotion) private var still

    var body: some View {
        if lyrics.waiting {
            ProgressView().frame(maxHeight: .infinity)
        } else if lyrics.failed {
            ContentUnavailableView { Text("Your home did not answer.").font(.subheadline) } actions: { Button("Try again", action: again) }
        } else if lyrics.lines.isEmpty {
            Text(lyrics.note).font(.subheadline).foregroundStyle(.quiet).multilineTextAlignment(.center).padding(40).frame(maxHeight: .infinity)
        } else {
            words
        }
    }

    private var words: some View {
        ScrollViewReader { reader in
            ScrollView {
                VStack(alignment: .leading, spacing: 14) {
                    ForEach(lyrics.lines.indices, id: \.self) { i in
                        Text(lyrics.lines[i].text.isEmpty ? (lyrics.timed ? "…" : " ") : lyrics.lines[i].text)
                            .font(.title2.weight(.semibold))
                            .foregroundStyle(!lyrics.timed || i == line ? AnyShapeStyle(.ink) : AnyShapeStyle(.quiet.opacity(0.6)))
                            .frame(maxWidth: .infinity, alignment: .leading)
                            .id(i)
                    }
                    Text(lyrics.source).font(.footnote).foregroundStyle(.quiet).padding(.top, 16)
                }
                .padding(24)
            }
            .onScrollPhaseChange { _, phase in if phase == .interacting { touched = .now } }
            .task(id: Follow(song: song, lines: lyrics.lines)) { await follow() }
            .onChange(of: line) {
                guard line >= 0, touched.timeIntervalSinceNow < -6 else { return }
                withAnimation(still ? nil : .smooth) { reader.scrollTo(line, anchor: .center) }
            }
        }
    }

    private struct Follow: Hashable { var song: Face.Song, lines: [Face.Line] }

    /// It wakes only when the next line is due, and not at all while the music pauses.
    private func follow() async {
        guard lyrics.timed else { return }
        while !Task.isCancelled {
            let at = song.heard(at: .now)
            let next = lyrics.lines.firstIndex { $0.at > at + 0.05 }
            withAnimation(still ? nil : .smooth(duration: 0.3)) { line = (next ?? lyrics.lines.count) - 1 }
            guard song.playing, let next else { return }
            try? await Task.sleep(for: .seconds(max(0.06, lyrics.lines[next].at - at)))
        }
    }
}
