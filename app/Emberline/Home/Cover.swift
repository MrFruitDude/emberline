import SwiftUI

/// The picture of a song. Only from the home itself or over an encrypted connection.
struct Cover: View {
    var art: String
    var home: URL

    var body: some View {
        AsyncImage(url: URL(string: art, relativeTo: home)) { image in
            image.resizable().aspectRatio(contentMode: .fill)
        } placeholder: {
            Color.track.overlay { Image(systemName: "music.note").foregroundStyle(.quiet) }
        }
        .clipShape(.rect(cornerRadius: 10))
        .accessibilityHidden(true)
    }
}
