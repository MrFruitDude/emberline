import AppIntents
import SwiftUI
import WidgetKit

/// What is playing, with play and next. Small, wide and on the Lock Screen.
struct NowWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "now", provider: HomeProvider()) { entry in
            NowWidgetView(entry: entry).containerBackground(.card, for: .widget)
        }
        .configurationDisplayName("Now playing")
        .description("The music at home, with play and next.")
        .supportedFamilies([.systemSmall, .systemMedium, .accessoryRectangular, .accessoryInline])
    }
}

struct HomeEntry: TimelineEntry {
    var date: Date
    /// None while the home did not answer.
    var screen: Face.Screen?
}

struct HomeProvider: TimelineProvider {
    func placeholder(in context: Context) -> HomeEntry { HomeEntry(date: .now) }

    func getSnapshot(in context: Context, completion: @escaping @Sendable (HomeEntry) -> Void) {
        Task { completion(await HomeEntry.now()) }
    }

    /// The system allows few looks a day, so it looks again when the song is over, and otherwise rarely.
    func getTimeline(in context: Context, completion: @escaping @Sendable (Timeline<HomeEntry>) -> Void) {
        Task {
            let entry = await HomeEntry.now()
            var next = entry.date.addingTimeInterval(30 * 60)
            if let song = entry.screen?.music?.song, song.playing, song.length > 0 {
                next = min(next, max(entry.date.addingTimeInterval(60), Date(timeIntervalSince1970: song.startedMs / 1000 + song.length + 2)))
            }
            completion(Timeline(entries: [entry], policy: .after(next)))
        }
    }
}

extension HomeEntry {
    @MainActor static func now() async -> HomeEntry { HomeEntry(date: .now, screen: try? await HomeOnce().look()) }
}

struct NowWidgetView: View {
    var entry: HomeEntry
    @Environment(\.widgetFamily) private var family

    var body: some View {
        let song = entry.screen?.music?.song
        let title = entry.screen == nil ? "Home not reached" : song.map { $0.title.isEmpty ? "Nothing is playing" : $0.title } ?? "Nothing is playing"
        switch family {
        case .accessoryInline:
            Label(title, systemImage: "music.note.house")
        case .accessoryRectangular:
            HStack {
                VStack(alignment: .leading) {
                    Text(title).font(.headline).lineLimit(1)
                    Text(song?.line ?? "").lineLimit(1).foregroundStyle(.secondary)
                }
                Spacer(minLength: 0)
                if let song, !song.title.isEmpty { playButton(song).font(.title2) }
            }
        default:
            VStack(alignment: .leading, spacing: 4) {
                Image(systemName: "music.note.house").foregroundStyle(song?.playing == true ? Color.ember : .quiet).font(.title3)
                Spacer(minLength: 0)
                Text(title).font(.headline).lineLimit(2).foregroundStyle(.ink)
                Text(song?.line ?? "").font(.footnote).lineLimit(1).foregroundStyle(.quiet)
                if let song, !song.title.isEmpty {
                    HStack(spacing: 10) {
                        playButton(song)
                            .foregroundStyle(.card)
                            .frame(width: 36, height: 36)
                            .background(.ink, in: .circle)
                        Button(intent: NextSong()) { Label("Next", systemImage: "forward.end.fill") }
                            .foregroundStyle(.ink)
                            .frame(width: 36, height: 36)
                            .disabled(!song.canSkip)
                    }
                    .padding(.top, 6)
                }
            }
            .labelStyle(.iconOnly)
            .buttonStyle(.plain)
            .frame(maxWidth: .infinity, alignment: .leading)
        }
    }

    private func playButton(_ song: Face.Song) -> some View {
        Button(intent: PlayPause()) { Label(song.playing ? "Pause" : "Play", systemImage: song.playing ? "pause.fill" : "play.fill") }
            .labelStyle(.iconOnly)
            .buttonStyle(.plain)
    }
}
