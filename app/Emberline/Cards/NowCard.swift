import SwiftUI

/// What is playing, its words, and what comes next.
struct NowCard: View {
    var now: Face.NowCard
    var store: HomeStore

    @State private var place = Place.playing
    private enum Place: String, CaseIterable { case playing = "Playing", queue = "Queue" }

    var body: some View {
        NavigationStack {
            Group {
                switch place {
                case .playing: PlayingView(now: now, store: store)
                case .queue: QueueView(queue: now.queue, store: store)
                }
            }
            .background(.card)
            .toolbar {
                ToolbarItem(placement: .principal) {
                    Picker("Music", selection: $place) { ForEach(Place.allCases, id: \.self) { Text($0.rawValue) } }
                        .pickerStyle(.segmented)
                        .frame(width: 200)
                }
                ToolbarItem(placement: .topBarLeading) {
                    Button("Library", systemImage: "music.note.list") { store.sheet = .page("library") }
                }
                ToolbarItem(placement: .topBarTrailing) {
                    Button("Close", systemImage: "xmark") { store.sheet = nil }
                }
            }
            .navigationBarTitleDisplayMode(.inline)
        }
        .tint(.ink)
        .presentationDetents([.large])
        .presentationBackground(.card)
    }
}
